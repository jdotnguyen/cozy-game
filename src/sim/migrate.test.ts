// Save-game spec: upgrading version 1 towns (fixtures captured from the version 1 game, task 1.1).
import 'fake-indexeddb/auto'
import fs from 'node:fs'
import path from 'node:path'
import { get, set } from 'idb-keyval'
import { describe, expect, it } from 'vitest'
import { loadTown, parseSaveText, safetyCopyKey, saveTown, SAVE_FORMAT_VERSION, validateSave, wrap } from '../game/saves'
import { currentBars, levelFor, tierOf, totalTiers } from './features/progression'
import { makeBuilding } from './construct'
import { spawnResident } from './features/workers'
import { createSim } from './sim'
import { defaultSettings, newGame } from './newgame'
import { townSquare } from './square'
import { TUNING, VISITOR_MENU } from './tuning'
import { BARS, Floor, Terrain, type GameState } from './types'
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
      expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION)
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
        if (e.type === 'marketStall') expect(e.sells).toEqual(['plank', ...VISITOR_MENU.filter((i) => i !== 'birdhouse')]) // version 4 ticks the visitor menu, except birdhouses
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

  it('keeps one safety copy of the version 1 text, and saves back as the current version', async () => {
    const text = fixture('slice')
    await set('cozy-town:town:old', text)
    const s = await loadTown('old')
    expect(await get(safetyCopyKey('old', 1))).toBe(text)
    await saveTown('old', s)
    await loadTown('old')
    expect(await get(safetyCopyKey('old', 1))).toBe(text)
    expect(JSON.parse((await get('cozy-town:town:old')) as string).formatVersion).toBe(SAVE_FORMAT_VERSION)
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
    expect(after?.kind === 'building' && [...after.sells].sort()).toEqual(['log', 'plank', ...VISITOR_MENU.filter((i) => i !== 'birdhouse')].sort())
  })
})

// ---------------------------------------------------------------------------------------------
// Version 2 towns (task 4.1; fixtures captured from the version 2 game in task 1.1).

