import { useMemo } from 'react'
import * as THREE from 'three'
import { PALETTE } from '../assets/palette'
import { useSimSelector } from '../game/hooks'
import { Floor, Terrain, type GameState } from '../sim'
import { OVERLAY_Y } from './Floors'

const C = {
  grass: new THREE.Color(PALETTE.grass),
  meadow: new THREE.Color('#94d873'),
  sand: new THREE.Color(PALETTE.sand),
  wet: new THREE.Color('#c9b07e'),
  path: new THREE.Color(PALETTE.path),
}

const WATER_Y = -0.12
const SHORE_DEPTH = -0.45

/**
 * One generated ground mesh with colours blended at tile corners, dipping under a flat water
 * plane at shores for a soft shoreline band (design.md, Decision 6). Unowned land is tinted darker.
 */
function buildGround(s: GameState): THREE.BufferGeometry {
  const { w, h, terrain, floor } = s.map
  const vw = w + 1
  const vh = h + 1
  const pos = new Float32Array(vw * vh * 3)
  const col = new Float32Array(vw * vh * 3)
  const tmp = new THREE.Color()
  const owned = (x: number, z: number) => s.land.owned[Math.floor(z / s.land.areaSize) * s.land.cols + Math.floor(x / s.land.areaSize)]
  for (let vz = 0; vz < vh; vz++) {
    for (let vx = 0; vx < vw; vx++) {
      let r = 0, g = 0, b = 0, n = 0, water = 0, own = 0
      for (const [tx, tz] of [[vx - 1, vz - 1], [vx, vz - 1], [vx - 1, vz], [vx, vz]] as const) {
        if (tx < 0 || tz < 0 || tx >= w || tz >= h) continue
        const i = tz * w + tx
        const t = terrain[i]
        let c = C.grass
        if (t === Terrain.Meadow) c = C.meadow
        else if (t === Terrain.Sand) c = C.sand
        else if (t === Terrain.Water) { c = C.wet; water++ }
        if (floor[i] === Floor.Path) c = C.path
        r += c.r; g += c.g; b += c.b; n++
        if (owned(tx, tz)) own++
      }
      const k = (vz * vw + vx) * 3
      tmp.setRGB(r / n, g / n, b / n)
      if (own === 0) tmp.multiplyScalar(0.86)
      col[k] = tmp.r; col[k + 1] = tmp.g; col[k + 2] = tmp.b
      pos[k] = vx
      pos[k + 1] = water === n ? SHORE_DEPTH : water > 0 ? SHORE_DEPTH * 0.45 : 0
      pos[k + 2] = vz
    }
  }
  const idx: number[] = []
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const a = z * vw + x
      const b = a + 1
      const c = a + vw
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

export function Ground() {
  // Rebuild when terrain, paths or ownership change.
  const key = useSimSelector((s) => `${s.land.owned.join('')}|${s.navVersion}`)
  const state = useSimSelector((s) => s)

  const geo = useMemo(() => buildGround(state), [key, state.map.w])
  const size = state.map.w
  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[size / 2, WATER_Y, size / 2]}>
        <planeGeometry args={[size + 40, size + 40]} />
        <meshStandardMaterial color={PALETTE.deepWater} transparent opacity={0.82} roughness={0.25} metalness={0} />
      </mesh>
    </group>
  )
}

/** Dashed outline around owned land. */
export function OwnedBoundary() {
  const ownedKey = useSimSelector((s) => s.land.owned.join(''))
  const land = useSimSelector((s) => s.land)
  const geo = useMemo(() => {
    const { cols, rows, owned, areaSize: a } = land
    const pts: number[] = []
    const y = OVERLAY_Y
    const isOwned = (x: number, z: number) => x >= 0 && z >= 0 && x < cols && z < rows && owned[z * cols + x]
    for (let az = 0; az < rows; az++) {
      for (let ax = 0; ax < cols; ax++) {
        if (!isOwned(ax, az)) continue
        const x0 = ax * a, z0 = az * a, x1 = x0 + a, z1 = z0 + a
        if (!isOwned(ax, az - 1)) pts.push(x0, y, z0, x1, y, z0)
        if (!isOwned(ax, az + 1)) pts.push(x0, y, z1, x1, y, z1)
        if (!isOwned(ax - 1, az)) pts.push(x0, y, z0, x0, y, z1)
        if (!isOwned(ax + 1, az)) pts.push(x1, y, z0, x1, y, z1)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g

  }, [ownedKey])
  return (
    <lineSegments geometry={geo} onUpdate={(l) => l.computeLineDistances()}>
      <lineDashedMaterial color="#fffaf0" dashSize={0.6} gapSize={0.4} transparent opacity={0.9} />
    </lineSegments>
  )
}
