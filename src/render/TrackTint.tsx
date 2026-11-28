// A soft pulsing tint over the tracked goal's target (objective-tracking spec). Ground quads in one
// small mesh: no raycast, so it never blocks a click, and low opacity so it never hides the scene.
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { trackedRect } from '../game/trackView'

const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => {}

export function TrackTint() {
  const session = useSession()
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const since = useRef(1)
  useFrame((state, dt) => {
    const m = mesh.current
    if (!m) return
    since.current += dt
    if (since.current >= 0.25) {
      since.current = 0
      const r = trackedRect(session.state(), session.ui.tracked, session.playerId)
      m.visible = !!r
      if (r) {
        m.position.set(r.x + r.w / 2, 0.07, r.z + r.d / 2)
        m.scale.set(r.w + 0.3, r.d + 0.3, 1)
      }
    }
    if (m.visible && mat.current) mat.current.opacity = 0.22 + 0.14 * Math.sin(state.clock.elapsedTime * 3)
  })
  return (
    <mesh ref={mesh} visible={false} rotation-x={-Math.PI / 2} raycast={NOOP_RAYCAST} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={mat} color="#ffcf5a" transparent opacity={0.3} depthWrite={false} />
    </mesh>
  )
}
