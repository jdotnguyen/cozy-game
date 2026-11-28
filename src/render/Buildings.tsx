import { useFrame } from '@react-three/fiber'
import { memo, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { COTTAGE_MODELS, type CompositeId, type ModelRef } from '../assets/manifest'
import { decorDef } from '../sim/decor'
import { PALETTE } from '../assets/palette'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import type { BuildingType, GameState } from '../sim'
import { ISO_OFFSET } from './IsoCamera'
import { NightLight } from './Lighting'
import { BUILDINGS } from '../sim/buildings'
import { openManage } from '../game/manage'
import { RECIPES } from '../sim/features/recipes'
import { OrchardVisual, WheatFieldVisual } from './Crops'
import { growthStep } from './growth'
import { Composite, Model } from './models'

/** 'decor': each piece draws its own model from DECOR (design.md, Decision 4). */
export const BUILDING_VISUAL: Record<BuildingType, CompositeId | 'cottage' | 'townhouse' | 'decor' | 'wheatField' | 'orchard'> = {
  sawmill: 'sawmill',
  marketStall: 'marketStall',
  carpentryBench: 'carpentryBench',
  cottage: 'cottage',
  crate: 'crate',
  storageShed: 'storageShed',
  requestBoard: 'requestBoard',
  lamp: 'lamp',
  bench: 'bench',
  birdhouse: 'birdhouse',
  fence: 'fenceSection',
  foresterHut: 'foresterHut',
  courierPost: 'courierPost',
  townhouse: 'townhouse',
  townSquare: 'townSquare',
  decor: 'decor',
  wheatField: 'wheatField',
  bakery: 'bakery',
  orchard: 'orchard',
  craftWorkshop: 'craftWorkshop',
  familyHouse: 'familyHouse',
  warehouse: 'warehouse',
  shuttleStop: 'shuttleStop',
  trainStation: 'trainStation',
}

/** Our rotation is quarter turns clockwise seen from above; three.js yaw is counter-clockwise. */
export const rotToYaw = (rot: number) => (-rot * Math.PI) / 2

/** `growth` is a growth step (0..GROWTH_STEPS) for the wheat field and orchard; other buildings ignore it. */
export function BuildingVisual({ type, variant, lightOn = true, decor, growth = 0 }: { type: BuildingType; variant: number; lightOn?: boolean; decor?: string; growth?: number }) {
  const v = BUILDING_VISUAL[type]
  if (v === 'wheatField') return <WheatFieldVisual step={growth} />
  if (v === 'orchard') return <OrchardVisual step={growth} />
  if (v === 'cottage') {
    return (
      <>
        <Model id={COTTAGE_MODELS[variant % COTTAGE_MODELS.length] ?? 'houseH'} />
        {/* lit windows after dusk */}
        {lightOn && <NightLight position={[0, 0.9, 1.7]} color="#ffcf8a" intensity={4} distance={5} />}
      </>
    )
  }
  if (v === 'townhouse') {
    return (
      <>
        <Model id="houseTwoStorey" />
        {lightOn && <NightLight position={[0, 1.6, 1.7]} color="#ffcf8a" intensity={5} distance={6} />}
      </>
    )
  }
  // Decoration pieces draw their own catalog model (design.md, Decision 4).
  if (v === 'decor') {
    const piece = decor ? decorDef(decor) : undefined
    return piece ? <Model id={piece.model as ModelRef} /> : null
  }
  if (v === 'townSquare') {
    return (
      <>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} receiveShadow>
          <planeGeometry args={[2.96, 2.96]} />
          <meshStandardMaterial color={PALETTE.road} roughness={0.95} />
        </mesh>
        <Composite id={v} lightOn={lightOn} />
      </>
    )
  }
  return <Composite id={v} lightOn={lightOn} />
}

interface BuildingInfo {
  id: string
  type: BuildingType
  decor?: string
  x: number
  z: number
  rot: number
  variant: number
}

/** Registry of occluder objects (building groups) for see-through fading. */
export const occluders = new Map<string, THREE.Object3D>()

