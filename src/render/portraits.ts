// Character portraits for cards and panels (design.md, Decision 14). Each Mini Characters model is
// rendered once, head and shoulders, on one shared offscreen renderer and cached as an image.
import { useSyncExternalStore } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { modelUrl, type ModelRef } from '../assets/manifest'

const SIZE = 96
const cache = new Map<string, string>()
const pending = new Set<string>()
const listeners = new Set<() => void>()
let renderer: THREE.WebGLRenderer | null = null
let failed = false

function getRenderer(): THREE.WebGLRenderer | null {
  if (renderer || failed) return renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(SIZE, SIZE)
    renderer.outputColorSpace = THREE.SRGBColorSpace
  } catch {
    failed = true // no WebGL (tests, very old browsers): cards fall back to initials
  }
  return renderer
}

async function render(model: string): Promise<void> {
  const r = getRenderer()
  if (!r) return
  const gltf = await new GLTFLoader().loadAsync(modelUrl(model as ModelRef))
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#fff6e5', '#9db3a0', 2.2))
  const sun = new THREE.DirectionalLight('#ffffff', 1.6)
  sun.position.set(2, 3, 4)
  scene.add(sun)
  scene.add(gltf.scene)
  // Frame the top 45% of the model: head and shoulders.
  const box = new THREE.Box3().setFromObject(gltf.scene)
  const top = box.max.y
  const h = (box.max.y - box.min.y) * 0.45
  const cx = (box.min.x + box.max.x) / 2
  const cam = new THREE.OrthographicCamera(-h / 2, h / 2, h / 2, -h / 2, 0.01, 100)
  cam.position.set(cx + h * 0.35, top - h / 2 + h * 0.1, 5)
  cam.lookAt(cx, top - h / 2, 0)
  r.setClearColor(0x000000, 0)
  r.render(scene, cam)
  cache.set(model, r.domElement.toDataURL('image/png'))
  for (const l of listeners) l()
}

/** A data URL portrait for a character model, or null while it is being made (or without WebGL). */
export function usePortrait(model: string): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      if (!cache.has(model) && !pending.has(model)) {
        pending.add(model)
        render(model).catch(() => {}).finally(() => pending.delete(model))
      }
      return () => listeners.delete(cb)
    },
    () => cache.get(model) ?? null,
  )
}
