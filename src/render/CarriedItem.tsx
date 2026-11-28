import { useFrame } from '@react-three/fiber'
import { useState } from 'react'
import type { ModelRef } from '../assets/manifest'
import type { ItemKind } from '../sim'
import { Composite, Model } from './models'

export const ITEM_MODEL: Record<ItemKind, { model?: ModelRef; composite?: 'bench' | 'birdhouse' | 'fenceSection' | 'flowerPotItem'; scale: number; y?: number }> = {
  log: { model: 'itemWood', scale: 1.2 },
  plank: { model: 'itemPlanks', scale: 0.55 },
  stone: { model: 'itemStone', scale: 1 },
  sawdust: { model: 'itemBucket', scale: 0.8 },
  sapling: { model: 'bushSmall', scale: 1 },
  bench: { composite: 'bench', scale: 0.45 },
  birdhouse: { composite: 'birdhouse', scale: 0.35, y: -0.2 },
  fence: { composite: 'fenceSection', scale: 0.45 },
  // Food Kit models are tiny (pack scale 0.4), so they are scaled up to read in a carrier's hands.
  wheat: { model: 'nature/crops_wheatStageB', scale: 0.4 },
  bread: { model: 'food/loaf', scale: 2 },
  apple: { model: 'food/apple', scale: 3 },
  applePie: { model: 'food/pie', scale: 1.2 },
  lantern: { model: 'furniture/lampRoundTable', scale: 1.4 },
  flowerPot: { composite: 'flowerPotItem', scale: 0.55 },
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
