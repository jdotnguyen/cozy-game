import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { ModelId } from '../assets/manifest'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import type { ResidentEntity } from '../sim'
import { blockedReason, ROLE_NAMES } from '../sim/features/workers'
import { roleOf } from '../sim/features/workplaces'
import { AnimatedCharacter } from './Character'

/** Floating bubble above a resident: blocked indicator, quirk flourish, or their name and role nearby. */
function ResidentBubble({ id }: { id: string }) {
  const session = useSession()
  const [view, setView] = useState<{ kind: 'blocked' | 'hum' | 'name' | null; text: string }>({ kind: null, text: '' })
  const tick = useRef(0)
  useFrame(() => {
    if (++tick.current % 6) return
    const s = session.state()
    const r = s.entities[id] as ResidentEntity | undefined
    if (!r) return
    const p = s.players[session.playerId]
    const near = !!p && Math.hypot(p.x - r.x, p.z - r.z) < 4
    const w = r.workplaceId ? s.entities[r.workplaceId] : undefined
    const role = w?.kind === 'building' ? roleOf(w) : null
    let next: typeof view = { kind: null, text: '' }
    if (r.atHome) next = { kind: null, text: '' }
    else if (blockedReason(r)) next = { kind: 'blocked', text: blockedReason(r) as string }
    else if (r.quirk === 'hummer' && role && r.task.t !== 'idle') next = { kind: 'hum', text: '♪' }
    else if (near) next = { kind: 'name', text: role ? `${r.name} · ${ROLE_NAMES[role]}` : r.name }
    if (next.kind !== view.kind || next.text !== view.text) setView(next)
  })
  if (!view.kind) return null
  return (
    <Html position={[0, 1.75, 0]} zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
      {view.kind === 'blocked' && (
        <div className="bubble" title={view.text}>
          … <span style={{ fontWeight: 600, fontSize: 11 }}>{view.text}</span>
        </div>
      )}
      {view.kind === 'hum' && <div className="bubble">♪</div>}
      {view.kind === 'name' && <div className="world-label small">{view.text}</div>}
    </Html>
  )
}

function Resident({ id, model, onHead }: { id: string; model: ModelId; onHead: boolean }) {
  const session = useSession()
  return (
    <AnimatedCharacter
      model={model}
      onHead={onHead}
      read={(s) => {
        const r = s.entities[id]
        if (!r || r.kind !== 'resident' || r.atHome) return null // indoors at night
        const p = s.players[session.playerId]
        const near = !!p && Math.hypot(p.x - r.x, p.z - r.z) < 3
        return {
          x: r.x, z: r.z, facing: r.facing, moving: r.moving, acting: r.acting > 0,
          carried: r.carrying?.item ?? null,
          sitting: r.task.t === 'nap',
          wave: r.quirk === 'waver' && near && r.task.t === 'idle',
        }
      }}
    >
      <ResidentBubble id={id} />
    </AnimatedCharacter>
  )
}

export function Residents() {
  const list = useSimSelector(
    (s) => Object.values(s.entities).flatMap((e) => (e.kind === 'resident' ? [{ id: e.id, model: e.character, onHead: e.quirk === 'headCarrier' }] : [])),
    jsonEqual,
  )
  return (
    <>
      {list.map((r) => (
        <Resident key={r.id} id={r.id} model={r.model as ModelId} onHead={r.onHead} />
      ))}
    </>
  )
}

