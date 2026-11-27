import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { findInteractTarget } from '../sim/features/interact'
import { entityCenter } from '../sim/world'

/** Pulsing ring under the nearest interactable: what E will act on (player-character spec). */
export function InteractHighlight() {
  const session = useSession()
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const s = session.state()
    const p = s.players[session.playerId]
    const target = p && session.ui.mode.kind === 'play' ? findInteractTarget(s, p) : null
    m.visible = !!target
    if (!target) return
    const [cx, cz] = entityCenter(target)
    const size = target.kind === 'building' || target.kind === 'blueprint' ? Math.max(target.w, target.d) * 0.62 : target.kind === 'pile' ? 0.45 : 0.6
    m.position.set(cx, 0.06, cz)
    const pulse = 1 + Math.sin(clock.elapsedTime * 6) * 0.06
    m.scale.setScalar(size * pulse)
    m.userData.targetId = target.id
  })
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} renderOrder={5} name="interact-highlight">
      <ringGeometry args={[0.82, 1, 40]} />
      <meshBasicMaterial color="#fff6d8" transparent opacity={0.9} depthWrite={false} />
    </mesh>
  )
}
