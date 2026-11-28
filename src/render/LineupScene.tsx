import { useAnimations } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { VISITOR_CHARACTERS, type CompositeId, type ModelId, type ModelRef, type Vec3 } from '../assets/manifest'
import type { BuildingType, ItemKind } from '../sim'
import { ItemVisual } from './CarriedItem'
import { IsoCamera } from './IsoCamera'
import { DECOR, DECOR_SETS, setPieces, type DecorSetId } from '../sim/decor'
import { rotatedSize } from '../sim/buildings'
import { STARTER_LAYOUTS } from '../sim/starterTown'
import { BuildingVisual, rotToYaw } from './Buildings'
import { Composite, Model, useModelGltf, useModelInstance } from './models'
import { PathSurface } from './Floors'
import { pathKerbs } from './pathKerbs'
import { PALETTE } from '../assets/palette'

/** Dev-only scale check: open /?scene=lineup (add &x=, &z=, &vh= to zoom in). */
function IdleCharacter({ id, position }: { id: ModelId; position: Vec3 }) {
  const obj = useModelInstance(id)
  const gltf = useModelGltf(id)
  const { actions } = useAnimations(gltf.animations, obj)
  useEffect(() => {
    actions['idle']?.reset().play()
  }, [actions])
  return (
    <group position={position as unknown as THREE.Vector3Tuple}>
      <primitive object={obj} />
    </group>
  )
}

