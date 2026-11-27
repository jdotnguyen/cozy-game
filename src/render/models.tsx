import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { COMPOSITES, modelDef, modelScale, modelUrl, type CompositeId, type ModelRef, type Vec3 } from '../assets/manifest'
import { NightGlow, NightLight } from './Lighting'
import { prepareSource } from './prepareModel'

/** A fresh, scaled instance of a manifest model. Skinned models get an independent skeleton. */
export function useModelInstance(id: ModelRef, pieceScale: number | Vec3 = 1): THREE.Object3D {
  const def = modelDef(id)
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
export function useModelGltf(id: ModelRef) {
  return useGLTF(modelUrl(id))
}

interface ModelProps {
  id: ModelRef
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
        const piece = p as { model: ModelRef; pos?: Vec3; yaw?: number; scale?: number | Vec3 }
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

export function preloadModels(ids: readonly ModelRef[]): void {
  for (const id of ids) useGLTF.preload(modelUrl(id))
}
