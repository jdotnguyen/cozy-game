import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { VISITOR_CHARACTERS } from '../assets/manifest'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import type { EntityId, VisitorMood } from '../sim'
import { AnimatedCharacter } from './Character'
import { Model } from './models'

/** How long a leaving visitor's mood bubble stays up. Render-only: the sim has already deleted them. */
const BUBBLE_MS = 3000

const MOOD_EMOJI: Record<VisitorMood, string | null> = { happy: '😊', ok: '🙂', sad: '😞', sightseer: null }

const visitorModel = (look: number) => VISITOR_CHARACTERS[((look % VISITOR_CHARACTERS.length) + VISITOR_CHARACTERS.length) % VISITOR_CHARACTERS.length] as (typeof VISITOR_CHARACTERS)[number]

/** A small bag in the visitor's hand once they have bought something. */
function VisitorBag({ id }: { id: string }) {
  const session = useSession()
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const v = session.state().entities[id]
    if (ref.current) ref.current.visible = v?.kind === 'visitor' && v.bought.length > 0
  })
  return (
    <group ref={ref} visible={false} position={[0.3, 0.42, 0.05]}>
      <Model id="food/bag" scale={1.1} />
    </group>
  )
}

function Visitor({ id, look }: { id: string; look: number }) {
  return (
    <AnimatedCharacter
      model={visitorModel(look)}
      read={(s) => {
        const v = s.entities[id]
        if (!v || v.kind !== 'visitor') return null
        return { x: v.x, z: v.z, facing: v.facing, moving: v.moving, acting: v.acting > 0, carried: null }
      }}
    >
      <VisitorBag id={id} />
    </AnimatedCharacter>
  )
}

interface Bubble {
  key: number
  x: number
  z: number
  emoji: string
}

export function Visitors() {
  const session = useSession()
  const list = useSimSelector(
    (s) => Object.values(s.entities).flatMap((e) => (e.kind === 'visitor' ? [{ id: e.id, look: e.look }] : [])),
    jsonEqual,
  )
  const last = useRef(new Map<EntityId, { x: number; z: number }>())
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  const nextKey = useRef(0)

  // The entity is gone by the time visitorLeft arrives, so keep where each visitor was last seen.
  useFrame(() => {
    const seen = new Set<EntityId>()
    for (const e of Object.values(session.state().entities)) {
      if (e.kind !== 'visitor') continue
      seen.add(e.id)
      last.current.set(e.id, { x: e.x, z: e.z })
    }
    // Keep entries for visitors that just left until their event is handled below.
    if (last.current.size > seen.size + 16) for (const k of last.current.keys()) if (!seen.has(k)) last.current.delete(k)
  })

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const off = session.onEvents((events) => {
      for (const e of events) {
        if (e.type !== 'visitorLeft') continue
        const emoji = MOOD_EMOJI[e.mood]
        const at = last.current.get(e.id)
        last.current.delete(e.id)
        if (!emoji || !at) continue
        const key = nextKey.current++
        setBubbles((b) => [...b, { key, x: at.x, z: at.z, emoji }])
        const t = setTimeout(() => {
          timers.delete(t)
          setBubbles((b) => b.filter((x) => x.key !== key))
        }, BUBBLE_MS)
        timers.add(t)
      }
    })
    return () => {
      off()
      for (const t of timers) clearTimeout(t)
    }
  }, [session])

  return (
    <>
      {list.map((v) => (
        <Visitor key={v.id} id={v.id} look={v.look} />
      ))}
      {bubbles.map((b) => (
        <group key={b.key} position={[b.x, 0, b.z]}>
          <Html position={[0, 1.75, 0]} zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
            <div className="bubble">{b.emoji}</div>
          </Html>
        </group>
      ))}
    </>
  )
}
