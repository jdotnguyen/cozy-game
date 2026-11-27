import { useFrame } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import * as THREE from 'three'

export const GHOST = {
  valid: new THREE.MeshStandardMaterial({ color: '#8fe3a0', transparent: true, opacity: 0.55, depthWrite: false }),
  invalid: new THREE.MeshStandardMaterial({ color: '#ff8a7a', transparent: true, opacity: 0.55, depthWrite: false }),
  blueprint: new THREE.MeshStandardMaterial({ color: '#9fd3ff', transparent: true, opacity: 0.42, depthWrite: false }),
}

/** Renders children with every mesh using one see-through material (build previews, blueprints). */
export function GhostGroup({ material, children }: { material: THREE.Material; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    ref.current?.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.material !== material) {
        m.material = material
        m.castShadow = false
      }
    })
  })
  return <group ref={ref}>{children}</group>
}
