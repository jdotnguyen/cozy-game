import { describe, expect, it } from 'vitest'
import { exportText, parseSaveText } from '../game/saves'
import { makeBuilding } from './construct'
import { addItem } from './inventory'
import { addResident, atTime, blankTown, exec, makeSim, P, rejection, run } from './testing'
import { TOWN_SETTINGS } from './townSettings'

describe('town settings', () => {
  it('every setting has a label, a one-line description and a default inside its range', () => {
    for (const d of TOWN_SETTINGS) {
      expect(d.label).toBeTruthy()
      expect(d.description.length).toBeGreaterThan(20)
      if (d.kind === 'number') {
        expect(d.default).toBeGreaterThanOrEqual(d.min)
        expect(d.default).toBeLessThanOrEqual(d.max)
      }
    }
  })

  it('a new town starts with the defaults', () => {
    const s = makeSim().getState()
    for (const d of TOWN_SETTINGS) expect(d.get(s.settings)).toBe(d.default)
  })

  it('out of range: 5 seconds is rejected and the setting is unchanged', () => {
    const sim = makeSim()
    const s = sim.getState()
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'courierFallbackSecs', value: 5 }))).toMatch(/between 10 and 120/)
    expect(s.settings.rules.courierFallbackSecs).toBe(30)
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'morningRebalance', value: 3 }))).toBeDefined()
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'nope', value: 1 }))).toMatch(/Unknown/)
  })

  it('an exported town keeps its settings', () => {
    const sim = makeSim()
    exec(sim, { type: 'setTownSetting', playerId: P, key: 'morningRebalance', value: false })
    exec(sim, { type: 'setTownSetting', playerId: P, key: 'courierFallbackSecs', value: 90 })
    exec(sim, { type: 'setTownSetting', playerId: P, key: 'showNotebook', value: false })
    const back = parseSaveText(exportText(sim.getState())).state
    expect(back.settings.rules).toEqual({ courierFallbackSecs: 90, morningRebalance: false, maxVisitors: 8, keepLevel: 40 })
    expect(back.settings.notebookHidden).toBe(true)
  })

  it('the fallback delay takes effect: staff carry after the new delay, not the old one', () => {
    const { sim, s } = blankTown('SETTING-FALLBACK')
    atTime(s, 0.3)
    exec(sim, { type: 'setTownSetting', playerId: P, key: 'courierFallbackSecs', value: 10 })
    const hut = makeBuilding(s, 'foresterHut', 20, 30)
    const mill = makeBuilding(s, 'sawmill', 34, 30)
    addItem(hut.out, 'log', 10)
    const forester = addResident(s, 21, 33)
    exec(sim, { type: 'assignWorker', playerId: P, residentId: forester.id, workplaceId: hut.id })
    exec(sim, { type: 'assignWorker', playerId: P, residentId: addResident(s, 35, 33).id, workplaceId: mill.id })
    let claimedAt = -1
    for (let i = 0; i < 20 * 40 && claimedAt < 0; i++) {
      sim.tick()
      if (forester.deliveryId) claimedAt = i
    }
    expect(claimedAt).toBeGreaterThan(0)
    expect(claimedAt).toBeLessThan(20 * 20)
    run(sim, 1)
  })
})