const fixtureV2 = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.v2.json`), 'utf8')

describe('upgrading version 2 towns', () => {
  for (const name of ['fresh', 'decorated']) {
    it(`${name}: upgrades with items and coins kept, bars from what exists, reached tiers rewarded with no gifts`, () => {
      const before = JSON.parse(fixtureV2(name)).state
      const file = parseSaveText(fixtureV2(name))
      const s = file.state
      expect(file.formatVersion).toBe(SAVE_FORMAT_VERSION)
      expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION)
      expect('charm' in s).toBe(false)
      expect(s.settings.starterTown).toBe(false)
      expect(holdings(s)).toEqual(holdings(before))
      expect(s.coins).toBe(before.coins)
      // Nothing new was built: same entities, same floors.
      expect(Object.keys(s.entities).sort()).toEqual(Object.keys(before.entities).sort())
      expect(s.map.floor).toEqual(before.map.floor)
      // Bars start at what the town has; reached tiers are rewarded; the level matches.
      expect(s.progress.best).toEqual(currentBars(s))
      for (const bar of BARS) {
        expect(s.progress.best[bar], bar).toBeGreaterThanOrEqual(0)
        expect(s.progress.rewarded[bar], bar).toBe(tierOf(s.progress.best[bar]))
        expect(s.progress.bonus[bar], bar).toBe(0)
      }
      expect(s.progress.level).toBe(levelFor(totalTiers(s)))
      // Claimed goals stay claimed; nothing else is claimed for them.
      expect(s.notebook.claimed).toEqual(before.notebook.claimed)
      expect(s.notebook.completed).toEqual(before.notebook.completed)
      // The first ticks bring no gifts or celebrations, and the town plays on for a day.
      const sim = createSim(s)
      const coins = s.coins
      sim.tick()
      const ev = sim.drainEvents()
      expect(ev.filter((e) => e.type === 'tierReached' || e.type === 'levelUp' || e.type === 'star')).toEqual([])
      expect(s.coins).toBeGreaterThanOrEqual(coins)
      for (let t = 0; t < TUNING.dayTicks; t++) sim.tick()
      expect(() => validateSave(JSON.parse(JSON.stringify({ ...file, state: s })))).not.toThrow()
    }, 120_000)
  }

  it('Upgrade a decorated town: 4 benches and 10 flowerbeds give Comfort and Nature, unchanged, with no celebration', () => {
    const s = parseSaveText(fixtureV2('decorated')).state
    const benches = Object.values(s.entities).filter((e) => e.kind === 'building' && e.type === 'bench')
    expect(benches).toHaveLength(4)
    expect(s.map.floor.filter((f) => f === Floor.Flowerbed)).toHaveLength(10)
    expect(s.progress.best.comfort).toBeGreaterThan(0)
    expect(s.progress.best.nature).toBeGreaterThan(0)
    const sim = createSim(s)
    for (let t = 0; t < 40; t++) sim.tick()
    expect(sim.drainEvents().filter((e) => e.type === 'levelUp' || e.type === 'tierReached')).toEqual([])
  })

  it('keeps credit for past activity: sales, sawing and painting count toward bars and goals', () => {
    const raw = JSON.parse(fixtureV2('decorated'))
    const old = raw.state.notebook.stats
    old.planksMade = 600
    old.saplingsPlanted = 3
    old.workerSaplingsPlanted = 5
    const s = parseSaveText(JSON.stringify(raw)).state
    const st = s.notebook.stats
    expect(st['sawn:plank']).toBe(600)
    expect(st['planted:tree']).toBe(8)
    expect(st['earned:sales']).toBeGreaterThan(0) // the fixture sold 20 planks
    expect(st['painted:path']).toBe(s.map.floor.filter((f) => f === Floor.Path).length)
    expect(st['painted:flowerbed']).toBe(10)
    expect(currentBars(s).industry).toBeGreaterThanOrEqual(60) // 600 planks at 1 per 10
  })

  it('Version 1 towns are upgraded step by step to the current version in one load', () => {
    for (const name of ['fresh', 'slice']) {
      const s = parseSaveText(fixture(name)).state
      expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION)
      expect('charm' in s).toBe(false)
      expect(s.progress.best).toEqual(currentBars(s))
      expect(s.settings.starterTown).toBe(false)
    }
  })

  it('a version 3 town round-trips unchanged', () => {
    const s = parseSaveText(fixtureV2('decorated')).state
    const text = JSON.stringify(wrap(s))
    expect(parseSaveText(text).state).toEqual(s)
  })

  it('a version 3 save missing its progress is rejected as damaged, not loaded', () => {
    const file = wrap(parseSaveText(fixtureV2('decorated')).state) as unknown as { state: Record<string, unknown> }
    delete file.state.progress
    expect(() => parseSaveText(JSON.stringify(file))).toThrow(/damaged or incomplete/)
  })

  it('keeps one safety copy of the version 2 text', async () => {
    const text = fixtureV2('decorated')
    await set('cozy-town:town:v2town', text)
    const s = await loadTown('v2town')
    expect(await get(safetyCopyKey('v2town', 2))).toBe(text)
    await saveTown('v2town', s)
    await loadTown('v2town')
    expect(await get(safetyCopyKey('v2town', 2))).toBe(text)
    expect(JSON.parse((await get('cozy-town:town:v2town')) as string).formatVersion).toBe(SAVE_FORMAT_VERSION)
  })
})

// ---------------------------------------------------------------------------------------------
// visitors-and-chains: upgrading version 3 towns (save-game spec).

const fixtureV3 = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.v3.json`), 'utf8')

describe('upgrading version 3 towns', () => {
  it('Upgrade a starter town: buildings, residents and coins unchanged, stalls tick bread, visitors start fresh', () => {
    const raw = JSON.parse(fixtureV3('starter')).state
    const s = parseSaveText(fixtureV3('starter')).state
    expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION)
    expect(s.coins).toBe(raw.coins)
    const kinds = (st: any) => Object.values(st.entities).map((e: any) => `${e.kind}:${e.type ?? ''}`).sort()
    expect(kinds(s)).toEqual(kinds(raw))
    expect(holdings(s)).toEqual(holdings(raw))
    const stall = Object.values(s.entities).find((e) => e.kind === 'building' && e.type === 'marketStall') as any
    expect(stall.sells).toContain('bread')
    expect(stall.sells).toContain('plank')
    expect(stall.sells).not.toContain('birdhouse') // stored birdhouses stay where the player put them
    expect(s.visitors).toMatchObject({ today: 0, servedToday: 0 })
    expect(s.visitors.next.road).toBeGreaterThanOrEqual(s.tick) // the first visitor is scheduled, not yet here
    expect(s.settings.rules.maxVisitors).toBe(8)
    expect(s.settings.rules.keepLevel).toBe(40)
    for (const e of Object.values(s.entities)) if (e.kind === 'building') expect(e.recipe).toBeNull()
  })

  it('a version 3 town past Tourism tier 4 can place a shuttle stop at once, with no gift or celebration', () => {
    const raw = JSON.parse(fixtureV3('starter'))
    raw.state.progress.best.tourism = 300 // past tier 4 (280)
    const s = parseSaveText(JSON.stringify(raw)).state
    const sim = createSim(s)
    const sq = townSquare(s)!
    const coins = s.coins
    sim.submit({ type: 'placeBlueprint', playerId: 'p1', building: 'shuttleStop', x: sq.x - 4, z: sq.z - 4, rot: 0 })
    sim.tick()
    const ev = sim.drainEvents()
    expect(ev.filter((e) => e.type === 'rejected' && /unlocks/.test(e.reason))).toEqual([])
    expect(ev.filter((e) => e.type === 'tierReached' || e.type === 'levelUp')).toEqual([])
    expect(s.coins).toBe(coins)
  })

  it('Older versions: a version 1 and a version 2 save reach the current version in one load', () => {
    expect(parseSaveText(fixture('slice')).state.formatVersion).toBe(SAVE_FORMAT_VERSION)
    expect(parseSaveText(fixtureV2('decorated')).state.formatVersion).toBe(SAVE_FORMAT_VERSION)
    expect(parseSaveText(fixtureV2('decorated')).state.visitors).toBeDefined()
  })

  it('a version 4 town round-trips unchanged', () => {
    const s = parseSaveText(fixtureV3('starter')).state
    expect(parseSaveText(JSON.stringify(wrap(s))).state).toEqual(s)
  })

  it('keeps one safety copy of the version 3 text', async () => {
    const text = fixtureV3('starter')
    await set('cozy-town:town:v3town', text)
    await loadTown('v3town')
    expect(await get(safetyCopyKey('v3town', 3))).toBe(text)
  })
})

