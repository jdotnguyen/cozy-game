import { useFrame } from '@react-three/fiber'
import type { ReactNode } from 'react'
import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { setMode } from '../game/modes'
import { ITEMS, TUNING, type BuildingEntity, type Entity, type ItemKind, type JobKind, type ResidentEntity } from '../sim'
import { BUILDINGS } from '../sim/buildings'
import { PANEL_REACH } from '../sim/features/storage'
import { JOB_NAMES, QUIRK_TEXT, residentStatus } from '../sim/features/workers'
import { countItem } from '../sim/inventory'
import { distanceToEntity, entityCenter } from '../sim/world'
import { itemIcon } from '../ui/icons'
import { WorldHtml } from './WorldHtml'

/** Anchored in-world panel for whatever the player opened with E (hud spec: systems live in the world). */
export function InWorldPanel() {
  const session = useSession()
  const panelId = useUi((u) => u.panel)
  // Close the panel when its target is gone or the player walks away.
  useFrame(() => {
    const id = session.ui.panel
    if (!id) return
    const s = session.state()
    const e = s.entities[id]
    const p = s.players[session.playerId]
    if (!e || !p || (session.ui.mode.kind === 'play' && distanceToEntity(e, p.x, p.z) > PANEL_REACH + 1)) session.setUi({ panel: null })
  })
  if (!panelId) return null
  return <PanelFor id={panelId} />
}

function PanelFor({ id }: { id: string }) {
  const pos = useSimSelector((s) => {
    const e = s.entities[id]
    if (!e) return null
    const [x, z] = entityCenter(e)
    const h = e.kind === 'resident' ? 1.9 : e.kind === 'building' && e.type === 'cottage' ? 2.4 : 1.9
    return [x, h, z] as [number, number, number]
  }, jsonEqual)
  const kind = useSimSelector((s) => {
    const e = s.entities[id]
    return e ? (e.kind === 'building' ? e.type : e.kind) : null
  })
  if (!pos || !kind) return null
  return (
    <WorldHtml position={pos} zIndexRange={[30, 0]}>
      <div className="world-label" onPointerDown={(e) => e.stopPropagation()}>
        <PanelBody id={id} kind={kind} />
      </div>
    </WorldHtml>
  )
}

function Close() {
  const session = useSession()
  return (
    <button type="button" aria-label="Close" onClick={() => session.setUi({ panel: null })} style={{ float: 'right', padding: '0 6px', marginLeft: 8 }}>
      ×
    </button>
  )
}

function useEntity<T extends Entity>(id: string): T | null {
  return useSimSelector((s) => (s.entities[id] ? (JSON.parse(JSON.stringify(s.entities[id])) as T) : null), jsonEqual)
}

function useBackpack() {
  const session = useSession()
  return useSimSelector((s) => s.players[session.playerId]?.backpack ?? [], jsonEqual)
}

function PanelBody({ id, kind }: { id: string; kind: string }) {
  switch (kind) {
    case 'resident': return <ResidentPanel id={id} />
    case 'crate':
    case 'storageShed': return <StoragePanel id={id} />
    case 'sawmill': return <SawmillPanel id={id} />
    case 'carpentryBench': return <CarpentryPanel id={id} />
    case 'requestBoard': return <BoardPanel id={id} />
    case 'marketStall': return <StallPanel id={id} />
    default: return <SimplePanel id={id} />
  }
}

function Title({ children }: { children: ReactNode }) {
  return (
    <h4>
      <Close />
      {children}
    </h4>
  )
}

function SimplePanel({ id }: { id: string }) {
  const e = useEntity<Entity>(id)
  if (!e || e.kind !== 'building') return null
  return <Title>{BUILDINGS[e.type].name}</Title>
}

function StoragePanel({ id }: { id: string }) {
  const session = useSession()
  const b = useEntity<BuildingEntity>(id)
  const pack = useBackpack()
  if (!b) return null
  const stored = b.storage.filter(Boolean) as { item: ItemKind; qty: number }[]
  const carried = [...new Set(pack.filter(Boolean).map((sl) => sl!.item))]
  return (
    <>
      <Title>{BUILDINGS[b.type].name}</Title>
      <div className="items">{stored.length ? stored.map((sl, i) => <span key={i}>{itemIcon(sl.item)} {sl.qty}</span>) : <span>Empty</span>}</div>
      <div className="actions">
        {[...new Set(stored.map((sl) => sl.item))].map((item) => (
          <button key={`o-${item}`} type="button" onClick={() => session.send({ type: 'storageTransfer', id, item, qty: 99, dir: 'out' })}>
            Take {itemIcon(item)}
          </button>
        ))}
        {carried.map((item) => (
          <button key={`i-${item}`} type="button" onClick={() => session.send({ type: 'storageTransfer', id, item, qty: countItem(pack, item), dir: 'in' })}>
            Store {itemIcon(item)}
          </button>
        ))}
      </div>
    </>
  )
}

