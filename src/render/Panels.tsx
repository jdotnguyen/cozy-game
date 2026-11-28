import { useFrame } from '@react-three/fiber'
import type { CSSProperties, ReactNode } from 'react'
import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { joblessResidents, workplaceInfo } from '../game/workplaceInfo'
import { ITEMS, TUNING, type BuildingEntity, type BuildingType, type Entity, type ItemKind, type RecipeId, type ResidentEntity } from '../sim'
import { BUILDINGS } from '../sim/buildings'
import { recipeAvailable, recipeOf, RECIPES } from '../sim/features/recipes'
import { buildingUnlockLabel } from '../sim/tiers'
import { priceOf } from '../sim/features/economy'
import { isAnywherePanel } from '../game/manage'
import { PANEL_REACH } from '../sim/features/storage'
import { QUIRK_TEXT, residentStatus, ROLE_NAMES } from '../sim/features/workers'
import { roleOf } from '../sim/features/workplaces'
import { StaffBadge } from '../ui/StaffBadge'
import { RadiusRing } from './BuildTools'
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
    if (!e || !p || (session.ui.mode.kind === 'play' && !isAnywherePanel(session, id) && distanceToEntity(e, p.x, p.z) > PANEL_REACH + 1)) session.setUi({ panel: null })
  })
  if (!panelId) return null
  return <PanelFor id={panelId} />
}

function PanelFor({ id }: { id: string }) {
  const pos = useSimSelector((s) => {
    const e = s.entities[id]
    if (!e) return null
    const [x, z] = entityCenter(e)
    const h = e.kind === 'resident' ? 1.9 : e.kind === 'building' && (e.type === 'cottage' || e.type === 'townhouse') ? 2.4 : 1.9
    return [x, h, z] as [number, number, number]
  }, jsonEqual)
  const kind = useSimSelector((s) => {
    const e = s.entities[id]
    return e ? (e.kind === 'building' ? e.type : e.kind) : null
  })
  if (!pos || !kind) return null
  return (
    <>
      <WorldHtml position={pos} zIndexRange={[30, 0]}>
        <div className="world-label" onPointerDown={(e) => e.stopPropagation()}>
          <PanelBody id={id} kind={kind} />
        </div>
      </WorldHtml>
      {kind === 'foresterHut' && (
        <group position={[pos[0], 0, pos[2]]}>
          <RadiusRing color="#f4d6a8" />
        </group>
      )}
    </>
  )
}

function Close() {
  const session = useSession()
  return (
    <button type="button" className="close" data-size="sm" aria-label="Close" onClick={() => session.setUi({ panel: null })}>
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
    case 'storageShed':
    case 'warehouse': return <StoragePanel id={id} />
    case 'sawmill':
    case 'marketStall':
    case 'foresterHut':
    case 'courierPost':
    case 'wheatField':
    case 'bakery':
    case 'orchard':
    case 'craftWorkshop': return <WorkplacePanel id={id} kind={kind} />
    case 'carpentryBench': return <CarpentryPanel id={id} />
    case 'requestBoard': return <BoardPanel id={id} />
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
          <button key={`o-${item}`} type="button" data-size="sm" onClick={() => session.send({ type: 'storageTransfer', id, item, qty: 99, dir: 'out' })}>
            Take {itemIcon(item)}
          </button>
        ))}
        {carried.map((item) => (
          <button key={`i-${item}`} type="button" data-size="sm" onClick={() => session.send({ type: 'storageTransfer', id, item, qty: countItem(pack, item), dir: 'in' })}>
            Store {itemIcon(item)}
          </button>
        ))}
      </div>
    </>
  )
}

