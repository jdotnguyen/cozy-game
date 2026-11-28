import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ModelId } from '../assets/manifest'
import { Html } from '@react-three/drei'
import { jsonEqual, useRoster, useSession, useSimSelector } from '../game/hooks'
import type { GameState, ItemKind } from '../sim'
import { CarriedItem } from './CarriedItem'
import { useModelGltf, useModelInstance } from './models'

export interface Pose {
  x: number
  z: number
  facing: number
  moving: boolean
  acting: boolean
  carried: ItemKind | null
  sitting?: boolean
  wave?: boolean
}

const ARM = /arm-(left|right)/

/** Split a clip into arm tracks and everything else, so carrying can override just the arms. */
function splitClip(clip: THREE.AnimationClip, keepArms: boolean, name: string): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => ARM.test(t.name) === keepArms)
  return new THREE.AnimationClip(name, clip.duration, tracks)
}

/**
 * A Mini Characters model driven by a pose read from sim state every frame, interpolated between
 * the previous and current tick (design.md, Decision 3).
 */
export function AnimatedCharacter({ model, read, local = false, onHead = false, children }: { model: ModelId; read: (s: GameState) => Pose | null; local?: boolean; onHead?: boolean; children?: React.ReactNode }) {
  const session = useSession()
  const obj = useModelInstance(model)
  const gltf = useModelGltf(model)
  const root = useRef<THREE.Group>(null)
  const mixer = useMemo(() => new THREE.AnimationMixer(obj), [obj])
  const actions = useMemo(() => {
    const clip = (n: string) => gltf.animations.find((a) => a.name === n)
    const mk = (c: THREE.AnimationClip | undefined) => (c ? mixer.clipAction(c) : null)
    const walk = clip('walk')
    const idle = clip('idle')
    const hold = clip('holding-both')
    return {
      idle: mk(idle),
      walk: mk(walk),
      sprint: mk(clip('sprint')),
      interact: mk(clip('interact-right')),
      sit: mk(clip('sit')),
      wave: mk(clip('emote-yes')),
      // carrying: legs from walk/idle, arms from holding-both
      walkLegs: walk ? mixer.clipAction(splitClip(walk, false, 'walk-legs')) : null,
      idleLegs: idle ? mixer.clipAction(splitClip(idle, false, 'idle-legs')) : null,
      holdArms: hold ? mixer.clipAction(splitClip(hold, true, 'hold-arms')) : null,
    }
  }, [gltf.animations, mixer])
  const current = useRef<THREE.AnimationAction[]>([])
  const snap = useRef<{ tick: number; prev: [number, number]; curr: [number, number] } | null>(null)

  const play = (next: (THREE.AnimationAction | null)[]) => {
    const list = next.filter(Boolean) as THREE.AnimationAction[]
    if (list.length === current.current.length && list.every((a, i) => a === current.current[i])) return
    for (const a of current.current) if (!list.includes(a)) a.fadeOut(0.15)
    for (const a of list) if (!current.current.includes(a)) a.reset().fadeIn(0.15).play()
    current.current = list
  }

  useEffect(() => () => void mixer.stopAllAction(), [mixer])

  useFrame((_, dt) => {
    const s = session.state()
    const pose = read(s)
    const g = root.current
    if (!g) return
    g.visible = !!pose // e.g. residents indoors at night
    if (!pose) {
      snap.current = null
      return
    }
    // Interpolate between ticks.
    if (!snap.current) snap.current = { tick: s.tick, prev: [pose.x, pose.z], curr: [pose.x, pose.z] }
    const sn = snap.current
    if (sn.tick !== s.tick) {
      sn.prev = sn.curr
      sn.curr = [pose.x, pose.z]
      sn.tick = s.tick
      // teleports (e.g. moved by a load) snap instead of sliding
      if (Math.hypot(sn.curr[0] - sn.prev[0], sn.curr[1] - sn.prev[1]) > 2) sn.prev = sn.curr
    }
    const a = session.alpha
    g.position.set(sn.prev[0] + (sn.curr[0] - sn.prev[0]) * a, 0, sn.prev[1] + (sn.curr[1] - sn.prev[1]) * a)
    if (local) session.view.avatar = { x: g.position.x, z: g.position.z }
    // Smooth turning
    const cur = g.rotation.y
    let d = pose.facing - cur
    d = Math.atan2(Math.sin(d), Math.cos(d))
    g.rotation.y = cur + d * Math.min(1, dt * 14)

    if (pose.acting) play([actions.interact])
    else if (pose.sitting) play([actions.sit])
    else if (pose.wave && !pose.moving) play([actions.wave])
    else if (pose.carried && !onHead) play([pose.moving ? actions.walkLegs : actions.idleLegs, actions.holdArms])
    else play([pose.moving ? actions.walk : actions.idle])
    mixer.update(dt)
  })

  return (
    <group ref={root} userData={{ character: true }}>
      <primitive object={obj} />
      <group position={onHead ? [0, 1.32, 0] : [0, 0.62, 0.38]}>
        <CarriedItem read={() => read(session.state())?.carried ?? null} />
      </group>
      {children}
    </group>
  )
}

/** A player's name over their head, in their roster colour. Shown for others only, while more than one is in town. */
function NameTag({ id }: { id: string }) {
  const roster = useRoster()
  const entry = roster.find((r) => r.id === id)
  if (!entry || roster.length < 2) return null
  return (
    <Html position={[0, 1.6, 0]} zIndexRange={[14, 0]} className="world-passive">
      <div className="name-tag" data-colour={entry.colour}>
        {entry.name}
      </div>
    </Html>
  )
}

/** The local and the other present players' avatars; away players are not drawn. */
export function Players() {
  const session = useSession()
  const present = useSimSelector(
    (s) =>
      Object.values(s.players)
        .filter((p) => !p.away)
        .map((p) => ({ id: p.id, character: p.character })),
    jsonEqual,
  )
  return (
    <>
      {present.map(({ id, character }) => (
        <AnimatedCharacter
          key={id}
          model={character as ModelId}
          local={id === session.playerId}
          read={(s) => {
            const pl = s.players[id]
            return pl && !pl.away ? { x: pl.x, z: pl.z, facing: pl.facing, moving: pl.moving, acting: pl.acting > 0, carried: pl.backpack.some(Boolean) ? pl.carried : null } : null
          }}
        >
          {id !== session.playerId && <NameTag id={id} />}
        </AnimatedCharacter>
      ))}
    </>
  )
}
