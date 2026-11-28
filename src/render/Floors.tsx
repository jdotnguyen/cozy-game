import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PALETTE } from '../assets/palette'
import type { ModelId } from '../assets/manifest'
import { useSimSelector } from '../game/hooks'
import { Floor } from '../sim'
import { tileHash } from '../sim/noise'
import { InstancedModel, type InstanceXform } from './InstancedModel'

const BED_FLOWERS: ModelId[] = ['flowerRed', 'flowerYellow', 'flowerPurple']

/** Painted paths and flowerbeds, drawn as instanced tiles (design.md, Decision 6). Road tiles are ground-coloured. */
export function Floors() {
  const key = useSimSelector((s) => s.navVersion)
  const floor = useSimSelector((s) => s.map.floor)
  const w = useSimSelector((s) => s.map.w)
  const groups = useMemo(() => {
    const g: Partial<Record<ModelId, InstanceXform[]>> = {}
    const add = (id: ModelId, x: InstanceXform) => (g[id] ??= []).push(x)
    floor.forEach((f, i) => {
      if (f === Floor.None || f === Floor.Road) return // the road is drawn in the ground's colours
      const x = i % w
      const z = (i - x) / w
      if (f === Floor.Path) {
        const yaw = Math.floor(tileHash(3, x, z) * 4) * (Math.PI / 2)
        add(tileHash(9, x, z) < 0.25 ? 'pathTile' : 'pathStones', { x: x + 0.5, z: z + 0.5, yaw, y: 0.005 })
      } else {
        add('planter', { x: x + 0.5, z: z + 0.5, s: 1.05 })
        BED_FLOWERS.forEach((m, k) => add(m, { x: x + 0.25 + k * 0.25, z: z + 0.5 + (k === 1 ? 0.05 : -0.03), y: 0.3, s: 0.7, yaw: tileHash(k, x, z) * 6 }))
      }
    })
    return g
  }, [key, floor, w])
  return (
    <>
      <RoadTiles />
      {(Object.entries(groups) as [ModelId, InstanceXform[]][]).map(([id, items]) => (
        <InstancedModel key={id} id={id} items={items} castShadow={id === 'planter'} />
      ))}
    </>
  )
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
