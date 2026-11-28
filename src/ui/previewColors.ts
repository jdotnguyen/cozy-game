import { PALETTE } from '../assets/palette'
import { Floor } from '../sim'

/** Colour a laid floor tile takes in the map preview, or null when the tile has no floor. */
export function floorPreviewColor(floor: number): string | null {
  if (floor === Floor.Road) return PALETTE.road
  if (floor === Floor.Path) return PALETTE.path
  if (floor === Floor.Flowerbed) return PALETTE.yellow
  return null
}

export const BUILDING_PREVIEW_COLOR = PALETTE.redDark
