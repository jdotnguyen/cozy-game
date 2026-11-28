import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useSession, useSimSelector, useUi, jsonEqual } from '../game/hooks'
import { setHoveredBuilding, setMode } from '../game/modes'
import type { BuildingType, GameState, Rotation } from '../sim'
import { BUILDINGS, rotatedSize } from '../sim/buildings'
import { TUNING } from '../sim/tuning'
import { placementProblem } from '../sim/features/building'
import { decorDef } from '../sim/decor'
import { NOT_ENOUGH_COINS } from '../sim/features/decorations'
import { OVERLAY_Y } from './Floors'
import { buyableAreas, landPrice } from '../sim/features/land'
import { screenToWorld } from '../sim/features/movement'
import { inBounds } from '../sim/world'
import { lineTiles, parseBuildChoice } from '../ui/buildModel'
import { BuildingVisual, rotToYaw } from './Buildings'
import { GHOST, GhostGroup } from './Ghost'

const PAN_SPEED = 18 // tiles per second at default zoom

/** Footprint origin so the footprint is centred on the cursor. */
function originFor(type: BuildingType, rot: number, px: number, pz: number, decor?: string): [number, number] {
  const [w, d] = rotatedSize(type, rot, decor)
  return [Math.floor(px - w / 2 + 0.5), Math.floor(pz - d / 2 + 0.5)]
}

function ownedBounds(s: GameState) {
  const { cols, areaSize, owned } = s.land
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  owned.forEach((o, a) => {
    if (!o) return
    const ax = (a % cols) * areaSize
    const az = Math.floor(a / cols) * areaSize
    minX = Math.min(minX, ax); minZ = Math.min(minZ, az)
    maxX = Math.max(maxX, ax + areaSize); maxZ = Math.max(maxZ, az + areaSize)
  })
  return { minX, minZ, maxX, maxZ }
}

export const PAN_MARGIN = 4

/** Clamp a pan focus to owned land plus a margin (camera spec). */
export function clampPan(s: GameState, x: number, z: number): { x: number; z: number } {
  const b = ownedBounds(s)
  return {
    x: THREE.MathUtils.clamp(x, b.minX - PAN_MARGIN, b.maxX + PAN_MARGIN),
    z: THREE.MathUtils.clamp(z, b.minZ - PAN_MARGIN, b.maxZ + PAN_MARGIN),
  }
}

/** Build-mode camera panning with WASD and right-drag. */
function PanController() {
  const session = useSession()
  useFrame((_, dt) => {
    const pan = session.view.pan
    if (!pan) return
    const { x, y } = session.view.panInput
    if (x || y) {
      const [wx, wz] = screenToWorld(x, y)
      const k = PAN_SPEED * (session.view.viewHeight / 14) * Math.min(dt, 0.1)
      session.view.pan = clampPan(session.state(), pan.x + wx * k, pan.z + wz * k)
    }
  })
  return null
}