function SawmillPanel({ id }: { id: string }) {
  const b = useEntity<BuildingEntity>(id)
  if (!b) return null
  return (
    <>
      <Title>Sawmill</Title>
      <div className="items">
        <span>{itemIcon('log')} {b.logsIn} waiting</span>
        <span>{itemIcon('plank')} {b.planksOut} ready</span>
        <span>{itemIcon('sawdust')} {b.sawdust} sawdust in the bin</span>
      </div>
      <div style={{ fontSize: 12, marginTop: 4 }}>E: drop off logs and collect planks</div>
    </>
  )
}

function CarpentryPanel({ id }: { id: string }) {
  const session = useSession()
  const b = useEntity<BuildingEntity>(id)
  const pack = useBackpack()
  if (!b) return null
  const planks = countItem(pack, 'plank')
  return (
    <>
      <Title>Carpentry bench</Title>
      {b.craft ? (
        <div>
          Making a {ITEMS[b.craft.item].name.toLowerCase()}… {Math.ceil(b.craft.remaining / 20)}s
        </div>
      ) : (
        <div className="actions">
          {(Object.entries(TUNING.recipes) as ['bench' | 'birdhouse' | 'fence', { planks: number }][]).map(([item, r]) => (
            <button key={item} type="button" disabled={planks < r.planks} onClick={() => session.send({ type: 'craft', benchId: id, item })}>
              {itemIcon(item)} {ITEMS[item].name} · {r.planks} {itemIcon('plank')}
            </button>
          ))}
        </div>
      )}
      <div style={{ fontSize: 12, marginTop: 4 }}>You have {planks} planks</div>
    </>
  )
}

function BoardPanel({ id }: { id: string }) {
  const session = useSession()
  const b = useEntity<BuildingEntity>(id)
  const pack = useBackpack()
  if (!b) return null
  return (
    <>
      <Title>Request board</Title>
      {b.requests.length === 0 && <div>New requests coming soon…</div>}
      {b.requests.map((r) => {
        const have = countItem(pack, r.item)
        return (
          <div key={r.id} className="goal">
            <span>
              {itemIcon(r.item)} {r.qty} × {ITEMS[r.item].name.toLowerCase()}
            </span>
            <span className="progress">🪙 {r.reward}</span>
            <button type="button" disabled={have < r.qty} onClick={() => session.send({ type: 'fulfilRequest', boardId: id, requestId: r.id })}>
              Give
            </button>
          </div>
        )
      })}
    </>
  )
}

function StallPanel({ id }: { id: string }) {
  const b = useEntity<BuildingEntity>(id)
  const keeper = useSimSelector((s) => (b?.keeperId ? (s.entities[b.keeperId] as ResidentEntity | undefined)?.name ?? null : null))
  if (!b) return null
  const stock = b.storage.filter(Boolean) as { item: ItemKind; qty: number }[]
  return (
    <>
      <Title>Market stall</Title>
      <div>{keeper ? `${keeper} is minding the stall` : 'E: sell what you carry'}</div>
      {stock.length > 0 && <div className="items">{stock.map((sl, i) => <span key={i}>{itemIcon(sl.item)} {sl.qty}</span>)}</div>}
    </>
  )
}

function ResidentPanel({ id }: { id: string }) {
  const session = useSession()
  const r = useEntity<ResidentEntity>(id)
  const unlocked = useSimSelector((s) => s.unlockedJobs, jsonEqual)
  if (!r) return null
  const job = r.job
  return (
    <>
      <Title>{r.name}</Title>
      <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{QUIRK_TEXT[r.quirk]}</div>
      <div style={{ margin: '4px 0' }}>{job ? JOB_NAMES[job.kind] : 'No job yet'} · {residentStatus(r)}</div>
      {r.offer && (
        <div className="actions">
          <button type="button" className="primary" onClick={() => session.send({ type: 'acceptOffer', residentId: id })}>
            Yes, be our {JOB_NAMES[r.offer].toLowerCase()}!
          </button>
          <button type="button" onClick={() => session.send({ type: 'declineOffer', residentId: id })}>
            Not now
          </button>
        </div>
      )}
      {!r.offer && (
        <div className="actions">
          {(unlocked as JobKind[]).filter((k) => k !== job?.kind).map((k) => (
            <button key={k} type="button" onClick={() => session.send({ type: 'assignJob', residentId: id, job: k })}>
              Make {JOB_NAMES[k].toLowerCase()}
            </button>
          ))}
          {unlocked.length === 0 && <span style={{ fontSize: 12 }}>Do a job near {r.name} and they will learn it.</span>}
        </div>
      )}
      {job && (
        <div className="actions">
          {(job.kind === 'chopper' || job.kind === 'planter') && (
            <button type="button" onClick={() => { session.view.areaDraft = [...job.area]; setMode(session, { kind: 'area', residentId: id }) }}>
              Paint work area
            </button>
          )}
          {job.kind === 'courier' && (
            <button type="button" onClick={() => setMode(session, { kind: 'route', residentId: id, from: null })}>
              Set route
            </button>
          )}
          <button type="button" onClick={() => session.send({ type: 'unassignJob', residentId: id })}>
            Stop working
          </button>
        </div>
      )}
    </>
  )
}
