// Save-game spec: upgrading version 1 towns (fixtures captured from the version 1 game, task 1.1).
import 'fake-indexeddb/auto'
import fs from 'node:fs'
import path from 'node:path'
import { get, set } from 'idb-keyval'
import { describe, expect, it } from 'vitest'
import { loadTown, parseSaveText, safetyCopyKey, saveTown, SAVE_FORMAT_VERSION, validateSave } from '../game/saves'
import { makeBuilding } from './construct'
import { spawnResident } from './features/workers'
import { createSim } from './sim'
import { townSquare } from './square'
import { TUNING } from './tuning'
import { Floor, Terrain, type GameState } from './types'
import { isOwned, tileIndex } from './world'

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.v1.json`), 'utf8')
/* eslint-disable @typescript-eslint/no-explicit-any */
const rawState = (name: string): any => JSON.parse(fixture(name)).state

/** Every item in a town, by kind, wherever it is (backpacks, storage, piles, hands, sawmills). */
function holdings(s: any): Record<string, number> {
  const out: Record<string, number> = {}
  const add = (item: string, n: number) => { if (n > 0) out[item] = (out[item] ?? 0) + n }
  for (const p of Object.values(s.players) as any[]) for (const sl of p.backpack) if (sl) add(sl.item, sl.qty)
  for (const e of Object.values(s.entities) as any[]) {
    if (e.kind === 'pile') add(e.item, e.qty)
    if (e.kind === 'resident' && e.carrying) add(e.carrying.item, e.carrying.qty)
    if (e.kind === 'building') {
      for (const sl of [...(e.storage ?? []), ...(e.out ?? [])]) if (sl) add(sl.item, sl.qty)
      add('log', e.logsIn)
      add('plank', e.planksOut)
    }
    if (e.kind === 'blueprint') for (const [item, n] of Object.entries(e.delivered)) add(item, n as number)
  }
  return out
}

describe('upgrading version 1 towns', () => {
  for (const name of ['fresh', 'slice']) {
    it(`${name}: upgrades without losing anything, and plays on for a day`, () => {
      const before = rawState(name)
      const file = parseSaveText(fixture(name))
      const s = file.state
      expect(file.formatVersion).toBe(SAVE_FORMAT_VERSION)
      expect(s.formatVersion).toBe(2)
      // Residents are jobless; taught jobs, offers, areas, routes and learned jobs are gone.
      for (const e of Object.values(s.entities)) {
        if (e.kind !== 'resident') continue
        expect(e.workplaceId).toBeNull()
        expect(e.carrying).toBeNull()
        expect('job' in e || 'offer' in e || 'demos' in e).toBe(false)
      }
      expect('unlockedJobs' in s).toBe(false)
      for (const e of Object.values(s.entities)) {
        if (e.kind !== 'building') continue
        expect('residentId' in e || 'keeperId' in e).toBe(false)
        if (e.type === 'marketStall') expect(e.sells).toEqual(['plank'])
        if (e.type === 'sawmill' || e.type === 'marketStall') expect(e.staff).toEqual([])
      }
      // Items and coins are conserved; carried goods became piles.
      expect(holdings(s)).toEqual(holdings(before))
      expect(s.coins).toBe(before.coins)
      // The square is on free owned land; the road and square cover only tiles that were free.
      const sq = townSquare(s)!
      expect(sq).toBeTruthy()
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) {
        const i = tileIndex(s, sq.x + dx, sq.z + dz)
        expect(isOwned(s, sq.x + dx, sq.z + dz)).toBe(true)
        expect(before.map.occupant[i]).toBe('')
        expect(before.map.floor[i]).toBe(Floor.None)
      }
      expect(s.town.roadEntry).not.toBeNull()
      for (let i = 0; i < s.map.floor.length; i++) {
        if (s.map.floor[i] === before.map.floor[i] && s.map.occupant[i] === before.map.occupant[i]) continue
        expect(before.map.occupant[i], `tile ${i}`).toBe('')
        expect(before.map.floor[i], `tile ${i}`).toBe(Floor.None)
      }
      // Still a valid save, and the town ticks for a day.
      expect(() => validateSave(JSON.parse(JSON.stringify({ ...file, state: s })))).not.toThrow()
      const sim = createSim(s)
      for (let t = 0; t < TUNING.dayTicks; t++) sim.tick()
    }, 120_000)
  }

  it('the slice town keeps the courier’s 20 planks as a pile where they stood', () => {
    const before = rawState('slice')
    const courier = Object.values(before.entities as Record<string, any>).find((e) => e.kind === 'resident' && e.carrying)!
    const s = parseSaveText(fixture('slice')).state
    const pile = Object.values(s.entities).find((e) => e.kind === 'pile' && e.item === 'plank' && e.x === courier.x && e.z === courier.z)
    expect(pile && pile.kind === 'pile' && pile.qty).toBe(courier.carrying.qty)
  })

  it('no room for a road: the town opens without one, and new residents arrive at the square', () => {
    const raw = rawState('fresh')
    // Leave only a dry island around the start point.
    const { w, spawnX, spawnZ } = raw.map
    raw.map.terrain = raw.map.terrain.map((_: number, i: number) => {
      const x = i % w
      const z = Math.floor(i / w)
      return Math.abs(x - spawnX) <= 6 && Math.abs(z - spawnZ) <= 6 ? Terrain.Grass : Terrain.Water
    })
    for (let i = 0; i < raw.map.occupant.length; i++) {
      const id = raw.map.occupant[i]
      if (id && raw.map.terrain[i] === Terrain.Water) { delete raw.entities[id]; raw.map.occupant[i] = '' }
    }
    const s = parseSaveText(JSON.stringify({ formatVersion: 1, savedAt: 'x', townName: 'Island', state: raw })).state as GameState
    expect(s.town.roadEntry).toBeNull()
    const sq = townSquare(s)!
    const home = makeBuilding(s, 'cottage', sq.x + 4 <= spawnX + 3 ? sq.x + 4 : sq.x - 4, sq.z)
    const r = spawnResident(s, home, { emit: () => {} })
    expect(r.x >= sq.x && r.x <= sq.x + 3 && r.z >= sq.z && r.z <= sq.z + 3).toBe(true)
  })

  it('keeps one safety copy of the version 1 text, and saves back as version 2', async () => {
    const text = fixture('slice')
    await set('cozy-town:town:old', text)
    const s = await loadTown('old')
    expect(await get(safetyCopyKey('old', 1))).toBe(text)
    await saveTown('old', s)
    await loadTown('old')
    expect(await get(safetyCopyKey('old', 1))).toBe(text)
    expect(JSON.parse((await get('cozy-town:town:old')) as string).formatVersion).toBe(2)
  })
})

describe('upgrading version 1 towns: review fixes', () => {
  it('a sandbox town gets the new buildings (not the Town Square) in its build menu', () => {
    const raw = rawState('fresh')
    raw.settings.everythingUnlocked = true
    const s = parseSaveText(JSON.stringify({ formatVersion: 1, savedAt: 'x', townName: 'Sandbox', state: raw })).state as GameState
    for (const type of ['foresterHut', 'courierPost', 'townhouse'] as const) expect(s.unlockedBuildings).toContain(type)
    expect(s.unlockedBuildings).not.toContain('townSquare')
  })

  it('a stall keeps selling every sellable item it already holds', () => {
    const raw = rawState('slice')
    const stall = Object.values(raw.entities as Record<string, any>).find((e) => e.kind === 'building' && e.type === 'marketStall')!
    stall.storage[0] = { item: 'log', qty: 7 }
    const s = parseSaveText(JSON.stringify({ formatVersion: 1, savedAt: 'x', townName: 'Stall', state: raw })).state as GameState
    const after = s.entities[stall.id]
    expect(after?.kind === 'building' && [...after.sells].sort()).toEqual(['log', 'plank'])
  })
})
