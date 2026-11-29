// Town saves: versioned JSON in IndexedDB, a town index for the title screen, and export/import of
// save files (save-game spec; design.md, Decision 11).
import { del, get, set } from 'idb-keyval'
import type { GameState } from '../sim'
import { migrateV1, migrateV2, migrateV3, migrateV4 } from '../sim/migrate'
import { dayNumber } from '../sim/time'

export const SAVE_FORMAT_VERSION = 5

export interface SaveFile {
  formatVersion: number
  savedAt: string
  townName: string
  state: GameState
}

export interface TownSummary {
  id: string
  townName: string
  savedAt: string
  seed: string
  size: string
  coins: number
  day: number
}

const INDEX_KEY = 'cozy-town:towns'
const townKey = (id: string) => `cozy-town:town:${id}`

/** Upgrades from older save formats, keyed by the version they upgrade FROM (save-game spec). */
export const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // Version 2: the town economy (workplaces, deliveries, the Town Square and the road).
  1: (file) => ({ ...file, formatVersion: 2, state: migrateV1(file.state) }),
  // Version 3: the town bars, tiers and level replace charm (new-game-progression).
  2: (file) => ({ ...file, formatVersion: 3, state: migrateV2(file.state) }),
  3: (file) => ({ ...file, formatVersion: 4, state: migrateV3(file.state) }),
  // Version 5: player names, away guests and the town's host (online-coop).
  4: (file) => ({ ...file, formatVersion: 5, state: migrateV4(file.state) }),
}

export function wrap(state: GameState): SaveFile {
  return { formatVersion: SAVE_FORMAT_VERSION, savedAt: new Date().toISOString(), townName: state.settings.townName, state }
}

export class SaveError extends Error {}

/** Validate and migrate a parsed save. Throws SaveError with a friendly message if it is not usable. */
export function validateSave(raw: unknown): SaveFile {
  if (!raw || typeof raw !== 'object') throw new SaveError('That file is not a Cozy Does It save.')
  let file = raw as Record<string, unknown>
  const v = file.formatVersion
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new SaveError('That file is not a Cozy Does It save.')
  if (v > SAVE_FORMAT_VERSION) throw new SaveError('That save is from a newer version of the game. Please update to open it.')
  for (let from = v; from < SAVE_FORMAT_VERSION; from++) {
    const m = MIGRATIONS[from]
    if (!m) throw new SaveError(`Cannot upgrade a version ${from} save.`)
    try {
      file = m(file)
    } catch {
      throw new SaveError('That save file is damaged or incomplete.')
    }
  }
  const st = file.state as Partial<GameState> | undefined
  const ok =
    !!st &&
    typeof st === 'object' &&
    typeof st.tick === 'number' &&
    !!st.settings && typeof st.settings.seed === 'string' &&
    !!st.map && typeof st.map.w === 'number' && typeof st.map.h === 'number' &&
    Array.isArray(st.map.terrain) && st.map.terrain.length === st.map.w * st.map.h &&
    Array.isArray(st.map.floor) && st.map.floor.length === st.map.w * st.map.h &&
    Array.isArray(st.map.occupant) && st.map.occupant.length === st.map.w * st.map.h &&
    !!st.land && Array.isArray(st.land.owned) &&
    !!st.entities && typeof st.entities === 'object' &&
    !!st.players && typeof st.players === 'object' && Object.keys(st.players).length > 0 &&
    typeof st.host === 'string' && !!st.players[st.host] &&
    !!st.rng && typeof st.rng.a === 'number' &&
    !!st.progress && [st.progress.best, st.progress.bonus, st.progress.rewarded].every((o) => !!o && typeof o === 'object')
  if (!ok) throw new SaveError('That save file is damaged or incomplete.')
  // Nobody is connected to a town that has just been opened: its guests wait, away, until they rejoin (save-game spec).
  for (const p of Object.values((st as GameState).players)) if (p.id !== st.host) p.away = true
  return { formatVersion: SAVE_FORMAT_VERSION, savedAt: String(file.savedAt ?? new Date().toISOString()), townName: String(file.townName ?? st.settings?.townName ?? 'Cozy Town'), state: st as GameState }
}

export function parseSaveText(text: string): SaveFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new SaveError('That file is not a Cozy Does It save.')
  }
  return validateSave(raw)
}

function summary(id: string, f: SaveFile): TownSummary {
  return {
    id, townName: f.townName, savedAt: f.savedAt, seed: f.state.settings.seed, size: f.state.settings.size,
    coins: f.state.coins, day: dayNumber(f.state), // same day as the in-game clock
  }
}

export async function listTowns(): Promise<TownSummary[]> {
  const list = ((await get(INDEX_KEY)) as TownSummary[] | undefined) ?? []
  return [...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export function newTownId(): string {
  return `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
}

/** Save (or overwrite) a town. The state is serialised, so later mutation does not affect the save. */
export async function saveTown(id: string, state: GameState): Promise<void> {
  const file = wrap(JSON.parse(JSON.stringify(state)) as GameState)
  await set(townKey(id), JSON.stringify(file))
  const list = ((await get(INDEX_KEY)) as TownSummary[] | undefined) ?? []
  await set(INDEX_KEY, [...list.filter((t) => t.id !== id), summary(id, file)])
}

/** Where the untouched text of an upgraded town is kept, once per version it was upgraded from. */
export const safetyCopyKey = (id: string, version: number) => `${townKey(id)}:v${version}`

export async function loadTown(id: string): Promise<GameState> {
  const text = (await get(townKey(id))) as string | undefined
  if (!text) throw new SaveError('That town could not be found.')
  const file = parseSaveText(text)
  // Before an upgraded town is next saved over, keep its original text (design.md, Decision 15).
  const version = (JSON.parse(text) as { formatVersion?: number }).formatVersion ?? SAVE_FORMAT_VERSION
  if (version < SAVE_FORMAT_VERSION && !(await get(safetyCopyKey(id, version)))) await set(safetyCopyKey(id, version), text)
  return file.state
}

export async function deleteTown(id: string): Promise<void> {
  await del(townKey(id))
  for (let v = 1; v < SAVE_FORMAT_VERSION; v++) await del(safetyCopyKey(id, v))
  const list = ((await get(INDEX_KEY)) as TownSummary[] | undefined) ?? []
  await set(INDEX_KEY, list.filter((t) => t.id !== id))
}

/** Import a save file as a NEW town (never overwrites an existing one). Returns its id. */
export async function importTown(text: string): Promise<string> {
  const file = parseSaveText(text)
  const id = newTownId()
  await saveTown(id, file.state)
  return id
}

export function exportFileName(state: GameState): string {
  const safe = state.settings.townName.replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '') || 'cozy-town'
  return `${safe}.cozytown.json`
}

export function exportText(state: GameState): string {
  return JSON.stringify(wrap(state))
}

/** Trigger a browser download of the save file. */
export function downloadSave(state: GameState): void {
  const blob = new Blob([exportText(state)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = exportFileName(state)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
