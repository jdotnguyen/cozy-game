import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { trackedRect } from '../game/trackView'
import { edgeArrow, HUD_INSETS } from '../ui/edgeArrow'
import { setArrows, type ArrowView } from '../ui/edgeArrowStore'

export interface ArrowTarget {
  id: string
  x: number
  z: number
}

/** Projects world targets each frame and publishes an edge arrow for each one that is off screen. */
export function ArrowProjector({ targets }: { targets: () => ArrowTarget[] }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const v = useRef(new THREE.Vector3())
  useFrame(() => {
    const out: ArrowView[] = []
    for (const t of targets()) {
      v.current.set(t.x, 0.5, t.z).project(camera)
      const a = edgeArrow(((v.current.x + 1) / 2) * size.width, ((1 - v.current.y) / 2) * size.height, size.width, size.height, HUD_INSETS)
      if (a) out.push({ id: t.id, ...a })
    }
    setArrows(out)
  })
  useEffect(() => () => setArrows([]), [])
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
  return <ArrowProjector targets={targets} />
}
