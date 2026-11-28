import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addResident, atTime, blankTown, exec, makeSim, P, player, rejection, run } from '../testing'
import { clockText, phaseOf, timeOfDay } from '../time'
import { TUNING } from '../tuning'
import type { GameState, TreeEntity } from '../types'
import { addEntity, newId } from '../world'
import { GOALS, skipStarterGoals, visibleGoals } from './notebook'

describe("Mayor's Notebook", () => {
  it('shows progress toward the current goal', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.notebook.stats['picked:log'] = 3
    const g = GOALS.find((x) => x.id === 'chopLogs')!
    expect(`${g.progress(s)}/${g.target}`).toBe('3/5')
  })

  it('economy goal: a resident taking their first vacancy completes "Get a resident working"', () => {
    const { sim, s } = blankTown('ECONOMY-GOAL')
    atTime(s, 0.35)
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    addResident(s, 25, 25)
    run(sim, 20)
    expect(s.notebook.completed['firstWorker']).toBeFalsy()
    mill.workload = 15
    run(sim, 20)
    run(sim, 10)
    expect(s.notebook.completed['firstWorker']).toBe(true)
  })

  it('a goal met before it is visible shows as complete when it appears', () => {
    const sim = makeSim()
    const s = sim.getState()
    expect(visibleGoals(s).some((g) => g.id === 'buildCottage')).toBe(false)
    s.notebook.stats['built:cottage'] = 1
    run(sim, 10)
    expect(s.notebook.completed['buildCottage']).toBe(true)
  })

  it('completes while the Notebook is hidden', () => {
    const sim = makeSim('HIDDEN', { notebookHidden: true })
    const s = sim.getState()
    s.notebook.stats['built:sawmill'] = 1
    run(sim, 10)
    expect(s.notebook.completed['buildSawmill']).toBe(true)
  })

  it('Claim reward: the coins are added, its bar gets the boost, once', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.notebook.stats['picked:log'] = 5
    run(sim, 10)
    const before = s.coins
    const bar = GOALS.find((g) => g.id === 'chopLogs')!.bar
    expect(bar).toBe('industry')
    const bonus = s.progress.bonus.industry
    exec(sim, { type: 'claimGoal', playerId: P, goalId: 'chopLogs' })
    expect(s.coins).toBe(before + TUNING.notebookRewardSmall)
    expect(s.progress.bonus.industry).toBe(bonus + TUNING.notebookBoostSmall)
    expect(s.notebook.claimed['chopLogs']).toBe(true)
    expect(rejection(exec(sim, { type: 'claimGoal', playerId: P, goalId: 'chopLogs' }))).toBe('Already claimed')
    expect(s.coins).toBe(before + TUNING.notebookRewardSmall)
    expect(s.progress.bonus.industry).toBe(bonus + TUNING.notebookBoostSmall)
    // The boost shows in the bar on the next recompute.
    const best = s.progress.best.industry
    run(sim, 21)
    expect(s.progress.best.industry).toBeGreaterThanOrEqual(best + TUNING.notebookBoostSmall)
  })

  it('Starter town skips built goals: "Build a sawmill" never shows, and the list starts with goals still needed', () => {
    const sim = makeSim()
    const s = sim.getState()
    skipStarterGoals(s)
    run(sim, 10)
    const shown = visibleGoals(s).map((g) => g.id)
    expect(shown).not.toContain('buildSawmill')
    expect(shown).toEqual(['chopLogs', 'sellPlanks', 'buildCottage', 'paintPath'])
    // Skipped goals give nothing.
    expect(s.coins).toBe(0)
    for (const g of GOALS.filter((x) => x.starterBuilt)) expect(s.notebook.claimed[g.id], g.id).toBe(true)
  })

  it('a town without the starter town keeps every goal', () => {
    const s = makeSim().getState()
    expect(visibleGoals(s).map((g) => g.id)).toEqual(['chopLogs', 'buildSawmill', 'buildStall', 'sellPlanks'])
  })

  it('every goal belongs to a bar with a boost, and goal ids are unique', () => {
    expect(new Set(GOALS.map((g) => g.id)).size).toBe(GOALS.length)
    for (const g of GOALS) expect(g.boost, g.id).toBeGreaterThan(0)
    expect(GOALS.filter((g) => g.starterBuilt).map((g) => g.id).sort()).toEqual(
      ['buildCourierPost', 'buildForester', 'buildSawmill', 'buildStall', 'firstWorker'])
  })

  it('"Place 3 decorations by the Town Square" counts decorations near the square only', () => {
    const sim = makeSim()
    const s = sim.getState()
    const sq = s.entities[s.town.squareId!]!
    if (sq.kind !== 'building') throw new Error('no square')
    const g = GOALS.find((x) => x.id === 'decorateSquare')!
    for (const [x, z] of [[sq.x - 1, sq.z - 1], [sq.x + 3, sq.z], [sq.x + 6, sq.z + 1]] as const) {
      const at = s.map.occupant[x + z * s.map.w]
      if (at) delete s.entities[at]
      makeBuilding(s, 'bench', x, z)
    }
    makeBuilding(s, 'bench', sq.x + 10, sq.z) // too far
    expect(g.progress(s)).toBe(3)
  })

  it('cannot claim an unfinished goal', () => {
    const sim = makeSim()
    expect(rejection(exec(sim, { type: 'claimGoal', playerId: P, goalId: 'buyLand' }))).toBe('Not finished yet')
  })

  it('every rewarded action is still possible without rewards (rewards are bonuses)', () => {
    // The first loop (sawmill, stall) costs only logs, so no Notebook coins are ever required, and
    // each goal pays at most a medium reward.
    for (const g of GOALS) expect(g.reward, g.id).toBeLessThanOrEqual(TUNING.notebookRewardMedium)
    const total = GOALS.reduce((n, g) => n + g.reward, 0)
    // Under six land purchases' worth across all 19 goals (visitors-and-chains added two small ones).
    expect(total).toBeLessThan(TUNING.landBasePrice * 6)
  })

  it('hiding the Notebook is a saved setting', () => {
    const sim = makeSim()
    exec(sim, { type: 'setNotebookHidden', playerId: P, hidden: true })
    expect(sim.getState().settings.notebookHidden).toBe(true)
  })
})