const BuildingNode = memo(function BuildingNode({ b }: { b: BuildingInfo & { w: number; d: number } }) {
  const session = useSession()
  const ref = useRef<THREE.Group>(null)
  useEffect(() => {
    const g = ref.current
    if (!g) return
    g.userData.entityId = b.id
    occluders.set(b.id, g)
    return () => void occluders.delete(b.id)
  }, [b.id])
  // Crops grow with the recipe's progress; every other building reads 0 (a primitive, so no extra renders).
  const growth = useSimSelector((s) => {
    if (b.type !== 'wheatField' && b.type !== 'orchard') return 0
    const e = s.entities[b.id]
    return e?.kind === 'building' && e.recipe ? growthStep(e.progress, RECIPES[e.recipe].ticks) : 0
  })
  return (
    <group
      ref={ref}
      position={[b.x + b.w / 2, 0, b.z + b.d / 2]}
      rotation-y={rotToYaw(b.rot)}
      name={`building-${b.id}`}
      onClick={(e) => {
        if (session.ui.mode.kind !== 'play' || !BUILDINGS[b.type].workplace) return
        e.stopPropagation()
        openManage(session, b.id)
      }}
    >
      <BuildingVisual type={b.type} variant={b.variant} decor={b.decor} growth={growth} />
    </group>
  )
})

function selectBuildings(s: GameState) {
  const out: (BuildingInfo & { w: number; d: number })[] = []
  for (const e of Object.values(s.entities)) {
    if (e.kind === 'building') out.push({ id: e.id, type: e.type, decor: e.decor, x: e.x, z: e.z, rot: e.rot, variant: e.variant, w: e.w, d: e.d })
  }
  return out
}

export function Buildings() {
  const list = useSimSelector(selectBuildings, jsonEqual)
  return (
    <>
      {list.map((b) => (
        <BuildingNode key={b.id} b={b} />
      ))}
      <OccluderFade />
    </>
  )
}

// ---------------------------------------------------------------------------------------------
// See-through fading (camera spec; design.md Decision 7). A building fades while the ray from the
// player toward the camera passes through its bounds, then swaps back to its shared material.

const FADED_OPACITY = 0.3
const toCamera = ISO_OFFSET.clone().normalize()

/** Number of cloned fade materials currently alive (dev check: returns to 0 when nothing fades). */
export const fadeStats = { clones: 0 }

interface FadeState {
  opacity: number
  target: number
  meshes: { mesh: THREE.Mesh; original: THREE.Material | THREE.Material[]; clone: THREE.Material | THREE.Material[] }[]
}

function startFade(obj: THREE.Object3D): FadeState {
  const meshes: FadeState['meshes'] = []
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const original = mesh.material
    const cloneOne = (m: THREE.Material) => {
      const c = m.clone()
      c.transparent = true
      c.depthWrite = false
      fadeStats.clones++
      return c
    }
    const clone = Array.isArray(original) ? original.map(cloneOne) : cloneOne(original)
    mesh.material = clone
    meshes.push({ mesh, original, clone })
  })
  return { opacity: 1, target: FADED_OPACITY, meshes }
}

function endFade(f: FadeState) {
  for (const { mesh, original, clone } of f.meshes) {
    mesh.material = original
    for (const c of Array.isArray(clone) ? clone : [clone]) {
      c.dispose()
      fadeStats.clones--
    }
  }
}

function OccluderFade() {
  const session = useSession()
  const fades = useRef(new Map<string, FadeState>())
  const box = useRef(new THREE.Box3())
  const ray = useRef(new THREE.Ray())
  useEffect(() => {
    const f = fades.current
    return () => {
      for (const st of f.values()) endFade(st)
      f.clear()
    }
  }, [])
  useFrame((_, dt) => {
    const a = session.view.avatar
    const occluding = new Set<string>()
    if (a) {
      for (const [id, obj] of occluders) {
        box.current.setFromObject(obj)
        if (box.current.isEmpty()) continue
        box.current.expandByScalar(-0.05)
        // Test rays from the character's feet, middle and head toward the camera.
        for (const y of [0.15, 0.6, 1.1]) {
          ray.current.origin.set(a.x, y, a.z)
          ray.current.direction.copy(toCamera)
          if (box.current.containsPoint(ray.current.origin)) continue
          if (ray.current.intersectsBox(box.current)) {
            occluding.add(id)
            break
          }
        }
      }
    }
    for (const id of occluding) {
      const obj = occluders.get(id)
      if (!obj) continue
      let st = fades.current.get(id)
      if (!st) {
        st = startFade(obj)
        fades.current.set(id, st)
      }
      st.target = FADED_OPACITY
    }
    for (const [id, st] of fades.current) {
      if (!occluding.has(id)) st.target = 1
      st.opacity += (st.target - st.opacity) * Math.min(1, dt * 8)
      if (st.target === 1 && st.opacity > 0.98) {
        endFade(st)
        fades.current.delete(id)
        continue
      }
      for (const { clone } of st.meshes) for (const c of Array.isArray(clone) ? clone : [clone]) c.opacity = st.opacity
    }
  })
  return null
}
