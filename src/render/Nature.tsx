import { useMemo } from 'react'
import type { ModelId } from '../assets/manifest'
import { jsonEqual, useSimSelector } from '../game/hooks'
import { Terrain } from '../sim'
import { hashString } from '../sim/rng'
import { tileHash } from '../sim/noise'
import { InstancedModel, type InstanceXform } from './InstancedModel'

type Groups = Partial<Record<ModelId, InstanceXform[]>>

const push = (g: Groups, id: ModelId, x: InstanceXform) => (g[id] ??= []).push(x)

/** Trees, stumps, saplings and rocks from sim entities, drawn instanced. */
export function TreesAndRocks() {
  const groups = useSimSelector((s) => {
    const g: Groups = {}
    for (const e of Object.values(s.entities)) {
      if (e.kind === 'tree') {
        const yaw = (tileHash(7, e.x, e.z) - 0.5) * 1.2
        const jx = (tileHash(11, e.x, e.z) - 0.5) * 0.25
        const jz = (tileHash(13, e.x, e.z) - 0.5) * 0.25
        const base = { x: e.x + 0.5 + jx, z: e.z + 0.5 + jz, yaw }
        if (e.stage === 'tree') push(g, e.variant === 1 ? 'treeTall' : 'tree', { ...base, s: 0.9 + tileHash(17, e.x, e.z) * 0.2 })
        else if (e.stage === 'stump') push(g, 'stump', base)
        else {
          // sapling grows from small to full size
          const grown = e.growTotal > 0 ? 1 - e.grow / e.growTotal : 1
          push(g, 'tree', { ...base, s: 0.25 + 0.45 * Math.min(1, grown * 1.25) })
        }
      } else if (e.kind === 'rock') {
        push(g, (['rockA', 'rockB', 'rockC'] as const)[e.variant % 3] as ModelId, { x: e.x + 0.5, z: e.z + 0.5, yaw: tileHash(5, e.x, e.z) * 6.28 })
      }
    }
    // quantise sapling growth so the selector does not change every tick
    for (const list of Object.values(g)) for (const it of list ?? []) if (it.s) it.s = Math.round(it.s * 20) / 20
    return g
  }, jsonEqual)
  return (
    <>
      {(Object.entries(groups) as [ModelId, InstanceXform[]][]).map(([id, items]) => (
        <InstancedModel key={id} id={id} items={items} />
      ))}
    </>
  )
}

const FLOWERS: ModelId[] = ['flowerRed', 'flowerYellow', 'flowerPurple', 'flowerRedB', 'flowerYellowB', 'flowerPurpleB']

/** Cosmetic scatter (flowers on meadows, grass tufts, lilies), derived from the seed: no sim state. */
export function Scatter() {
  const seed = useSimSelector((s) => s.settings.seed)
  const key = useSimSelector((s) => s.navVersion)
  const state = useSimSelector((s) => s)
  const groups = useMemo(() => {
    const g: Groups = {}
    const h = hashString(seed)
    const { w, terrain, occupant, floor } = state.map
    for (let z = 0; z < state.map.h; z++) {
      for (let x = 0; x < w; x++) {
        const i = z * w + x
        if (occupant[i] || floor[i]) continue
        const t = terrain[i]
        const r = tileHash(h, x, z)
        const jx = x + 0.2 + tileHash(h + 1, x, z) * 0.6
        const jz = z + 0.2 + tileHash(h + 2, x, z) * 0.6
        const yaw = tileHash(h + 3, x, z) * 6.28
        if (t === Terrain.Meadow && r < 0.22) push(g, FLOWERS[Math.floor(tileHash(h + 4, x, z) * FLOWERS.length)] as ModelId, { x: jx, z: jz, yaw })
        else if (t === Terrain.Grass && r < 0.05) push(g, 'grassTuft', { x: jx, z: jz, yaw })
        else if (t === Terrain.Grass && r < 0.065) push(g, 'bushSmall', { x: jx, z: jz, yaw })
        else if (t === Terrain.Water && r < 0.025) push(g, 'lilySmall', { x: jx, z: jz, y: -0.1, yaw })
      }
    }
    return g

  }, [seed, key])
  return (
    <>
      {(Object.entries(groups) as [ModelId, InstanceXform[]][]).map(([id, items]) => (
        <InstancedModel key={id} id={id} items={items} castShadow={false} />
      ))}
    </>
  )
}
