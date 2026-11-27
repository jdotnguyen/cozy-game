// Model size read straight from a GLB file, without WebGL. Used by tests to check scales.
import fs from 'node:fs'
import * as THREE from 'three'
import { modelScale, modelUrl, type ModelRef } from './manifest'

interface Gltf {
  scene?: number
  scenes: { nodes: number[] }[]
  nodes: { matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; mesh?: number; children?: number[] }[]
  meshes: { primitives: { attributes: { POSITION: number } }[] }[]
  accessors: { min: number[]; max: number[] }[]
}

function readGlb(file: string): Gltf {
  const buf = fs.readFileSync(file)
  return JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12))) as Gltf
}

/** Bounding box of a GLB's meshes in its own units, from accessor bounds and node transforms. */
export function glbBounds(file: string): THREE.Box3 {
  const gltf = readGlb(file)
  const box = new THREE.Box3()
  const visit = (index: number, parent: THREE.Matrix4) => {
    const node = gltf.nodes[index]!
    const local = new THREE.Matrix4()
    if (node.matrix) local.fromArray(node.matrix)
    else {
      local.compose(
        new THREE.Vector3().fromArray(node.translation ?? [0, 0, 0]),
        new THREE.Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
        new THREE.Vector3().fromArray(node.scale ?? [1, 1, 1]),
      )
    }
    const world = parent.clone().multiply(local)
    if (node.mesh !== undefined) {
      for (const prim of gltf.meshes[node.mesh]!.primitives) {
        const a = gltf.accessors[prim.attributes.POSITION]!
        box.union(new THREE.Box3(new THREE.Vector3().fromArray(a.min), new THREE.Vector3().fromArray(a.max)).applyMatrix4(world))
      }
    }
    for (const child of node.children ?? []) visit(child, world)
  }
  for (const root of gltf.scenes[gltf.scene ?? 0]!.nodes) visit(root, new THREE.Matrix4())
  return box
}

/** Size in tiles (x wide, y tall, z deep) of a model as the game draws it. */
export function modelSize(ref: ModelRef, publicDir: string): THREE.Vector3 {
  const size = glbBounds(publicDir + modelUrl(ref)).getSize(new THREE.Vector3())
  return size.multiply(new THREE.Vector3(...modelScale(ref)))
}
