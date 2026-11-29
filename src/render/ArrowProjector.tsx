import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useRoster, useSession } from '../game/hooks'
import type { PlayerColour } from '../game/session'
import { trackedRect } from '../game/trackView'
import { edgeArrow, HUD_INSETS } from '../ui/edgeArrow'
import { setArrows, type ArrowView } from '../ui/edgeArrowStore'

export interface ArrowTarget {
  id: string
  x: number
  z: number
  colour?: PlayerColour
  label?: string
}

/** Projects world targets each frame and publishes an edge arrow under `source` for each one that is off screen. */
export function ArrowProjector({ source, targets }: { source: string; targets: () => ArrowTarget[] }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const v = useRef(new THREE.Vector3())
  useFrame(() => {
    const out: ArrowView[] = []
    for (const t of targets()) {
      v.current.set(t.x, 0.5, t.z).project(camera)
      const a = edgeArrow(((v.current.x + 1) / 2) * size.width, ((1 - v.current.y) / 2) * size.height, size.width, size.height, HUD_INSETS)
      if (a) out.push({ id: t.id, ...a, ...(t.colour ? { colour: t.colour } : {}), ...(t.label ? { label: t.label } : {}) })
    }
    setArrows(source, out)
  })
  useEffect(() => () => setArrows(source, []), [source])
  return null
}

/** The tracked goal's entity target as an edge arrow; re-resolved a few times a second (the nearest tree changes as you move). */
export function TrackedArrow() {
  const session = useSession()
  const cache = useRef<{ at: number; list: ArrowTarget[] }>({ at: -1, list: [] })
  const targets = () => {
    const now = performance.now()
    if (now - cache.current.at > 250) {
      const r = trackedRect(session.state(), session.ui.tracked, session.playerId)
      cache.current = { at: now, list: r ? [{ id: r.id, x: r.x + r.w / 2, z: r.z + r.d / 2 }] : [] }
    }
    return cache.current.list
  }
  return <ArrowProjector source="tracked" targets={targets} />
}

/** An arrow toward each other present player, in their colour with their initial; only while more than one player is in town. */
export function PlayerArrows() {
  const session = useSession()
  const roster = useRoster()
  const targets = (): ArrowTarget[] => {
    if (roster.length < 2) return []
    const s = session.state()
    const out: ArrowTarget[] = []
    for (const r of roster) {
      const p = s.players[r.id]
      if (r.id === session.playerId || !p || p.away) continue
      out.push({ id: `player:${r.id}`, x: p.x, z: p.z, colour: r.colour, label: Array.from(r.name)[0]?.toUpperCase() ?? '?' })
    }
    return out
  }
  return <ArrowProjector source="players" targets={targets} />
}
