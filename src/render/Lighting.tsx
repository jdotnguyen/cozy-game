import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

// From the camera's left so shadows fall to the right of objects instead of hiding behind them.
const SUN_OFFSET = new THREE.Vector3(-8, 24, 16)

/**
 * Sun + sky light. The sun's shadow box follows the camera target and is resized with zoom so
 * shadows stay crisp without covering the whole map (design.md, Decision 6).
 */
export function Lighting({ target, viewHeight }: { target: React.RefObject<THREE.Vector3>; viewHeight: React.RefObject<number> }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const sunTarget = useRef(new THREE.Object3D())
  useFrame(({ size }) => {
    const l = sun.current
    if (!l) return
    const t = target.current
    l.position.copy(t).add(SUN_OFFSET)
    sunTarget.current.position.copy(t)
    sunTarget.current.updateMatrixWorld()
    l.target = sunTarget.current
    const half = (viewHeight.current * Math.max(1, size.width / size.height)) * 0.75 + 4
    const cam = l.shadow.camera
    if (cam.right !== half) {
      cam.left = -half
      cam.right = half
      cam.top = half
      cam.bottom = -half
      cam.updateProjectionMatrix()
    }
  })
  return (
    <>
      <hemisphereLight args={['#fff6e5', '#7ca86b', 1.25]} name="sky" />
      <directionalLight
        ref={sun}
        name="sun"
        intensity={2.3}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
        shadow-camera-near={1}
        shadow-camera-far={80}
      />
      <primitive object={sunTarget.current} />
    </>
  )
}