/** Workplace details shown in its Manage panel, above the staff controls. */
function WorkplaceDetails({ id, kind }: { id: string; kind: string }) {
  const session = useSession()
  const b = useEntity<BuildingEntity>(id)
  if (!b) return null
  if (BUILDINGS[b.type].recipes) return <RecipeDetails id={id} />
  if (kind === 'sawmill') {
    return (
      <div className="items">
        <span>{itemIcon('log')} {b.logsIn} waiting</span>
        <span>{itemIcon('plank')} {b.planksOut} ready</span>
        <span>{itemIcon('sawdust')} {b.sawdust} sawdust</span>
      </div>
    )
  }
  if (kind === 'foresterHut') {
    const held = b.out.filter(Boolean) as { item: ItemKind; qty: number }[]
    return <div className="items">{held.length ? held.map((sl, i) => <span key={i}>{itemIcon(sl.item)} {sl.qty}</span>) : <span className="muted">Store empty</span>}</div>
  }
  if (kind === 'marketStall') {
    const sellable = (Object.keys(ITEMS) as ItemKind[]).filter((item) => priceOf(item) !== null)
    const stock = b.storage.filter(Boolean) as { item: ItemKind; qty: number }[]
    const toggle = (item: ItemKind, on: boolean) => {
      const items = on ? [...b.sells, item] : b.sells.filter((x) => x !== item)
      session.send({ type: 'setStallItems', stallId: id, items })
    }
    return (
      <>
        {stock.length > 0 && <div className="items">{stock.map((sl, i) => <span key={i}>{itemIcon(sl.item)} {sl.qty}</span>)}</div>}
        <div className="muted">Sells on its own:</div>
        <div className="ticks">
          {sellable.map((item) => (
            <label key={item} className="check">
              <input type="checkbox" checked={b.sells.includes(item)} onChange={(e) => toggle(item, e.target.checked)} />
              {itemIcon(item)} {ITEMS[item].name}
            </label>
          ))}
        </div>
      </>
    )
  }
  return null
}

/** Recipe workplaces: the recipe picker, what it holds and what waits, and how far along it is. */
function RecipeDetails({ id }: { id: string }) {
  const session = useSession()
  const b = useEntity<BuildingEntity>(id)
  const avail = useSimSelector((s) => (Object.keys(RECIPES) as RecipeId[]).filter((r) => recipeAvailable(s, r)), jsonEqual)
  if (!b) return null
  const ids = BUILDINGS[b.type].recipes ?? []
  const recipe = recipeOf(b)
  const held = b.storage.filter(Boolean) as { item: ItemKind; qty: number }[]
  const waiting = b.out.filter(Boolean) as { item: ItemKind; qty: number }[]
  const frac = recipe && b.recipe ? Math.min(1, b.progress / RECIPES[b.recipe].ticks) : 0
  const list = (o: Partial<Record<ItemKind, number>>) => (Object.entries(o) as [ItemKind, number][]).map(([item, n]) => `${n} ${itemIcon(item)}`).join(' ')
  return (
    <>
      <div className="actions">
        {ids.map((r) => {
          const def = RECIPES[r]
          const ok = avail.includes(r)
          return (
            <button key={r} type="button" data-size="sm" data-role={b.recipe === r ? 'info' : undefined} disabled={!ok} title={ok ? undefined : `Unlocks at ${buildingUnlockLabel(def.gate as BuildingType)}`} onClick={() => session.send({ type: 'setRecipe', buildingId: id, recipe: r })}>
              {def.name}{ok ? '' : ` · unlocks at ${buildingUnlockLabel(def.gate as BuildingType)}`}
            </button>
          )
        })}
      </div>
      {recipe && <div className="muted">{Object.keys(recipe.inputs).length ? `${list(recipe.inputs)} → ` : ''}{list(recipe.outputs)}</div>}
      <div className="items">
        {held.map((sl, i) => <span key={`h${i}`} title="Held">{itemIcon(sl.item)} {sl.qty} in</span>)}
        {waiting.map((sl, i) => <span key={`w${i}`} title="Waiting for a courier">{itemIcon(sl.item)} {sl.qty} ready</span>)}
        {!held.length && !waiting.length && <span className="muted">Nothing held</span>}
      </div>
      <div className="meter" role="progressbar" aria-label="Progress" aria-valuenow={Math.round(frac * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ '--fill': `${Math.round(frac * 100)}%` } as CSSProperties} /></div>
    </>
  )
}

