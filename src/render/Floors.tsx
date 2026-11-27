import { useMemo } from 'react'
import type { ModelId } from '../assets/manifest'
import { useSimSelector } from '../game/hooks'
import { Floor } from '../sim'
import { tileHash } from '../sim/noise'
import { InstancedModel, type InstanceXform } from './InstancedModel'

const BED_FLOWERS: ModelId[] = ['flowerRed', 'flowerYellow', 'flowerPurple']

/** Painted paths and flowerbeds, drawn as instanced tiles (design.md, Decision 6). */
export function Floors() {
  const key = useSimSelector((s) => s.navVersion)
  const floor = useSimSelector((s) => s.map.floor)
  const w = useSimSelector((s) => s.map.w)
  const groups = useMemo(() => {
    const g: Partial<Record<ModelId, InstanceXform[]>> = {}
    const add = (id: ModelId, x: InstanceXform) => (g[id] ??= []).push(x)
    floor.forEach((f, i) => {
      if (f === Floor.None) return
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
      {(Object.entries(groups) as [ModelId, InstanceXform[]][]).map(([id, items]) => (
        <InstancedModel key={id} id={id} items={items} castShadow={id === 'planter'} />
      ))}
    </>
  )
}
