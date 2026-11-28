import type { ItemKind } from '../sim'

const ICONS: Record<ItemKind, string> = {
  log: '🪵',
  plank: '🟫',
  sawdust: '🪣',
  sapling: '🌱',
  stone: '🪨',
  bench: '🪑',
  birdhouse: '🏠',
  fence: '🚧',
  wheat: '🌾',
  bread: '🍞',
  apple: '🍎',
  applePie: '🥧',
  lantern: '🏮',
  flowerPot: '🪴',
}

export function itemIcon(item: ItemKind): string {
  return ICONS[item]
}
