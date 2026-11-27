// Changes applied once to each loaded model file, shared by the single and instanced renderers.
import * as THREE from 'three'
import type { ModelDef, PackId } from '../assets/manifest'
import { PACK_REMAPS } from '../assets/palette'

const recolorCache = new Map<string, THREE.Material>()

/**
 * Replace a material with a palette-coloured, non-metallic copy if its pack remaps it. Copies are
 * shared by pack and material name: packs reuse names like "wood".
 */
export function recolor(pack: PackId, mat: THREE.Material): THREE.Material {
  const target = PACK_REMAPS[pack]?.[mat.name]
  if (!target || !(mat instanceof THREE.MeshStandardMaterial)) return mat
  const key = `${pack}/${mat.name}`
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

/** Shift a model's contents so its horizontal bounding-box centre is on its origin. */
export function centerOnOrigin(scene: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(scene)
  if (box.isEmpty()) return
  const c = box.getCenter(new THREE.Vector3())
  for (const child of scene.children) {
    child.position.x -= c.x
    child.position.z -= c.z
  }
  scene.updateMatrixWorld(true)
}

/**
 * Prepare a loaded scene: shadows on, then the model's recolour and centring. Safe to call
 * repeatedly; only the first call for a loaded file changes it.
 */
export function prepareSource(scene: THREE.Object3D, def: ModelDef): void {
  if (scene.userData.cozyPrepared) return
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (def.recolor) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => recolor(def.pack, m)) : recolor(def.pack, mesh.material)
    }
  })
  if (def.center) centerOnOrigin(scene)
  scene.userData.cozyPrepared = true
}