/** Manage panel: staff, vacancies, staff limit, today and yesterday (workplaces spec). */
function WorkplacePanel({ id, kind }: { id: string; kind: string }) {
  const session = useSession()
  const info = useSimSelector((s) => workplaceInfo(s, id), jsonEqual)
  const jobless = useSimSelector((s) => joblessResidents(s), jsonEqual)
  if (!info) return null
  const full = info.staff.length >= info.limit
  return (
    <div className="manage">
      <Title>{info.name}</Title>
      <WorkplaceDetails id={id} kind={kind} />
      <div className="muted">{info.roleName}s · {info.staff.length} of {info.limit} (up to {info.slots})</div>
      {info.staff.map((r) => (
        <div key={r.id} className="list-row">
          <StaffBadge name={r.name} character={r.character} small />
          <span className="grow">{r.name} <span className="muted">· {r.status}</span></span>
          <button type="button" data-size="sm" title={r.pinned ? 'Pinned: stays here every morning' : 'Pin: keep them here'} onClick={() => session.send({ type: 'setPinned', residentId: r.id, pinned: !r.pinned })}>
            {r.pinned ? '📌' : 'Pin'}
          </button>
          <button type="button" data-size="sm" data-role="danger" onClick={() => session.send({ type: 'removeWorker', residentId: r.id })}>Remove</button>
        </div>
      ))}
      {info.openVacancies > 0 && <div className="muted">{info.openVacancies} open vacanc{info.openVacancies === 1 ? 'y' : 'ies'}</div>}
      {!full && jobless.length > 0 && (
        <div className="list-row">
          <span className="grow">Assign:</span>
          {jobless.map((r) => (
            <button key={r.id} type="button" data-size="sm" data-role="go" onClick={() => session.send({ type: 'assignWorker', residentId: r.id, workplaceId: id })}>{r.name}</button>
          ))}
        </div>
      )}
      <div className="list-row">
        <span className="grow">Staff limit</span>
        <button type="button" data-size="sm" disabled={info.limit <= 0} onClick={() => session.send({ type: 'setStaffLimit', workplaceId: id, limit: info.limit - 1 })}>−</button>
        <strong>{info.limit}</strong>
        <button type="button" data-size="sm" disabled={info.limit >= info.slots} onClick={() => session.send({ type: 'setStaffLimit', workplaceId: id, limit: info.limit + 1 })}>+</button>
      </div>
      <div className="list-row">
        <span className="grow">Today: {info.today} {info.figure}</span>
        <span className="muted">Yesterday: {info.yesterday}</span>
      </div>
      {info.problem && <div className="problem">{info.problem}</div>}
    </div>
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
            <button key={item} type="button" data-size="sm" disabled={planks < r.planks} onClick={() => session.send({ type: 'craft', benchId: id, item })}>
              {itemIcon(item)} {ITEMS[item].name} · {r.planks} {itemIcon('plank')}
            </button>
          ))}
        </div>
      )}
      <div className="note">You have {planks} planks</div>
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
          <div key={r.id} className="list-row">
            <span className="grow">
              {itemIcon(r.item)} {r.qty} × {ITEMS[r.item].name.toLowerCase()}
            </span>
            <span className="chip" data-role="reward">🪙 {r.reward}</span>
            <button type="button" data-size="sm" data-role="go" disabled={have < r.qty} onClick={() => session.send({ type: 'fulfilRequest', boardId: id, requestId: r.id })}>
              Give
            </button>
          </div>
        )
      })}
    </>
  )
}

function ResidentPanel({ id }: { id: string }) {
  const session = useSession()
  const r = useEntity<ResidentEntity>(id)
  const work = useSimSelector((s) => {
    const w = r?.workplaceId ? s.entities[r.workplaceId] : undefined
    if (!w || w.kind !== 'building') return null
    const role = roleOf(w)
    return { name: BUILDINGS[w.type].name, role: role ? ROLE_NAMES[role] : '' }
  }, jsonEqual)
  if (!r) return null
  return (
    <>
      <Title>{r.name}</Title>
      <div className="who">
        <StaffBadge name={r.name} character={r.character} small />
        <span className="muted">{QUIRK_TEXT[r.quirk]}</span>
      </div>
      <div>
        {work ? `${work.role} at the ${work.name.toLowerCase()}` : 'Looking for work'}{r.pinned ? ' · 📌' : ''} · {residentStatus(r)}
      </div>
      {r.workplaceId && (
        <div className="actions">
          <button type="button" data-size="sm" onClick={() => session.send({ type: 'setPinned', residentId: id, pinned: !r.pinned })}>{r.pinned ? 'Unpin' : 'Pin here'}</button>
          <button type="button" data-size="sm" data-role="danger" onClick={() => session.send({ type: 'removeWorker', residentId: id })}>Stop working</button>
        </div>
      )}
    </>
  )
}
