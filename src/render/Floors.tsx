import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PALETTE } from '../assets/palette'
import type { ModelId } from '../assets/manifest'
import { useSimSelector } from '../game/hooks'
import { Floor } from '../sim'
import { tileHash } from '../sim/noise'
import { InstancedModel, type InstanceXform } from './InstancedModel'
import { pathKerbs, type Corner, type PathKerbs, type Side } from './pathKerbs'

const BED_FLOWERS: ModelId[] = ['flowerRed', 'flowerYellow', 'flowerPurple']

/** Painted paths, the road and flowerbeds (design.md, Decision 6; connected-paths). */
export function Floors() {
  const key = useSimSelector((s) => s.navVersion)
  const floor = useSimSelector((s) => s.map.floor)
  const w = useSimSelector((s) => s.map.w)
  const beds = useMemo(() => {
    const g: Partial<Record<ModelId, InstanceXform[]>> = {}
    const add = (id: ModelId, x: InstanceXform) => (g[id] ??= []).push(x)
    floor.forEach((f, i) => {
      if (f !== Floor.Flowerbed) return
      const x = i % w
      const z = (i - x) / w
      add('planter', { x: x + 0.5, z: z + 0.5, s: 1.05 })
      BED_FLOWERS.forEach((m, k) => add(m, { x: x + 0.25 + k * 0.25, z: z + 0.5 + (k === 1 ? 0.05 : -0.03), y: 0.3, s: 0.7, yaw: tileHash(k, x, z) * 6 }))
    })
    return g
  }, [key, floor, w])
  return (
    <>
      <RoadTiles />
      <TownPaths />
      {(Object.entries(beds) as [ModelId, InstanceXform[]][]).map(([id, items]) => (
        <InstancedModel key={id} id={id} items={items} castShadow={id === 'planter'} />
      ))}
    </>
  )
}

/** The town's path tiles, joined to each other, the road and the Town Square. */
function TownPaths() {
  const key = useSimSelector((s) => s.navVersion)
  const floor = useSimSelector((s) => s.map.floor)
  const occupant = useSimSelector((s) => s.map.occupant)
  const squareId = useSimSelector((s) => s.town.squareId)
  const w = useSimSelector((s) => s.map.w)
  const h = useSimSelector((s) => s.map.h)
  const kerbs = useMemo(
    () =>
      pathKerbs(
        w,
        h,
        (i) => floor[i] === Floor.Path,
        (i) => floor[i] === Floor.Path || floor[i] === Floor.Road || (!!squareId && occupant[i] === squareId),
      ),
    [key, floor, occupant, squareId, w, h],
  )
  return <PathSurface kerbs={kerbs} w={w} />
}

/** Flat ground overlays (brush, footprint, ring, land border) sit above the kerb tops so kerbs never hide them. */
export const OVERLAY_Y = 0.07

/** Path look, tuned in the lineup scene (connected-paths design, Decision 1). Units are tiles. */
export const PATH_LOOK = {
  /** Height of the slab's top, as the old path models sat. */
  slabY: 0.005,
  /** The kerb's width, from the edge of the tile inwards. */
  kerbWidth: 0.14,
  /** How far the kerb stands above the slab. */
  kerbHeight: 0.05,
}

const slabGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const slabMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.pathSlab, roughness: 0.95 })
const kerbMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.pathKerb, roughness: 0.9 })
// Kerbs and caps are low boxes standing on the slab, so they never share its plane.
const edgeGeometry = new THREE.BoxGeometry(1, PATH_LOOK.kerbHeight, PATH_LOOK.kerbWidth).translate(0, PATH_LOOK.kerbHeight / 2, 0)
const capGeometry = new THREE.BoxGeometry(PATH_LOOK.kerbWidth, PATH_LOOK.kerbHeight, PATH_LOOK.kerbWidth).translate(0, PATH_LOOK.kerbHeight / 2, 0)

const HALF = 0.5 - PATH_LOOK.kerbWidth / 2
/** Offset from the tile's centre to the middle of each side's kerb, and whether the strip is turned. */
const EDGE_AT: Record<Side, [number, number, boolean]> = { n: [0, -HALF, false], s: [0, HALF, false], e: [HALF, 0, true], w: [-HALF, 0, true] }
const CAP_AT: Record<Corner, [number, number]> = { ne: [HALF, -HALF], se: [HALF, HALF], sw: [-HALF, HALF], nw: [-HALF, -HALF] }

/** Draws the slabs, kerbs and caps of a `pathKerbs` result on a map `w` tiles wide. */
export function PathSurface({ kerbs, w }: { kerbs: PathKerbs; w: number }) {
  const slabs = useMemo(() => kerbs.slabs.map((i) => xform(i, w, 0, 0, false)), [kerbs, w])
  const edges = useMemo(() => kerbs.edges.map((e) => xform(e.tile, w, ...EDGE_AT[e.side])), [kerbs, w])
  const caps = useMemo(() => kerbs.caps.map((c) => xform(c.tile, w, ...CAP_AT[c.corner], false)), [kerbs, w])
  return (
    <>
      <Instances geometry={slabGeometry} material={slabMaterial} items={slabs} />
      <Instances geometry={edgeGeometry} material={kerbMaterial} items={edges} />
      <Instances geometry={capGeometry} material={kerbMaterial} items={caps} />
    </>
  )
}

const quarterTurn = new THREE.Matrix4().makeRotationY(Math.PI / 2)
function xform(i: number, w: number, dx: number, dz: number, turned: boolean): THREE.Matrix4 {
  const x = i % w
  const z = (i - x) / w
  const t = new THREE.Matrix4().makeTranslation(x + 0.5 + dx, PATH_LOOK.slabY, z + 0.5 + dz)
  return turned ? t.multiply(quarterTurn) : t
}

/** One instanced mesh for a list of transforms; it only receives shadows. */
function Instances({ geometry, material, items }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: THREE.Matrix4[] }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length))
    m.receiveShadow = true
    m.frustumCulled = false
    return m
  }, [geometry, material, items.length])
  useLayoutEffect(() => {
    items.forEach((mat, k) => mesh.setMatrixAt(k, mat))
    mesh.count = items.length
    mesh.instanceMatrix.needsUpdate = true
  }, [items, mesh])
  useLayoutEffect(() => () => mesh.dispose(), [mesh])
  return <primitive object={mesh} />
}

const roadGeometry = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2)
const roadMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.road, roughness: 0.95 })

/** Road tiles: flat, crisp paving, one instanced mesh (town-square spec). */
function RoadTiles() {
  const key = useSimSelector((s) => s.navVersion)
  const floor = useSimSelector((s) => s.map.floor)
  const w = useSimSelector((s) => s.map.w)
  const tiles = useMemo(() => floor.flatMap((f, i) => (f === Floor.Road ? [i] : [])), [key, floor])
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(roadGeometry, roadMaterial, Math.max(1, tiles.length))
    m.receiveShadow = true
    m.frustumCulled = false
    return m
  }, [tiles.length])
  useLayoutEffect(() => {
    const m4 = new THREE.Matrix4()
    tiles.forEach((i, k) => {
      const x = i % w
      const z = (i - x) / w
      mesh.setMatrixAt(k, m4.makeTranslation(x + 0.5, 0.006, z + 0.5))
    })
    mesh.count = tiles.length
    mesh.instanceMatrix.needsUpdate = true
  }, [tiles, mesh, w])
  useLayoutEffect(() => () => mesh.dispose(), [mesh])
  return <primitive object={mesh} />
}
