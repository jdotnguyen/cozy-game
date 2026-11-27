import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { COMPOSITES, MODELS, modelScale, modelUrl, type CompositeId, type ModelDef, type ModelId, type Vec3 } from '../assets/manifest'
import { NATURE_MATERIAL_REMAP } from '../assets/palette'
import { NightGlow, NightLight } from './Lighting'

const recolorCache = new Map<string, THREE.Material>()

/** Replace a Nature Kit material with a palette-coloured copy (shared across all instances). */
function recolor(mat: THREE.Material): THREE.Material {
  const target = NATURE_MATERIAL_REMAP[mat.name]
  if (!target || !(mat instanceof THREE.MeshStandardMaterial)) return mat
  const key = `${mat.name}`
  let out = recolorCache.get(key)
  if (!out) {
    const copy = mat.clone()
    copy.color.set(target)
    copy.roughness = 0.9
    copy.metalness = 0
    out = copy
    recolorCache.set(key, out)
  }
  return out
}

/** Prepare the loaded scene once per URL: shadows on, Nature materials recoloured. */
function prepareSource(scene: THREE.Object3D, def: ModelDef): void {
  if (scene.userData.cozyPrepared) return
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (def.recolor) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(recolor) : recolor(mesh.material)
  })
  scene.userData.cozyPrepared = true
}

/** A fresh, scaled instance of a manifest model. Skinned models get an independent skeleton. */
export function useModelInstance(id: ModelId, pieceScale: number | Vec3 = 1): THREE.Object3D {
  const def: ModelDef = MODELS[id]
  const gltf = useGLTF(modelUrl(id))
  return useMemo(() => {
    prepareSource(gltf.scene, def)
    const inst = def.pack === 'characters' ? cloneSkinned(gltf.scene) : gltf.scene.clone(true)
    const s = modelScale(id, pieceScale)
    inst.scale.set(s[0], s[1], s[2])
    if (def.yaw) inst.rotation.y = def.yaw
    return inst
    // pieceScale arrays are literals in the manifest, so compare by value
  }, [gltf.scene, id, JSON.stringify(pieceScale)])
}

/** The loaded GLTF (for animation clips). */
export function useModelGltf(id: ModelId) {
  return useGLTF(modelUrl(id))
}

interface ModelProps {
  id: ModelId
  position?: Vec3
  yaw?: number
  scale?: number | Vec3
}

export function Model({ id, position = [0, 0, 0], yaw = 0, scale = 1 }: ModelProps) {
  const obj = useModelInstance(id, scale)
  return (
    <group position={position as unknown as THREE.Vector3Tuple} rotation-y={yaw}>
      <primitive object={obj} />
    </group>
  )
}

export function Composite({ id, position = [0, 0, 0], yaw = 0, lightOn = true }: { id: CompositeId; position?: Vec3; yaw?: number; lightOn?: boolean }) {
  const def = COMPOSITES[id]
  const light = 'light' in def ? def.light : undefined
  return (
    <group position={position as unknown as THREE.Vector3Tuple} rotation-y={yaw}>
      {def.pieces.map((p, i) => {
        const piece = p as { model: ModelId; pos?: Vec3; yaw?: number; scale?: number | Vec3 }
        return <Model key={i} id={piece.model} position={piece.pos} yaw={piece.yaw} scale={piece.scale} />
      })}
      {light && lightOn && (
        <>
          <NightLight position={light.pos as unknown as THREE.Vector3Tuple} color={light.color} intensity={light.intensity} distance={light.distance} />
          <NightGlow position={light.pos as unknown as THREE.Vector3Tuple} />
        </>
      )}
    </group>
  )
}

export function preloadModels(ids: readonly ModelId[]): void {
  for (const id of ids) useGLTF.preload(modelUrl(id))
}
