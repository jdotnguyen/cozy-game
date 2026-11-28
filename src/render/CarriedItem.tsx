import { useFrame } from '@react-three/fiber'
import { useState } from 'react'
import type { ModelId } from '../assets/manifest'
import type { ItemKind } from '../sim'
import { Composite, Model } from './models'

export const ITEM_MODEL: Record<ItemKind, { model?: ModelId; composite?: 'bench' | 'birdhouse' | 'fenceSection'; scale: number; y?: number }> = {
  log: { model: 'itemWood', scale: 1.2 },
  plank: { model: 'itemPlanks', scale: 0.55 },
  stone: { model: 'itemStone', scale: 1 },
  sawdust: { model: 'itemBucket', scale: 0.8 },
  sapling: { model: 'bushSmall', scale: 1 },
  bench: { composite: 'bench', scale: 0.45 },
  birdhouse: { composite: 'birdhouse', scale: 0.35, y: -0.2 },
  fence: { composite: 'fenceSection', scale: 0.45 },
  // Placeholders until task 6.1 (visitors-and-chains) picks Food Kit and Nature Kit models.
  wheat: { model: 'bushSmall', scale: 0.8 },
  bread: { model: 'itemBucket', scale: 0.6 },
  apple: { model: 'itemStone', scale: 0.6 },
  applePie: { model: 'itemBucket', scale: 0.6 },
  lantern: { model: 'itemBucket', scale: 0.6 },
  flowerPot: { model: 'bushSmall', scale: 0.8 },
}

export function ItemVisual({ item }: { item: ItemKind }) {
  const v = ITEM_MODEL[item]
  if (v.composite) return <group scale={v.scale} position={[0, v.y ?? 0, 0]}><Composite id={v.composite} /></group>
  return v.model ? <Model id={v.model} scale={v.scale} /> : null
}

/** Shows the item a character is carrying; re-renders only when the item changes. */
export function CarriedItem({ read }: { read: () => ItemKind | null }) {
  const [item, setItem] = useState<ItemKind | null>(null)
  useFrame(() => {
    const next = read()
    if (next !== item) setItem(next)
  })
  return item ? <ItemVisual item={item} /> : null
}
