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
}

export function itemIcon(item: ItemKind): string {
  return ICONS[item]
}
