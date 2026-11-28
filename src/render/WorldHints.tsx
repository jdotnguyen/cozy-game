// In-world feedback for the local player: floating "+3 🪵" pop-ups when the backpack or coins change,
// and a hint card above whatever E will act on (what it is for, which key does what).
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type * as THREE from 'three'
import { useSession } from '../game/hooks'
import { currentHint, holdingChanges, type Hint } from '../game/hints'
import type { WorkplaceInfo } from '../game/workplaceInfo'
import { StaffBadge } from '../ui/StaffBadge'
import type { GameState, ItemKind } from '../sim'
import { entityCenter } from '../sim/world'
import { itemIcon } from '../ui/icons'

// ---------------------------------------------------------------------------------------------
// Item pop-ups

interface Popup {
  id: number
  key: string
  qty: number
  icon: string
  born: number
}

const POPUP_LIFE = 1.6
const MERGE_WINDOW = 0.5

function holdings(s: GameState, playerId: string): Map<string, number> {
  const m = new Map<string, number>()
  const p = s.players[playerId]
  for (const sl of p?.backpack ?? []) if (sl) m.set(sl.item, (m.get(sl.item) ?? 0) + sl.qty)
  m.set('coins', s.coins)
  return m
}

export function ItemPopups() {
  const session = useSession()
  const group = useRef<THREE.Group>(null)
  const prev = useRef<Map<string, number> | null>(null)
  const lastTick = useRef(-1)
  const nextId = useRef(1)
  const [popups, setPopups] = useState<Popup[]>([])

  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    const a = session.view.avatar
    if (group.current && a) group.current.position.set(a.x, 0, a.z)
    const s = session.state()
    let list = popups
    if (s.tick !== lastTick.current) {
      lastTick.current = s.tick
      const cur = holdings(s, session.playerId)
      if (prev.current) {
        for (const [key, d] of holdingChanges(prev.current, cur)) {
          const recent = list.find((p) => p.key === key && Math.sign(p.qty) === Math.sign(d) && now - p.born < MERGE_WINDOW)
          if (recent) list = list.map((p) => (p === recent ? { ...p, qty: p.qty + d, born: now } : p))
          else list = [...list, { id: nextId.current++, key, qty: d, icon: key === 'coins' ? '🪙' : itemIcon(key as ItemKind), born: now }]
        }
      }
      prev.current = cur
    }
    const alive = list.filter((p) => now - p.born < POPUP_LIFE).slice(-5)
    if (alive.length !== popups.length || list !== popups) setPopups(alive)
  })

  return (
    <group ref={group}>
      {popups.length > 0 && (
        <Html position={[0, 1.5, 0]} zIndexRange={[18, 0]} style={{ pointerEvents: 'none' }}>
          <div className="popups">
            {popups.map((p) => (
              <div key={`${p.id}:${p.qty}`} className={`popup ${p.qty > 0 ? 'gain' : 'loss'}`}>
                {p.qty > 0 ? '+' : '−'}
                {Math.abs(p.qty)} {p.icon}
              </div>
            ))}
          </div>
        </Html>
      )}
    </group>
  )
}

// ---------------------------------------------------------------------------------------------
// Interaction hint card

/** Staff, vacancies and today's figure for a workplace (workplaces spec, Business card). */
function BusinessCard({ info }: { info: WorkplaceInfo }) {
  return (
    <div className="business">
      <div className="staff-row">
        {info.staff.map((r) => <StaffBadge key={r.id} name={r.name} character={r.character} />)}
        {Array.from({ length: info.openVacancies }, (_, i) => <span key={`v${i}`} className="vacancy" title="Open vacancy">?</span>)}
      </div>
      <div className="figure">Today: {info.today} {info.figure}</div>
      {info.problem && <div className="problem">{info.problem}</div>}
    </div>
  )
}

export function InteractHint() {
  const session = useSession()
  const group = useRef<THREE.Group>(null)
  const frame = useRef(0)
  const [view, setView] = useState<{ key: string; hint: Hint } | null>(null)

  useFrame(() => {
    if (++frame.current % 4) return
    const s = session.state()
    const ui = session.ui
    const found = ui.mode.kind === 'play' && !ui.panel && !ui.paused ? currentHint(s, session.playerId) : null
    if (found && group.current) {
      const target = found.targetId ? s.entities[found.targetId] : null
      if (target) {
        const [x, z] = entityCenter(target)
        const tall = target.kind === 'building' || target.kind === 'blueprint'
        group.current.position.set(x, tall ? 2.6 : target.kind === 'tree' ? 2.4 : 1.4, z)
      } else if (session.view.avatar) {
        group.current.position.set(session.view.avatar.x, 2.2, session.view.avatar.z)
      }
    }
    const key = found ? `${found.targetId}|${JSON.stringify(found.hint)}` : ''
    if (key !== (view?.key ?? '')) setView(found ? { key, hint: found.hint } : null)
  })

  const h = view?.hint
  return (
    <group ref={group}>
      {h && (
        <Html zIndexRange={[16, 0]} style={{ pointerEvents: 'none' }}>
          <div className="interact-hint">
            <div className="title">{h.title}</div>
            {h.blurb && <div className="blurb">{h.blurb}</div>}
            {h.actions.map((a) => (
              <div key={a.key + a.text} className="action">
                <kbd>{a.key}</kbd> {a.text}
              </div>
            ))}
            {h.status && <div className="status">{h.status}</div>}
            {h.workplace && <BusinessCard info={h.workplace} />}
          </div>
        </Html>
      )}
    </group>
  )
}