function TileMarker({ tiles, color }: { tiles: number[]; color: string }) {
  const session = useSession()
  const w = session.state().map.w
  return (
    <>
      {tiles.map((i) => (
        <mesh key={i} position={[(i % w) + 0.5, OVERLAY_Y, Math.floor(i / w) + 0.5]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.92, 0.92]} />
          <meshBasicMaterial color={color} transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

/** Ground-plane pointer handling and previews for every build-mode tool (building spec). */
export function BuildTools() {
  const session = useSession()
  const mode = useUi((u) => u.mode)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [stroke, setStroke] = useState<number[]>([])
  const lastTile = useRef<[number, number] | null>(null)
  const drag = useRef<{ button: number; start: THREE.Vector3; pan: { x: number; z: number } } | null>(null)
  const mapW = useSimSelector((s) => s.map.w)

  const tileAt = (p: THREE.Vector3) => [Math.floor(p.x), Math.floor(p.z)] as [number, number]

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (mode.kind === 'play') return
    const d = drag.current
    if (d && d.button === 2 && session.view.pan) {
      // Right-drag pans: keep the grabbed ground point under the cursor.
      session.view.pan = clampPan(session.state(), d.pan.x - (e.point.x - d.start.x), d.pan.z - (e.point.z - d.start.z))
      return
    }
    const t = tileAt(e.point)
    if (!cursor || cursor[0] !== t[0] || cursor[1] !== t[1]) setCursor(t)
    const onMap = inBounds(session.state(), t[0], t[1]) // off-map tiles would wrap to the next row
    const occ = onMap ? session.state().map.occupant[t[1] * mapW + t[0]] : ''
    const hovered = occ ? session.state().entities[occ] : undefined
    setHoveredBuilding(hovered?.kind === 'building' ? hovered.id : null)
    if (onMap && d && d.button === 0 && mode.kind === 'paint') {
      // Fill the line from the last painted tile so a fast drag leaves no gaps.
      const last = lastTile.current ?? t
      lastTile.current = t
      const add = lineTiles(last[0], last[1], t[0], t[1], mapW)
      setStroke((s) => [...s, ...add.filter((i) => !s.includes(i))])
    }
  }

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode.kind === 'play') return
    e.stopPropagation()
    drag.current = { button: e.button, start: e.point.clone(), pan: session.view.pan ?? { ...session.view.target } }
    if (e.button !== 0) return
    const [tx, tz] = tileAt(e.point)
    const s = session.state()
    // Off the map: tile indices would wrap to the opposite edge, so do nothing.
    if (!inBounds(s, tx, tz)) return
    if (mode.kind === 'build' && mode.building) {
      // Same input as the preview (the tile centre), so the building lands where the ghost was.
      const choice = parseBuildChoice(mode.building)
      const [x, z] = originFor(choice.type as BuildingType, mode.rot, tx + 0.5, tz + 0.5, choice.decor)
      if (choice.decor) session.send({ type: 'placeDecoration', decor: choice.decor, x, z, rot: mode.rot as Rotation })
      else session.send({ type: 'placeBlueprint', building: choice.type as BuildingType, x, z, rot: mode.rot as Rotation })
    } else if (mode.kind === 'move') {
      if (!mode.id) {
        const occ = s.map.occupant[tz * s.map.w + tx]
        const ent = occ ? s.entities[occ] : undefined
        if (ent?.kind === 'building') setMode(session, { kind: 'move', id: ent.id, rot: ent.rot })
      } else {
        const b = s.entities[mode.id]
        if (b?.kind === 'building') {
          const [x, z] = originFor(b.type, mode.rot, tx + 0.5, tz + 0.5, b.decor)
          session.send({ type: 'moveBuilding', id: b.id, x, z, rot: mode.rot as Rotation })
          setMode(session, { kind: 'move', id: null, rot: 0 })
        }
      }
    } else if (mode.kind === 'paint') {
      // The remove brush also picks up decorations.
      const occ = s.map.occupant[tz * s.map.w + tx]
      const ent = occ ? s.entities[occ] : undefined
      if (mode.floor === 'none' && ent?.kind === 'building' && (ent.type === 'decor' || BUILDINGS[ent.type].decoration)) {
        session.send({ type: 'pickUpBuilding', id: ent.id })
        drag.current = null
        return
      }
      lastTile.current = [tx, tz]
      setStroke([tz * s.map.w + tx])
    }
  }

  const onUp = () => {
    const d = drag.current
    drag.current = null
    lastTile.current = null
    if (d?.button === 0 && mode.kind === 'paint' && stroke.length) {
      if (mode.floor === 'sapling') session.send({ type: 'plantSaplings', tiles: stroke })
      else session.send({ type: 'paintFloor', floor: mode.floor, tiles: stroke })
      setStroke([])
    }
  }

  const size = mapW
  return (
    <>
      <PanController />
      <mesh
        rotation-x={-Math.PI / 2}
        position={[size / 2, 0.001, size / 2]}
        visible={false}
        onPointerMove={onMove}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerLeave={() => { setCursor(null); setHoveredBuilding(null) }}
        onContextMenu={(e) => e.nativeEvent.preventDefault()}
        name="build-plane"
      >
        <planeGeometry args={[size + 20, size + 20]} />
        <meshBasicMaterial />
      </mesh>
      {cursor && mode.kind === 'build' && mode.building && <PlacementPreview choice={mode.building} rot={mode.rot} cursor={cursor} />}
      {cursor && mode.kind === 'move' && mode.id && <MovePreview id={mode.id} rot={mode.rot} cursor={cursor} />}
      {mode.kind === 'paint' && <TileMarker tiles={stroke.length ? stroke : cursor ? [cursor[1] * size + cursor[0]] : []} color={mode.floor === 'none' ? '#ff8a7a' : mode.floor === 'sapling' ? '#9bd37a' : mode.floor === 'path' ? '#f4d6a8' : mode.floor === 'road' ? '#c9c3b5' : '#f7a8d0'} />}
      {mode.kind === 'move' && !mode.id && cursor && <TileMarker tiles={[cursor[1] * size + cursor[0]]} color="#9fd3ff" />}
      {mode.kind === 'land' && <LandLabels />}
    </>
  )
}

function PlacementPreview({ choice, rot, cursor }: { choice: string; rot: number; cursor: [number, number] }) {
  const { type: rawType, decor } = parseBuildChoice(choice)
  const type = rawType as BuildingType
  const [x, z] = originFor(type, rot, cursor[0] + 0.5, cursor[1] + 0.5, decor)
  const [w, d] = rotatedSize(type, rot, decor)
  const price = decor ? decorDef(decor)?.price ?? 0 : 0
  const problem = useSimSelector((s) => placementProblem(s, type, x, z, rot, undefined, decor) ?? (decor && s.coins < price ? NOT_ENOUGH_COINS : null))
  return (
    <group position={[x + w / 2, 0, z + d / 2]}>
      <group rotation-y={rotToYaw(rot)}>
        <GhostGroup material={problem ? GHOST.invalid : GHOST.valid}>
          <BuildingVisual type={type} variant={0} lightOn={false} decor={decor} />
        </GhostGroup>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, OVERLAY_Y, 0]}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial color={problem ? '#ff8a7a' : '#8fe3a0'} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {type === 'foresterHut' && <RadiusRing />}
      {problem && (
        <Html position={[0, 0.2, 0]} zIndexRange={[20, 0]}>
          <div className="world-label small">{problem}</div>
        </Html>
      )}
    </group>
  )
}

