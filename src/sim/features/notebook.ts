// The Mayor's Notebook: an optional, ordered checklist that walks through the town's loop.
// Goals complete from normal play (even while hidden or not yet shown); rewards are small
// bonuses claimed from the Notebook (mayor-notebook spec).
import { on } from '../commands'
import { system } from '../systems'
import { TUNING } from '../tuning'
import type { GameState } from '../types'
import { earn } from './economy'

export interface Goal {
  id: string
  text: string
  target: number
  progress: (s: GameState) => number
  reward: number
}

const st = (key: string) => (s: GameState) => s.notebook.stats[key] ?? 0

const working = (s: GameState) => Object.values(s.entities).filter((e) => e.kind === 'resident' && e.workplaceId).length

export const GOALS: Goal[] = [
  { id: 'chopLogs', text: 'Chop 5 logs', target: 5, progress: st('picked:log'), reward: TUNING.notebookRewardSmall },
  { id: 'buildSawmill', text: 'Build a sawmill', target: 1, progress: st('built:sawmill'), reward: TUNING.notebookRewardSmall },
  { id: 'buildStall', text: 'Build a market stall', target: 1, progress: st('built:marketStall'), reward: TUNING.notebookRewardSmall },
  { id: 'sellPlanks', text: 'Sell 10 planks', target: 10, progress: st('sold:plank'), reward: TUNING.notebookRewardSmall },
  { id: 'buildCottage', text: 'Build a cottage', target: 1, progress: st('built:cottage'), reward: TUNING.notebookRewardMedium },
  { id: 'firstWorker', text: 'Get a resident working', target: 1, progress: st('hires'), reward: TUNING.notebookRewardMedium },
  { id: 'buildForester', text: 'Build a forester’s hut', target: 1, progress: st('built:foresterHut'), reward: TUNING.notebookRewardSmall },
  { id: 'buildCourierPost', text: 'Build a courier post', target: 1, progress: st('built:courierPost'), reward: TUNING.notebookRewardSmall },
  { id: 'craft', text: 'Craft a decoration', target: 1, progress: st('crafted'), reward: TUNING.notebookRewardSmall },
  { id: 'request', text: 'Fulfil a request', target: 1, progress: st('requestsFulfilled'), reward: TUNING.notebookRewardMedium },
  { id: 'threeWorking', text: 'Have 3 residents working', target: 3, progress: working, reward: TUNING.notebookRewardMedium },
  { id: 'buildTownhouse', text: 'Build a townhouse', target: 1, progress: st('built:townhouse'), reward: TUNING.notebookRewardMedium },
  { id: 'buyLand', text: 'Buy more land', target: 1, progress: (s) => s.land.purchases, reward: TUNING.notebookRewardMedium },
]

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
})

on('setNotebookHidden', (s, cmd) => {
  s.settings.notebookHidden = !!cmd.hidden
})
