import { describe, expect, it, vi } from 'vitest'
import { serialize } from '../sim'
import { makeBuilding } from '../sim/construct'
import { addTree, blankTown, P } from '../sim/testing'
import type { BlueprintEntity, SimEvent } from '../sim/types'
import { addEntity, newId } from '../sim/world'
import { createSession } from './session'
import { useTipStorage } from './tips'
import { attachTracking, goalTarget, needsBuildButton, trackGoal } from './tracking'

useTipStorage(null)

function town() {
  const t = blankTown('TRACK')
  return { ...t, session: createSession(t.s) }
}

describe('goal tracking', () => {
  it('Switch goals: only the last tracked goal counts; tracking it again stops', () => {
    const { session } = town()
    trackGoal(session, 'sellPlanks')
    trackGoal(session, 'buildCottage')
    expect(session.ui.tracked).toBe('buildCottage')
    trackGoal(session, 'buildCottage')
    expect(session.ui.tracked).toBeNull()
  })

  it('Nearest tree: retargets to the next nearest after one is felled', () => {
    const { s, p } = town()
    p.x = 20.5
    p.z = 20.5
    const near = addTree(s, 22, 20)
    const far = addTree(s, 30, 20)
    expect(goalTarget(s, 'chopLogs', P)).toEqual({ kind: 'entity', id: near.id })
    near.stage = 'stump'
    expect(goalTarget(s, 'chopLogs', P)).toEqual({ kind: 'entity', id: far.id })
    far.stage = 'stump'
    expect(goalTarget(s, 'chopLogs', P)).toBeNull()
  })

  it('Cottage blueprint: a build target until a blueprint is placed, then that blueprint', () => {
    const { s } = town()
    const t0 = goalTarget(s, 'buildCottage', P)
    expect(t0).toEqual({ kind: 'build', building: 'cottage' })
    expect(needsBuildButton(t0)).toBe(true)
    const bp = addEntity<BlueprintEntity>(s, {
      id: newId(s), kind: 'blueprint', type: 'cottage', x: 30, z: 30, rot: 0, w: 2, d: 2, variant: 0, needed: {}, delivered: {}, constructing: -1,
    })
    const t1 = goalTarget(s, 'buildCottage', P)
    expect(t1).toEqual({ kind: 'entity', id: bp.id })
    expect(needsBuildButton(t1)).toBe(false)
  })

  it('targets stalls, tools, the jobs board and the Town Square', () => {
    const { s } = town()
    expect(goalTarget(s, 'sellPlanks', P)).toBeNull()
    const stall = makeBuilding(s, 'marketStall', 30, 30)
    expect(goalTarget(s, 'sellPlanks', P)).toEqual({ kind: 'entity', id: stall.id })
    expect(goalTarget(s, 'paintPath', P)).toEqual({ kind: 'tool', tool: 'path' })
    expect(goalTarget(s, 'flowerbeds', P)).toEqual({ kind: 'tool', tool: 'flowerbed' })
    expect(goalTarget(s, 'buyLand', P)).toEqual({ kind: 'tool', tool: 'land' })
    expect(goalTarget(s, 'firstWorker', P)).toEqual({ kind: 'jobs' })
    expect(goalTarget(s, 'craft', P)).toEqual({ kind: 'build', building: 'carpentryBench' })
    const sq = makeBuilding(s, 'townSquare', 40, 40)
    s.town.squareId = sq.id
    expect(goalTarget(s, 'decorateSquare', P)).toEqual({ kind: 'entity', id: sq.id })
    expect(goalTarget(s, 'nope', P)).toBeNull()
  })

  it('bakeBread points at a bakery, else the build menu; welcomeVisitors at the Town Square', () => {
    const { s } = town()
    expect(goalTarget(s, 'bakeBread', P)).toEqual({ kind: 'build', building: 'bakery' })
    const bakery = makeBuilding(s, 'bakery', 30, 30)
    expect(goalTarget(s, 'bakeBread', P)).toEqual({ kind: 'entity', id: bakery.id })
    expect(goalTarget(s, 'welcomeVisitors', P)).toBeNull()
    const sq = makeBuilding(s, 'townSquare', 40, 40)
    s.town.squareId = sq.id
    expect(goalTarget(s, 'welcomeVisitors', P)).toEqual({ kind: 'entity', id: sq.id })
  })

  it('Chime: completing the tracked goal plays the chime and stops tracking', () => {
    const { session } = town()
    const chime = vi.fn()
    attachTracking(session, chime)
    trackGoal(session, 'sellPlanks')
    const deliver = (goalId: string) => {
      const events: SimEvent[] = [{ type: 'goalCompleted', goalId }]
      vi.spyOn(session.sim, 'drainEvents').mockReturnValueOnce(events)
      session.pumpEvents()
    }
    deliver('chopLogs')
    expect(chime).not.toHaveBeenCalled()
    expect(session.ui.tracked).toBe('sellPlanks')
    deliver('sellPlanks')
    expect(chime).toHaveBeenCalledTimes(1)
    expect(session.ui.tracked).toBeNull()
  })

  it('Not saved: tracking does not change the serialised town', () => {
    const { s, session } = town()
    const before = serialize(s)
    trackGoal(session, 'buildCottage')
    expect(serialize(s)).toBe(before)
    expect(Object.keys(s)).not.toContain('tracked')
  })
})