function TileGrid({ w, d, offset = [0, 0] }: { w: number; d: number; offset?: [number, number] }) {
  return (
    <group position={[offset[0], 0, offset[1]]}>
      <mesh rotation-x={-Math.PI / 2} position={[w / 2 - 0.5, -0.001, d / 2 - 0.5]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#7ccf6a" />
      </mesh>
      <gridHelper args={[Math.max(w, d), Math.max(w, d), '#4f9a4a', '#5fae57']} position={[Math.max(w, d) / 2 - 0.5, 0.002, Math.max(w, d) / 2 - 0.5]} />
    </group>
  )
}

const MODEL_ROW: [ModelId, Vec3][] = [
  ['houseH', [1, 0, 1.5]],
  ['tree', [4.5, 0, 0.5]],
  ['treeTall', [5.5, 0, 0.5]],
  ['stump', [6.5, 0, 0.5]],
  ['rockA', [7.5, 0, 0.5]],
  ['flowerRed', [4.5, 0, 2.5]],
  ['flowerYellow', [5.5, 0, 2.5]],
  ['bush', [6.5, 0, 2.5]],
  ['pathTile', [7.5, 0, 2.5]],
]

const COMPOSITE_ROW: [CompositeId, Vec3][] = [
  ['sawmill', [1.5, 0, 6.5]],
  ['marketStall', [4.5, 0, 6.5]],
  ['carpentryBench', [7.5, 0, 6]],
  ['storageShed', [1.5, 0, 9.5]],
  ['crate', [4, 0, 9]],
  ['requestBoard', [5, 0, 9]],
  ['bench', [6, 0, 9]],
  ['birdhouse', [7, 0, 9]],
  ['lamp', [8, 0, 9]],
  ['fenceSection', [4, 0, 10]],
  ['flowerbed', [5, 0, 10]],
  ['foresterHut', [1.5, 0, 12]],
  ['courierPost', [4.5, 0, 12]],
  ['townSquare', [8.5, 0, 17.5]],
]

/** One reference row per pack added after the first five, each beside a character for size. */
const PACK_ROWS: [ModelRef, Vec3][] = [
  // City Kit Industrial
  ['industrial/building-a', [13, 0, 1]],
  ['industrial/chimney-large', [18, 0, 1]],
  ['industrial/windmill', [21, 0, 1]],
  // Car Kit
  ['car/sedan', [12, 0, 5.5]],
  ['car/van', [14, 0, 5.5]],
  ['car/taxi', [16, 0, 5.5]],
  ['car/delivery', [18, 0, 5.5]],
  ['car/tractor', [20, 0, 5.5]],
  // Train Kit: the locomotive stands on four one-tile track pieces. (The longer "railroad-*"
  // pieces are modelled 1 unit below their pivot, so they need y = 1 to sit on the ground.)
  ['train/track', [12, 0, 9]],
  ['train/track', [12, 0, 10]],
  ['train/track', [12, 0, 11]],
  ['train/track', [12, 0, 12]],
  ['train/train-locomotive-a', [12, 0.15, 10.5]],
  ['train/train-electric-city-a', [15, 0, 10.5]],
  ['train/train-carriage-box', [18, 0, 10.5]],
  ['train/railroad-straight', [20, 1, 9]],
  // Coaster Kit, with a house to compare against. Stalls cover 2x2 tiles, so they sit on tile corners.
  ['coaster/stall-food', [11.5, 0, 15.5]],
  ['coaster/stall-drinks', [14.5, 0, 15.5]],
  ['coaster/stall-information', [17.5, 0, 15.5]],
  ['coaster/stall-toilets', [8.5, 0, 12.5]],
  ['coaster/bench', [19.5, 0, 15]],
  ['houseA', [22, 0, 15]],
  ['houseTwoStorey', [3, 0, 23]],
  // Furniture Kit (each should sit centred on its tile)
  ['furniture/table', [12, 0, 19]],
  ['furniture/chair', [14, 0, 19]],
  ['furniture/bedSingle', [16, 0, 19]],
  ['furniture/kitchenStove', [18, 0, 19]],
  ['furniture/kitchenBar', [19, 0, 19]],
  ['furniture/pottedPlant', [20, 0, 19]],
  // Food Kit
  ['food/bread', [12, 0, 22]],
  ['food/apple', [13, 0, 22]],
  ['food/pie', [14, 0, 22]],
  ['food/cake', [15, 0, 22]],
  ['food/pizza', [16, 0, 22]],
  ['food/fish', [17, 0, 22]],
  ['food/loaf-baguette', [18, 0, 22]],
  // Watercraft Kit
  ['watercraft/boat-fishing-small', [2, 0, 15]],
  ['watercraft/boat-row-small', [6, 0, 15]],
  // Commercial shopfront and Nature crops, at their existing scales
  ['commercial/building-a', [2, 0, 20]],
  ['nature/crop_carrot', [5, 0, 20]],
  ['nature/crop_pumpkin', [6.5, 0, 20]],
  ['nature/crops_wheatStageB', [8, 0, 20]],
]

const PACK_ROW_CHARACTERS: Vec3[] = [
  [22.5, 0, 3], [22, 0, 5.5], [22, 0, 10.5], [20, 0, 15], [22, 0, 19], [20, 0, 22], [8, 0, 15], [9.5, 0, 20],
]

/**
 * Decoration sets (task 7.1): six rows of three sets east of the reference grid, each row starting
 * with a cottage for scale. Open /?scene=lineup&x=40&z=14&vh=30 to see them.
 */
const SETS_X = 26
const SET_ROWS: { set: DecorSetId; x: number; z: number }[] = (Object.keys(DECOR_SETS) as DecorSetId[]).map((set, i) => ({
  set, x: SETS_X + 5 + (i % 3) * 8, z: 1.5 + Math.floor(i / 3) * 4.5,
}))

function DecorSets() {
  return (
    <>
      <TileGrid w={30} d={28} offset={[SETS_X, 0]} />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <Model key={r} id="houseH" position={[SETS_X + 1.5, 0, 1.5 + r * 4.5]} />
      ))}
      {SET_ROWS.map(({ set, x, z }) => {
        let cx = x
        return setPieces(set).map((id) => {
          const def = DECOR[id]!
          const [w, d] = rotatedSize('decor', 0, id)
          const pos: Vec3 = [cx + w / 2, 0, z - 0.5 + d / 2]
          cx += w + 0.4
          return (
            <group key={id} position={pos as unknown as THREE.Vector3Tuple}>
              <Model id={def.model as ModelRef} />
            </group>
          )
        })
      })}
      <IdleCharacter id="characterFemaleA" position={[SETS_X + 3.5, 0, 3]} />
    </>
  )
}