describe('format 4 new towns (still true in format 5)', () => {
  it('a new town has visitors, the new rules and recipe fields', () => {
    const s = newGame({ ...defaultSettings("FORMAT-4"), starterTown: true })
    expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION)
    expect(s.visitors).toMatchObject({ today: 0, servedToday: 0 })
    expect(s.visitors.next.road).toBeGreaterThanOrEqual(s.tick) // the first visitor is scheduled, not yet here
    expect(s.settings.rules).toMatchObject({ maxVisitors: 8, keepLevel: 40 })
    for (const e of Object.values(s.entities)) if (e.kind === 'building') expect(e).toHaveProperty('recipe')
  })
})


// ---------------------------------------------------------------------------------------------
// online-coop: upgrading version 4 towns (save-game spec).

const fixtureV4 = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.v4.json`), 'utf8')

describe('upgrading version 4 towns', () => {
  it('Upgrade a visitor town: opens unchanged, with one player named Mayor who is the host', () => {
    const raw = JSON.parse(fixtureV4('visitors')).state
    const s = parseSaveText(fixtureV4('visitors')).state
    expect(s.formatVersion).toBe(5)
    expect(SAVE_FORMAT_VERSION).toBe(5)
    expect(Object.keys(s.players)).toEqual(['p1'])
    expect(s.players.p1).toMatchObject({ name: 'Mayor', away: false, key: null })
    expect(s.host).toBe('p1')
    expect(s.nextGuest).toBe(1)
    expect(s.coins).toBe(raw.coins)
    expect(holdings(s)).toEqual(holdings(raw))
    const { host: _h, nextGuest: _n, formatVersion: _f, players: _p, ...rest } = s as any
    const { formatVersion: _rf, players: _rp, ...rawRest } = raw
    expect(rest).toEqual(rawRest)
  })

  it('Older versions to 5: version 1, 2 and 3 saves reach version 5 in one load', () => {
    for (const text of [fixture('slice'), fixtureV2('decorated'), fixtureV3('starter')]) {
      const s = parseSaveText(text).state
      expect(s.formatVersion).toBe(5)
      expect(s.players[s.host]?.name).toBe('Mayor')
    }
  })

  it('keeps one safety copy of the version 4 text', async () => {
    const text = fixtureV4('visitors')
    await set('cozy-town:town:v4town', text)
    await loadTown('v4town')
    expect(await get(safetyCopyKey('v4town', 4))).toBe(text)
  })

  it('Guests saved as away: a town saved with a guest in it loads with the guest away and their backpack kept', () => {
    const s = parseSaveText(fixtureV4('visitors')).state
    const sim = createSim(s)
    sim.submit({ type: 'playerJoin', playerId: 'p1', name: 'Sam', character: 'characterMaleB', key: 'dev-sam' })
    sim.tick()
    const g = Object.values(s.players).find((p) => p.key === 'dev-sam')!
    g.backpack[0] = { item: 'log', qty: 12 }
    // The host saves while Sam is connected; on load, nobody is connected yet.
    const loaded = parseSaveText(JSON.stringify(wrap(s))).state
    expect(s.players[g.id]?.away).toBe(false)
    expect(loaded.players[g.id]).toMatchObject({ name: 'Sam', key: 'dev-sam', away: true })
    expect(loaded.players[g.id]?.backpack[0]).toEqual({ item: 'log', qty: 12 })
  })

  it('a save whose host player is missing is rejected as damaged', () => {
    const file = wrap(parseSaveText(fixtureV4('visitors')).state) as any
    file.state.host = 'nobody'
    expect(() => parseSaveText(JSON.stringify(file))).toThrow(/damaged or incomplete/)
  })
})
