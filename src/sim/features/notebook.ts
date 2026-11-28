// The Mayor's Notebook: an optional, ordered checklist that walks through the town's loop.
// Goals complete from normal play (even while hidden or not yet shown); rewards are small
// bonuses claimed from the Notebook (mayor-notebook spec).
import { on } from '../commands'
import { system } from '../systems'
import { TUNING } from '../tuning'
import type { Bar, GameState } from '../types'
import { earn } from './economy'
import { isDecoration, nearSquare } from './progression'

export interface Goal {
  id: string
  text: string
  target: number
  progress: (s: GameState) => number
  reward: number
  /** The bar this goal belongs to, and the points claiming it adds there (design.md, Decision 6). */
  bar: Bar
  boost: number
  /** Something the starter town already provides: skipped in starter towns. */
  starterBuilt?: true
}

const st = (key: string) => (s: GameState) => s.notebook.stats[key] ?? 0

const working = (s: GameState) => Object.values(s.entities).filter((e) => e.kind === 'resident' && e.workplaceId).length

/** Decorations standing within reach of the Town Square. */
const squareDecorations = (s: GameState) =>
  Object.values(s.entities).filter((e) => e.kind === 'building' && isDecoration(e) && nearSquare(s, e)).length

const small = { reward: TUNING.notebookRewardSmall, boost: TUNING.notebookBoostSmall }
const medium = { reward: TUNING.notebookRewardMedium, boost: TUNING.notebookBoostMedium }

// Ids are kept for save compatibility; the order is what the Notebook shows (first 4 unclaimed).
export const GOALS: Goal[] = [
  { id: 'chopLogs', text: 'Chop 5 logs', target: 5, progress: st('picked:log'), bar: 'industry', ...small },
  { id: 'buildSawmill', text: 'Build a sawmill', target: 1, progress: st('built:sawmill'), bar: 'industry', starterBuilt: true, ...small },
  { id: 'buildStall', text: 'Build a market stall', target: 1, progress: st('built:marketStall'), bar: 'commerce', starterBuilt: true, ...small },
  { id: 'sellPlanks', text: 'Sell 10 planks', target: 10, progress: st('sold:plank'), bar: 'commerce', ...small },
  { id: 'firstWorker', text: 'Get a resident working', target: 1, progress: st('hires'), bar: 'industry', starterBuilt: true, ...medium },
  { id: 'buildForester', text: 'Build a forester’s hut', target: 1, progress: st('built:foresterHut'), bar: 'nature', starterBuilt: true, ...small },
  { id: 'buildCourierPost', text: 'Build a courier post', target: 1, progress: st('built:courierPost'), bar: 'industry', starterBuilt: true, ...small },
  { id: 'buildCottage', text: 'Build a cottage', target: 1, progress: st('built:cottage'), bar: 'comfort', ...medium },
  { id: 'paintPath', text: 'Paint 10 path tiles', target: 10, progress: st('painted:path'), bar: 'comfort', ...small },
  { id: 'buildCarpentry', text: 'Build a carpentry bench', target: 1, progress: st('built:carpentryBench'), bar: 'culture', ...small },
  { id: 'craft', text: 'Craft a decoration', target: 1, progress: st('crafted'), bar: 'culture', ...small },
  { id: 'request', text: 'Fulfil a request', target: 1, progress: st('requestsFulfilled'), bar: 'culture', ...medium },
  { id: 'flowerbeds', text: 'Plant 5 flowerbeds', target: 5, progress: st('painted:flowerbed'), bar: 'nature', ...small },
  { id: 'decorateSquare', text: 'Place 3 decorations by the Town Square', target: 3, progress: squareDecorations, bar: 'tourism', ...medium },
  { id: 'threeWorking', text: 'Have 4 residents working', target: 4, progress: working, bar: 'industry', ...medium },
  { id: 'bakeBread', text: 'Bake 10 bread', target: 10, progress: st('made:bread'), bar: 'industry', ...small },
  { id: 'welcomeVisitors', text: 'Welcome 10 visitors', target: 10, progress: st('visitors'), bar: 'tourism', ...small },
  { id: 'buildTownhouse', text: 'Build a townhouse', target: 1, progress: st('built:townhouse'), bar: 'comfort', ...medium },
  { id: 'buyLand', text: 'Buy more land', target: 1, progress: (s) => s.land.purchases, bar: 'commerce', ...medium },
]

/**
 * A starter town already has what these goals ask for: mark them done and claimed with no reward,
 * so they never show and "all done" still works (design.md, Decision 6).
 */
export function skipStarterGoals(s: GameState): void {
  for (const g of GOALS) {
    if (!g.starterBuilt) continue
    s.notebook.completed[g.id] = true
    s.notebook.claimed[g.id] = true
  }
}

/** How many unclaimed goals the Notebook shows at once (in order). */
export const VISIBLE_GOALS = 4

export function visibleGoals(s: GameState): Goal[] {
  return GOALS.filter((g) => !s.notebook.claimed[g.id]).slice(0, VISIBLE_GOALS)
}

// Track completion continuously, whether or not the goal is visible or the Notebook hidden.
system(95, (s, ctx) => {
  if (s.tick % 10 !== 0) return
  for (const g of GOALS) {
    if (s.notebook.completed[g.id]) continue
    if (g.progress(s) >= g.target) {
      s.notebook.completed[g.id] = true
      ctx.emit({ type: 'goalCompleted', goalId: g.id })
    }
  }
})

on('claimGoal', (s, cmd, ctx, p) => {
  const g = GOALS.find((x) => x.id === cmd.goalId)
  if (!g) return 'No such goal'
  if (!s.notebook.completed[g.id]) return 'Not finished yet'
  if (s.notebook.claimed[g.id]) return 'Already claimed'
  s.notebook.claimed[g.id] = true
  earn(s, g.reward, p.x, p.z, ctx)
  s.progress.bonus[g.bar] += g.boost
})

on('setNotebookHidden', (s, cmd) => {
  s.settings.notebookHidden = !!cmd.hidden
})