/** The three starter layouts (task 7.1), drawn in their own frame below the reference grid, square to the north. */
function StarterLayouts() {
  return (
    <>
      {STARTER_LAYOUTS.map((layout, k) => {
        const ox = k * 16
        const oz = 30
        return (
          <group key={layout.name} position={[ox, 0, oz]}>
            <TileGrid w={15} d={16} offset={[0, -3]} />
            <group position={[7.5, 0, -1.5]}>
              <BuildingVisual type="townSquare" variant={0} />
            </group>
            <LayoutPaths paths={layout.paths} />
            {layout.pieces.map((piece, i) => {
              const [w, d] = rotatedSize(piece.type, piece.rot)
              return (
                <group key={i} position={[piece.x + w / 2, 0, piece.z + d / 2]} rotation-y={rotToYaw(piece.rot)}>
                  <BuildingVisual type={piece.type} variant={i % 5} />
                </group>
              )
            })}
          </group>
        )
      })}
    </>
  )
}

/** A layout's paths, kerbed as in game, in the layout's frame from row -3 (the square at columns 6..8, rows -3..-1). */
function LayoutPaths({ paths }: { paths: [number, number][] }) {
  const { kerbs, w } = useMemo(() => {
    // Size the grid to the layout, so a wider or deeper layout never wraps onto the next row.
    const w = Math.max(15, ...paths.map(([x]) => x + 2))
    const h = Math.max(16, ...paths.map(([, z]) => z + 5))
    const on = new Set(paths.map(([x, z]) => (z + 3) * w + x))
    const square = (i: number) => i % w >= 6 && i % w <= 8 && Math.floor(i / w) < 3
    return { kerbs: pathKerbs(w, h, (i) => on.has(i), (i) => on.has(i) || square(i)), w }
  }, [paths])
  return (
    <group position={[0, 0, -3]}>
      <PathSurface kerbs={kerbs} w={w} />
    </group>
  )
}

/**
 * Path shapes for tuning the kerb by eye (connected-paths task 2.3): a straight, an L, a T, a crossing,
 * a 2-wide lane, a plaza, a path meeting the road and one meeting the square, then a `pathTile` model
 * for comparing colours. '#' path, 'R' road, 'Q' square.
 */
const PATH_SHAPES: string[][] = [
  ['#####'],
  ['#..', '#..', '###'],
  ['###', '.#.', '.#.'],
  ['.#.', '###', '.#.'],
  ['####', '####'],
  ['###', '###', '###'],
  ['RRRR', '.#..', '.##.'],
  ['QQQ', 'QQQ', 'QQQ', '###', '.#.'],
]
const PATH_ROW_Z = 48

function PathShapes() {
  const grid = useMemo(() => {
    const gap = 2
    const h = Math.max(...PATH_SHAPES.map((s) => s.length))
    const rows: string[][] = Array.from({ length: h }, () => [])
    const squares: number[] = []
    let x0 = 0
    for (const shape of PATH_SHAPES) {
      const sw = (shape[0] as string).length
      if (shape.some((r) => r.includes('Q'))) squares.push(x0)
      for (let z = 0; z < h; z++) for (let dx = 0; dx < sw + gap; dx++) (rows[z] as string[])[x0 + dx] = shape[z]?.[dx] ?? '.'
      x0 += sw + gap
    }
    const w = x0
    const cell = (i: number) => (rows[Math.floor(i / w)] as string[])[i % w]
    const kerbs = pathKerbs(w, h, (i) => cell(i) === '#', (i) => '#RQ'.includes(cell(i) ?? '.'))
    const road: [number, number][] = []
    rows.forEach((r, z) => r.forEach((c, x) => { if (c === 'R') road.push([x, z]) }))
    return { w, h, kerbs, road, squares }
  }, [])
  return (
    <group position={[0, 0, PATH_ROW_Z]}>
      <TileGrid w={grid.w + 3} d={grid.h} />
      <PathSurface kerbs={grid.kerbs} w={grid.w} />
      {grid.road.map(([x, z]) => (
        <mesh key={`r${x},${z}`} rotation-x={-Math.PI / 2} position={[x + 0.5, 0.006, z + 0.5]} receiveShadow>
          <planeGeometry args={[0.96, 0.96]} />
          <meshStandardMaterial color={PALETTE.road} roughness={0.95} />
        </mesh>
      ))}
      {grid.squares.map((x) => (
        <group key={x} position={[x + 1.5, 0, 1.5]}>
          <BuildingVisual type="townSquare" variant={0} />
        </group>
      ))}
      <Model id="pathTile" position={[grid.w + 1.5, 0, 1.5]} />
    </group>
  )
}