function tree(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, { id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: TUNING.chopsPerTree, grow: 0, growTotal: 0, planted: false, variant: 0 })
}

describe('day/night cycle', () => {
  it('starts in the morning and returns to the same time after a full day', () => {
    const sim = makeSim()
    const s = sim.getState()
    const t0 = timeOfDay(s)
    expect(phaseOf(t0)).toBe('day')
    run(sim, 20)
    s.tick += TUNING.dayTicks - 20 // time is derived from the tick count
    expect(timeOfDay(s)).toBeCloseTo(t0)
    expect(clockText(0.5)).toBe('12:00')
  })

  it('yields and speeds are identical at night and in the day', () => {
    function work(atNight: boolean) {
      const sim = makeSim('NIGHT')
      const s = sim.getState()
      if (atNight) s.tick = Math.round(TUNING.dayTicks * 0.6) // ~ 21:36
      expect(phaseOf(timeOfDay(s))).toBe(atNight ? 'night' : 'day')
      const p = player(s)
      const t = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
      const mill = makeBuilding(s, 'sawmill', Math.floor(p.x) - 3, Math.floor(p.z))
      for (let i = 0; i < TUNING.chopsPerTree; i++) {
        p.cooldown = 0
        exec(sim, { type: 'interact', playerId: P, targetId: t.id })
      }
      mill.logsIn = 5
      run(sim, TUNING.sawmillTicksPerLog * 5 + 2)
      const x0 = p.x
      sim.submit({ type: 'setMoveInput', playerId: P, x: 1, y: -1 })
      run(sim, 5)
      return { logs: Object.values(s.entities).filter((e) => e.kind === 'pile' && e.item === 'log').length, planks: mill.planksOut, moved: p.x - x0 }
    }
    expect(work(true)).toEqual(work(false))
  })
})
