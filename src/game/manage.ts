// Opening a workplace's Manage panel (workplaces spec): F next to it, or clicking it within reach.
import { BUILDINGS } from '../sim/buildings'
import { PANEL_REACH } from '../sim/features/storage'
import type { BuildingEntity } from '../sim/types'
import { distanceToEntity } from '../sim/world'
import type { Session } from './session'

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

export function openManage(session: Session, id?: string): void {
  if (session.ui.mode.kind !== 'play' || session.ui.paused) return
  const s = session.state()
  const p = s.players[session.playerId]
  const target = id ? s.entities[id] : nearestWorkplace(session)
  if (!target || target.kind !== 'building' || !BUILDINGS[target.type].workplace || !p) return
  if (distanceToEntity(target, p.x, p.z) > PANEL_REACH) {
    session.setUi({ notices: [...session.ui.notices, { id: -Date.now(), text: 'Walk closer to manage it', at: performance.now() }].slice(-4) })
    return
  }
  session.setUi({ panel: target.id })
}
