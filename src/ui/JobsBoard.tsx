// The town jobs board (J): every workplace's staff and open vacancies, and the delivery queue in
// order with each job's state. Close lowers a staff limit; Cancel drops a delivery. No reordering
// (workplaces and deliveries specs).
import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { openManage } from '../game/manage'
import { tipAction } from '../game/tips'
import { goalTarget } from '../game/tracking'
import { hasAbility } from '../sim/tiers'
import { workplaceInfo } from '../game/workplaceInfo'
import { ITEMS, type GameState } from '../sim'
import { BUILDINGS } from '../sim/buildings'
import { deliveryProblem } from '../sim/features/deliveries'
import { workplaces } from '../sim/features/workplaces'
import { itemIcon } from './icons'
import { Panel, useClosedAfterExit } from './kit/Panel'
import './build.css'

function nameOf(s: GameState, id: string | null): string {
  if (!id) return 'storage'
  const e = s.entities[id]
  if (!e) return 'gone'
  if (e.kind === 'building' || e.kind === 'blueprint') return BUILDINGS[e.type].name + (e.kind === 'blueprint' ? ' (blueprint)' : '')
  if (e.kind === 'resident') return e.name
  return e.kind
}

function boardData(s: GameState) {
  return {
    places: workplaces(s).map((b) => workplaceInfo(s, b.id)!).filter(Boolean),
    deliveries: s.deliveries.map((d) => ({
      id: d.id,
      item: d.item,
      qty: d.qty,
      from: nameOf(s, d.claim?.from ?? d.from),
      to: nameOf(s, d.claim?.to ?? d.to),
      state: d.claim ? `${nameOf(s, d.claim.by)} is ${d.claim.picked ? 'carrying it' : 'on the way'}` : deliveryProblem(s, d) ?? 'Waiting for a courier',
      blocked: !d.claim && deliveryProblem(s, d) !== null,
    })),
  }
}

export function JobsBoard() {
  const session = useSession()
  const open = useUi((u) => u.jobsOpen)
  const mode = useUi((u) => u.mode.kind)
  const data = useSimSelector(boardData, jsonEqual)
  const anywhere = useSimSelector((s) => hasAbility(s, 'manageAnywhere'))
  const tracked = useUi((u) => u.tracked)
  const showTab = useClosedAfterExit(open)
  const pulse = useSimSelector((s) => (tracked ? goalTarget(s, tracked, session.playerId)?.kind === 'jobs' : false))
  if (mode !== 'play') return null
  return (
    <>
      {showTab && (
        <button type="button" className={`jobs-tab${pulse ? ' tracked' : ''}`} data-sfx="open" onClick={() => { session.setUi({ jobsOpen: true }); tipAction(session, 'jobsOpened') }} title="Town jobs board (J)">
          🧑‍🌾 Jobs
        </button>
      )}
      <Panel
        open={open}
        as="aside"
        className="side-panel jobs"
        aria-label="Town jobs board"
        title="🧑‍🌾 Town jobs"
        actions={
          <button type="button" data-role="ghost" data-size="sm" data-sfx="close" aria-label="Close jobs board" onClick={() => session.setUi({ jobsOpen: false })}>
            –
          </button>
        }
      >
        <h4>Workplaces</h4>
        {data.places.length === 0 && <div className="muted">Build a forester's hut, sawmill, stall or courier post to hire residents.</div>}
        <div className="list-group">
          {data.places.map((w) => (
            <div key={w.id} className="list-row job">
              <span className="grow">
                {anywhere ? (
                  <button type="button" data-role="ghost" data-size="sm" className="job-name" title="Open its Manage panel from anywhere" onClick={() => openManage(session, w.id, { anywhere: true })}>
                    <strong>{w.name}</strong>
                  </button>
                ) : (
                  <strong>{w.name}</strong>
                )}{' '}
                · {w.staff.length ? w.staff.map((r) => r.name + (r.pinned ? ' 📌' : '')).join(', ') : <span className="muted">nobody</span>}
                {w.openVacancies > 0 && <span className="muted"> · {w.openVacancies} open</span>}
              </span>
              {w.openVacancies > 0 && (
                <button type="button" data-size="sm" title="Close one vacancy (lowers the staff limit)" onClick={() => session.send({ type: 'setStaffLimit', workplaceId: w.id, limit: w.limit - 1 })}>
                  Close
                </button>
              )}
            </div>
          ))}
        </div>
        <h4>Deliveries (oldest first)</h4>
        {data.deliveries.length === 0 && <div className="muted">Nothing to carry right now.</div>}
        <div className="list-group">
          {data.deliveries.map((d) => (
            <div key={d.id} className="list-row job">
              <span className="grow">
                {itemIcon(d.item)} {d.qty} {ITEMS[d.item].name.toLowerCase()} · {d.from} → {d.to}
                <div className={d.blocked ? 'problem' : 'muted'}>{d.state}</div>
              </span>
              <button type="button" data-size="sm" onClick={() => session.send({ type: 'cancelDelivery', deliveryId: d.id })}>Cancel</button>
            </div>
          ))}
        </div>
      </Panel>
    </>
  )
}
