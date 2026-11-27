import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { timeOfDay } from '../sim/time'

// From the camera's left so shadows fall to the right of objects instead of hiding behind them.
const SUN_OFFSET = new THREE.Vector3(-8, 24, 16)

/** Shared night factor (0 = full day, 1 = deep night) read by lamps and lit windows. */
export const dayNight = { night: 0 }

// Keyframes over the day: [timeOfDay, sun colour, sun intensity, sky colour, ground colour, sky intensity, background]
const KEYS: [number, string, number, string, string, number, string][] = [
  [0.0, '#8fa6ff', 0.45, '#5b6fb5', '#2d3d5c', 0.75, '#2a3a63'],
  [0.17, '#9fb1ff', 0.5, '#6577bd', '#34446a', 0.8, '#36467a'],
  [0.24, '#ffb98a', 1.4, '#ffd9b8', '#7a8f6b', 1.05, '#f3c6a5'],
  [0.32, '#fff1dc', 2.3, '#fff6e5', '#7ca86b', 1.25, '#a9dcef'],
  [0.68, '#fff1dc', 2.3, '#fff6e5', '#7ca86b', 1.25, '#a9dcef'],
  [0.76, '#ff9f6b', 1.3, '#ffc6a0', '#7a7f6b', 1.0, '#f2a98a'],
  [0.83, '#9fb1ff', 0.55, '#6577bd', '#34446a', 0.8, '#36467a'],
  [1.0, '#8fa6ff', 0.45, '#5b6fb5', '#2d3d5c', 0.75, '#2a3a63'],
]

const ca = new THREE.Color()
const cb = new THREE.Color()

function sample(t: number) {
  let i = 0
  while (i < KEYS.length - 2 && t > (KEYS[i + 1] as (typeof KEYS)[number])[0]) i++
  const a = KEYS[i] as (typeof KEYS)[number]
  const b = KEYS[i + 1] as (typeof KEYS)[number]
  const k = THREE.MathUtils.clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1)
  const mix = (x: string, y: string, out: THREE.Color) => out.copy(ca.set(x)).lerp(cb.set(y), k)
  return {
    sun: mix(a[1], b[1], new THREE.Color()),
    sunI: a[2] + (b[2] - a[2]) * k,
    sky: mix(a[3], b[3], new THREE.Color()),
    ground: mix(a[4], b[4], new THREE.Color()),
    skyI: a[5] + (b[5] - a[5]) * k,
    bg: mix(a[6], b[6], new THREE.Color()),
  }
}

/**
 * Sun + sky light following the time of day (day-night-cycle spec): warm in daytime, cool blue at
 * night but still readable. The sun's shadow box follows the camera target and resizes with zoom
 * (design.md, Decision 6).
 */
export function Lighting({ target, viewHeight }: { target: React.RefObject<THREE.Vector3>; viewHeight: React.RefObject<number> }) {
  const session = useSession()
  const sun = useRef<THREE.DirectionalLight>(null)
  const sky = useRef<THREE.HemisphereLight>(null)
  const sunTarget = useRef(new THREE.Object3D())
  useFrame(({ size, scene }) => {
    const l = sun.current
    const h = sky.current
    if (!l || !h) return
    const t = timeOfDay(session.state())
    const c = sample(t)
    l.color.copy(c.sun)
    l.intensity = c.sunI
    h.color.copy(c.sky)
    h.groundColor.copy(c.ground)
    h.intensity = c.skyI
    if (scene.background instanceof THREE.Color) scene.background.copy(c.bg)
    else scene.background = c.bg.clone()
    dayNight.night = THREE.MathUtils.clamp((1.6 - c.sunI) / 1.1, 0, 1)

    const tg = target.current
    l.position.copy(tg).add(SUN_OFFSET)
    sunTarget.current.position.copy(tg)
    sunTarget.current.updateMatrixWorld()
    l.target = sunTarget.current
    const half = viewHeight.current * Math.max(1, size.width / size.height) * 0.75 + 4
    const cam = l.shadow.camera
    if (cam.right !== half) {
      cam.left = -half
      cam.right = half
      cam.top = half
      cam.bottom = -half
      cam.updateProjectionMatrix()
    }
  })
  return (
    <>
      <hemisphereLight ref={sky} args={['#fff6e5', '#7ca86b', 1.25]} name="sky" />
      <directionalLight
        ref={sun}
        name="sun"
        intensity={2.3}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
        shadow-camera-near={1}
        shadow-camera-far={80}
      />
      <primitive object={sunTarget.current} />
    </>
  )
}

/** A point light that fades in after dusk (lamps, lit windows). */
export function NightLight({ position, color, intensity, distance }: { position: THREE.Vector3Tuple; color: string; intensity: number; distance: number }) {
  const ref = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (ref.current) ref.current.intensity = intensity * dayNight.night
  })
  return <pointLight ref={ref} position={position} color={color} intensity={0} distance={distance} decay={1.6} />
}

/** A small glowing bulb whose emissive strength follows the night factor. */
export function NightGlow({ position, scale = 0.12 }: { position: THREE.Vector3Tuple; scale?: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (mat.current) mat.current.emissiveIntensity = 0.2 + dayNight.night * 2.2
  })
  return (
    <mesh position={position} scale={scale}>
      <sphereGeometry args={[1, 12, 10]} />
      <meshStandardMaterial ref={mat} color="#ffe2a8" emissive="#ffc46b" emissiveIntensity={0.2} />
    </mesh>
  )
}