function MovePreview({ id, rot, cursor }: { id: string; rot: number; cursor: [number, number] }) {
  const b = useSimSelector((s) => {
    const e = s.entities[id]
    return e?.kind === 'building' ? { type: e.type, variant: e.variant, decor: e.decor } : null
  }, jsonEqual)
  const problem = useSimSelector((s) => {
    const e = s.entities[id]
    if (e?.kind !== 'building') return 'Gone'
    const [x, z] = originFor(e.type, rot, cursor[0] + 0.5, cursor[1] + 0.5, e.decor)
    return placementProblem(s, e.type, x, z, rot, id, e.decor)
  })
  if (!b) return null
  const [x, z] = originFor(b.type, rot, cursor[0] + 0.5, cursor[1] + 0.5, b.decor)
  const [w, d] = rotatedSize(b.type, rot, b.decor)
  return (
    <group position={[x + w / 2, 0, z + d / 2]} rotation-y={rotToYaw(rot)}>
      <GhostGroup material={problem ? GHOST.invalid : GHOST.valid}>
        <BuildingVisual type={b.type} variant={b.variant} lightOn={false} decor={b.decor} />
      </GhostGroup>
      {b.type === 'foresterHut' && <RadiusRing />}
    </group>
  )
}

/** The forester's hut's working radius, drawn on the ground around its centre (wood-production spec). */
export function RadiusRing({ color = '#8fe3a0' }: { color?: string }) {
  const r = TUNING.foresterRadius
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, OVERLAY_Y, 0]}>
      <ringGeometry args={[r - 0.12, r + 0.08, 64]} />
      <meshBasicMaterial color={color} transparent opacity={0.6} depthWrite={false} />
    </mesh>
  )
}

function LandLabels() {
  const session = useSession()
  const areas = useSimSelector((s) => buyableAreas(s), jsonEqual)
  const price = useSimSelector((s) => landPrice(s))
  const coins = useSimSelector((s) => s.coins)
  const land = session.state().land
  const labels = useMemo(
    () => areas.map((a) => ({ a, x: (a % land.cols + 0.5) * land.areaSize, z: (Math.floor(a / land.cols) + 0.5) * land.areaSize })),
    [areas, land.cols, land.areaSize],
  )
  return (
    <>
      {labels.map(({ a, x, z }) => (
        <Html key={a} position={[x, 0.5, z]} zIndexRange={[20, 0]}>
          <div className="world-label">
            <button type="button" data-size="sm" data-role={coins >= price ? 'go' : undefined} onClick={() => session.send({ type: 'buyArea', area: a })}>
              Buy land · {price} coins
            </button>
          </div>
        </Html>
      ))}
    </>
  )
}
