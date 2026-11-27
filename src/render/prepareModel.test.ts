import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { modelDef } from '../assets/manifest'
import { PALETTE } from '../assets/palette'
import { centerOnOrigin, prepareSource, recolor } from './prepareModel'

const material = (name: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  Object.assign(new THREE.MeshStandardMaterial({ metalness: 1, ...extra }), { name })

/** A 1x1x1 box whose corner, not centre, sits on the origin, like a Furniture Kit model. */
function offCentreModel(mat: THREE.Material = material('wood')) {
  const scene = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat)
  mesh.position.set(0.5, 0.5, -0.5)
  scene.add(mesh)
  return scene
}

const centre = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())
const firstMesh = (o: THREE.Object3D) => o.children[0] as THREE.Mesh

describe('recolor', () => {
  it('replaces the colour, makes the copy non-metallic and leaves the original alone', () => {
    const original = material('wood', { color: '#000000' })
    const out = recolor('furniture', original) as THREE.MeshStandardMaterial
    expect(out).not.toBe(original)
    expect(out.color.getHexString()).toBe(new THREE.Color(PALETTE.wood).getHexString())
    expect(out.metalness).toBe(0)
    expect(original.color.getHexString()).toBe('000000')
  })

  it('shares one copy per pack and material name, never across packs', () => {
    const a = recolor('furniture', material('woodDark'))
    expect(recolor('furniture', material('woodDark'))).toBe(a)
    expect(recolor('nature', material('woodDark'))).not.toBe(a)
  })

  it('keeps glass see-through', () => {
    const out = recolor('furniture', material('glass', { transparent: true, opacity: 0.5 }))
    expect([out.transparent, out.opacity]).toEqual([true, 0.5])
  })

  it('leaves packs without a remap, and unknown names, untouched', () => {
    const mat = material('wood')
    expect(recolor('survival', mat)).toBe(mat)
    const unknown = material('mystery')
    expect(recolor('nature', unknown)).toBe(unknown)
  })
})

describe('centerOnOrigin', () => {
  it('centres horizontally and leaves the height alone', () => {
    const scene = offCentreModel()
    centerOnOrigin(scene)
    expect(centre(scene).toArray()).toEqual([0, 0.5, 0])
  })

  it('stays centred when an instance is scaled and rotated', () => {
    const scene = offCentreModel()
    centerOnOrigin(scene)
    const instance = scene.clone(true)
    instance.scale.setScalar(1.4)
    instance.rotation.y = Math.PI / 3
    expect(centre(instance).x).toBeCloseTo(0)
    expect(centre(instance).z).toBeCloseTo(0)
  })
})

describe('prepareSource', () => {
  it('centres a furniture source only once', () => {
    const scene = offCentreModel()
    const def = modelDef('furniture/chair')
    prepareSource(scene, def)
    const first = firstMesh(scene).position.clone()
    prepareSource(scene, def)
    expect(firstMesh(scene).position).toEqual(first)
    expect(centre(scene).x).toBeCloseTo(0)
  })

  it('recolours and centres furniture, and leaves other packs as they are', () => {
    const mat = material('wood')
    const furniture = offCentreModel(mat)
    prepareSource(furniture, modelDef('furniture/table'))
    expect(firstMesh(furniture).material).not.toBe(mat)

    const survival = offCentreModel(mat)
    prepareSource(survival, modelDef('survival/chest'))
    expect(firstMesh(survival).material).toBe(mat)
    expect(firstMesh(survival).position.x).toBe(0.5)
  })
})
