// Tracking one Notebook goal (objective-tracking spec; design.md, Decision 8). The tracked goal
// lives in session.ui only: it is personal, never saved and never changes the simulation.
import { playSfx } from '../audio/engine'
import { GOALS } from '../sim/features/notebook'
import type { BuildingType, Entity, GameState } from '../sim/types'
import { distanceToEntity } from '../sim/world'
import type { Session } from './session'
import { tipAction } from './tips'

export type GoalTarget =
  /** A thing in the world: its tiles are tinted and an edge arrow points to it. */
  | { kind: 'entity'; id: string }
  /** Nothing to point at yet: pulse the Build button and mark this building in the build menu. */
  | { kind: 'build'; building: BuildingType }
  /** A tool in the build menu (paint paths, flowerbeds, buy land). */
  | { kind: 'tool'; tool: 'path' | 'flowerbed' | 'land' }
  /** The jobs board: no world target, the J button pulses. */
  | { kind: 'jobs' }

/** The entity of the given kind (and type) nearest to the player. */
function nearest(s: GameState, playerId: string, pick: (e: Entity) => boolean): Entity | null {
  const p = s.players[playerId]
  if (!p) return null
  let best: Entity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (!pick(e)) continue
    const d = distanceToEntity(e, p.x, p.z)
    if (d < bd) { bd = d; best = e }
  }
  return best
}

const entityOf = (e: Entity | null): GoalTarget | null => (e ? { kind: 'entity', id: e.id } : null)
const building = (type: BuildingType) => (e: Entity) => e.kind === 'building' && e.type === type

/** A blueprint of this type if one exists, else the build hint for it. */
function buildTarget(type: BuildingType): (s: GameState, playerId: string) => GoalTarget {
  return (s, playerId) => entityOf(nearest(s, playerId, (e) => e.kind === 'blueprint' && e.type === type)) ?? { kind: 'build', building: type }
}

type Resolver = (s: GameState, playerId: string) => GoalTarget | null

/** One resolver per goal in GOALS. */
const RESOLVERS: Record<string, Resolver> = {
  chopLogs: (s, p) => entityOf(nearest(s, p, (e) => e.kind === 'tree' && e.stage === 'tree')),
  sellPlanks: (s, p) => entityOf(nearest(s, p, building('marketStall'))),
  request: (s, p) => entityOf(nearest(s, p, building('requestBoard'))),
  craft: (s, p) => entityOf(nearest(s, p, building('carpentryBench'))) ?? buildTarget('carpentryBench')(s, p),
  buildSawmill: buildTarget('sawmill'),
  buildStall: buildTarget('marketStall'),
  buildForester: buildTarget('foresterHut'),
  buildCourierPost: buildTarget('courierPost'),
  buildCottage: buildTarget('cottage'),
  buildCarpentry: buildTarget('carpentryBench'),
  buildTownhouse: buildTarget('townhouse'),
  bakeBread: (s, p) => entityOf(nearest(s, p, building('bakery'))) ?? { kind: 'build', building: 'bakery' },
  welcomeVisitors: (s) => (s.town.squareId && s.entities[s.town.squareId] ? { kind: 'entity', id: s.town.squareId } : null),
  paintPath: () => ({ kind: 'tool', tool: 'path' }),
  flowerbeds: () => ({ kind: 'tool', tool: 'flowerbed' }),
  decorateSquare: (s) => (s.town.squareId && s.entities[s.town.squareId] ? { kind: 'entity', id: s.town.squareId } : null),
  firstWorker: () => ({ kind: 'jobs' }),
  threeWorking: () => ({ kind: 'jobs' }),
  buyLand: () => ({ kind: 'tool', tool: 'land' }),
}

/** Where a goal can be done, from the local player's point of view; recomputed on each call. */
export function goalTarget(s: GameState, goalId: string, playerId: string): GoalTarget | null {
  if (!GOALS.some((g) => g.id === goalId)) return null
  return RESOLVERS[goalId]?.(s, playerId) ?? null
}

/** Whether this target wants the HUD Build button to pulse. */
export function needsBuildButton(target: GoalTarget | null): boolean {
  return target?.kind === 'build' || target?.kind === 'tool'
}

/** Track a goal, replacing any other; tracking the same goal again (or null) stops tracking. */
export function trackGoal(session: Session, goalId: string | null): void {
  const next = goalId === null || session.ui.tracked === goalId ? null : goalId
  session.setUi({ tracked: next })
  if (next) tipAction(session, 'goalTracked')
}

/**
 * Stop tracking a goal when it completes, with a chime. Kept apart from attachTips so tracking
 * works with tips off. Returns the cleanup. `chime` is replaceable for tests.
 */
export function attachTracking(session: Session, chime: () => void = () => playSfx('chime')): () => void {
  return session.onEvents((events) => {
    const id = session.ui.tracked
    if (id && events.some((e) => e.type === 'goalCompleted' && e.goalId === id)) {
      chime()
      session.setUi({ tracked: null })
    }
  })
}
