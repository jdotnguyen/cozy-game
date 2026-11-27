import { useGLTF } from '@react-three/drei'
import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { MODELS, modelScale, modelUrl, type ModelDef, type ModelId } from '../assets/manifest'
import { NATURE_MATERIAL_REMAP } from '../assets/palette'

export interface InstanceXform {
  x: number
  z: number
  y?: number
  yaw?: number
  /** Uniform scale multiplier on top of the manifest scale. */
  s?: number
}

const natureMatCache = new Map<string, THREE.Material>()
function natureMat(mat: THREE.Material): THREE.Material {
  const c = NATURE_MATERIAL_REMAP[mat.name]
  if (!c || !(mat instanceof THREE.MeshStandardMaterial)) return mat
  let m = natureMatCache.get(mat.name)
  if (!m) {
    const copy = mat.clone()
    copy.color.set(c)
    copy.roughness = 0.9
    m = copy
    natureMatCache.set(mat.name, m)
  }
  return m
}

interface Part {
  geometry: THREE.BufferGeometry
  material: THREE.Material | THREE.Material[]
  /** Mesh transform relative to the model root. */
  local: THREE.Matrix4
}

function extractParts(scene: THREE.Object3D, def: ModelDef): Part[] {
  scene.updateMatrixWorld(true)
  const rootInv = new THREE.Matrix4().copy(scene.matrixWorld).invert()
  const parts: Part[] = []
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const material = def.recolor
      ? Array.isArray(mesh.material) ? mesh.material.map(natureMat) : natureMat(mesh.material)
      : mesh.material
    parts.push({ geometry: mesh.geometry, material, local: new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld) })
  })
  return parts
}

/**
 * Draws many copies of one manifest model with one InstancedMesh per sub-mesh
 * (design.md, Decision 6). Rebuilds instance matrices when `items` changes.
 */
export function InstancedModel({ id, items, castShadow = true, receiveShadow = true }: { id: ModelId; items: readonly InstanceXform[]; castShadow?: boolean; receiveShadow?: boolean }) {
  const def: ModelDef = MODELS[id]
  const gltf = useGLTF(modelUrl(id))
  const parts = useMemo(() => extractParts(gltf.scene, def), [gltf.scene, def])
  const meshes = useMemo(
    () =>
      parts.map((p) => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, Math.max(1, items.length))
        m.castShadow = castShadow
        m.receiveShadow = receiveShadow
        m.frustumCulled = false
        return m
      }),
    // capacity changes recreate the meshes
    [parts, Math.max(1, items.length), castShadow, receiveShadow],
  )

  useLayoutEffect(() => {
    const base = modelScale(id)
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const pos = new THREE.Vector3()
    const scl = new THREE.Vector3()
    meshes.forEach((mesh, pi) => {
      const part = parts[pi] as Part
      items.forEach((it, i) => {
        const k = it.s ?? 1
        pos.set(it.x, it.y ?? 0, it.z)
        q.setFromAxisAngle(up, it.yaw ?? 0)
        scl.set(base[0] * k, base[1] * k, base[2] * k)
        m4.compose(pos, q, scl).multiply(part.local)
        mesh.setMatrixAt(i, m4)
      })
      mesh.count = items.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [items, meshes, parts, id])

  useLayoutEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes])

  return (
    <group>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  )
}