/** Change 2 visuals (visitors-and-chains task 6.1): open /?scene=lineup&x=15&z=75&vh=30. */
const CHAIN_Z = 70
const CHAIN_BUILDINGS: { type: BuildingType; x: number; z: number; growth?: number }[] = [
  { type: 'wheatField', x: 2, z: 2, growth: 0 },
  { type: 'wheatField', x: 6, z: 2, growth: 3 },
  { type: 'wheatField', x: 10, z: 2, growth: 12 },
  { type: 'orchard', x: 14, z: 2, growth: 0 },
  { type: 'orchard', x: 18, z: 2, growth: 6 },
  { type: 'orchard', x: 22, z: 2, growth: 12 },
  { type: 'bakery', x: 2, z: 7 },
  { type: 'craftWorkshop', x: 5.5, z: 7 },
  { type: 'familyHouse', x: 10, z: 7.5 },
  { type: 'warehouse', x: 16, z: 7.5 },
  { type: 'shuttleStop', x: 20, z: 7 },
  { type: 'trainStation', x: 4.5, z: 14.5 },
]
const CHAIN_ITEMS: ItemKind[] = ['wheat', 'bread', 'apple', 'applePie', 'lantern', 'flowerPot']

function ChainLineup() {
  return (
    <group position={[0, 0, CHAIN_Z]}>
      <TileGrid w={26} d={20} />
      {CHAIN_BUILDINGS.map((b, i) => {
        const [w, d] = rotatedSize(b.type, 0)
        return (
          <group key={i} position={[b.x + w / 2, 0, b.z + d / 2]}>
            <BuildingVisual type={b.type} variant={0} growth={b.growth} />
          </group>
        )
      })}
      {CHAIN_ITEMS.map((item, i) => (
        <group key={item} position={[12 + i * 1.2, 0, 14]}>
          <ItemVisual item={item} />
        </group>
      ))}
      {VISITOR_CHARACTERS.map((id, i) => (
        <IdleCharacter key={id} id={id} position={[12 + i * 1.1, 0, 16.5]} />
      ))}
      <IdleCharacter id="characterMaleD" position={[12 + VISITOR_CHARACTERS.length * 1.1, 0, 16.5]} />
    </group>
  )
}

export function LineupScene() {
  const params = new URLSearchParams(window.location.search)
  const target = useRef(new THREE.Vector3(Number(params.get('x') ?? 11.5), 0, Number(params.get('z') ?? 11.5)))
  const viewHeight = useRef(Number(params.get('vh') ?? 25))
  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]}>
      <color attach="background" args={['#bfe3f2']} />
      <IsoCamera target={target} viewHeight={viewHeight} />
      <hemisphereLight args={['#fff6e5', '#7ca86b', 1.4]} />
      <directionalLight
        position={[16, 28, 12]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-bias={-0.0005}
      />
      <Suspense fallback={null}>
        <TileGrid w={24} d={24} />
        {PACK_ROWS.map(([id, p]) => (
          <Model key={`${id}@${p.join()}`} id={id} position={p} />
        ))}
        {PACK_ROW_CHARACTERS.map((p) => (
          <IdleCharacter key={p.join()} id="characterMaleA" position={p} />
        ))}
        {MODEL_ROW.map(([id, p]) => (
          <Model key={id} id={id} position={p} />
        ))}
        <IdleCharacter id="characterFemaleA" position={[2.5, 0, 3.5]} />
        <IdleCharacter id="characterMaleA" position={[3.3, 0, 3.5]} />
        {COMPOSITE_ROW.map(([id, p]) => (
          <Composite key={id} id={id} position={p} />
        ))}
        <DecorSets />
        <StarterLayouts />
        <PathShapes />
        <ChainLineup />
      </Suspense>
    </Canvas>
  )
}
