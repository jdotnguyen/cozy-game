// Opening a workplace's Manage panel (workplaces spec): F next to it, or clicking it within reach.
import { BUILDINGS } from '../sim/buildings'
import { PANEL_REACH } from '../sim/features/storage'
import { hasAbility } from '../sim/tiers'
import type { BuildingEntity } from '../sim/types'
import { distanceToEntity } from '../sim/world'
import type { Session } from './session'
import { tipAction } from './tips'

/** The nearest workplace within panel reach of the local player. */
export function nearestWorkplace(session: Session): BuildingEntity | null {
  const s = session.state()
  const p = s.players[session.playerId]
  if (!p) return null
  let best: BuildingEntity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || !BUILDINGS[e.type].workplace) continue
    const d = distanceToEntity(e, p.x, p.z)
    if (d <= PANEL_REACH && d < bd) { bd = d; best = e }
  }
  return best
}

/** The panel opened from anywhere (Commerce tier 2): the in-world panel stays open however far the player is. */
export const isAnywherePanel = (session: Session, id: string): boolean => session.ui.panelAnywhere && session.ui.panel === id

/** `anywhere` skips the reach check, and only counts once the town has the manageAnywhere ability. */
export function openManage(session: Session, id?: string, opts: { anywhere?: boolean } = {}): void {
  if (session.ui.mode.kind !== 'play' || session.ui.paused) return
  const s = session.state()
  const p = s.players[session.playerId]
  const target = id ? s.entities[id] : nearestWorkplace(session)
  if (!target || target.kind !== 'building' || !BUILDINGS[target.type].workplace || !p) return
  const far = distanceToEntity(target, p.x, p.z) > PANEL_REACH
  if (far && opts.anywhere && hasAbility(s, 'manageAnywhere')) {
    session.setUi({ panel: target.id, panelAnywhere: true })
    tipAction(session, 'manageOpened')
    return
  }
  if (far) {
    session.notify('Walk closer to manage it')
    return
  }
  session.setUi({ panel: target.id })
  tipAction(session, 'manageOpened')
}
