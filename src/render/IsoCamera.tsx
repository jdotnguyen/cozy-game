import { OrthographicCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

/** Classic isometric angles: yaw 45°, pitch = atan(1/√2) ≈ 35.26° (design.md, Decision 7). */
export const ISO_YAW = Math.PI / 4
export const ISO_PITCH = Math.atan(1 / Math.SQRT2)
const DISTANCE = 60

/** Offset from the look-at target to the camera. The camera looks toward world (-1, ?, -1). */
export const ISO_OFFSET = new THREE.Vector3(
  Math.sin(ISO_YAW) * Math.cos(ISO_PITCH) * DISTANCE,
  Math.sin(ISO_PITCH) * DISTANCE,
  Math.cos(ISO_YAW) * Math.cos(ISO_PITCH) * DISTANCE,
)

interface IsoCameraProps {
  /** World-space point the camera centres on, updated every frame. */
  target: React.RefObject<THREE.Vector3>
  /** World units visible vertically. Smaller = more zoomed in. */
  viewHeight: React.RefObject<number>
}

/** Orthographic isometric camera that keeps `target` centred. */
export function IsoCamera({ target, viewHeight }: IsoCameraProps) {
  const cam = useRef<THREE.OrthographicCamera>(null)
  const size = useThree((s) => s.size)
  useFrame(() => {
    const c = cam.current
    if (!c) return
    const t = target.current
    c.position.copy(t).add(ISO_OFFSET)
    c.lookAt(t)
    const vh = viewHeight.current
    const aspect = size.width / Math.max(1, size.height)
    c.left = (-vh * aspect) / 2
    c.right = (vh * aspect) / 2
    c.top = vh / 2
    c.bottom = -vh / 2
    c.near = 0.1
    c.far = DISTANCE * 3
    c.updateProjectionMatrix()
  })
  return <OrthographicCamera ref={cam} makeDefault position={ISO_OFFSET.toArray()} zoom={1} />
}
