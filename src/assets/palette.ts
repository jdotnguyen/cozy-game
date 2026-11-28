// Shared colour palette. Nature Kit and Furniture Kit ship named flat-colour materials whose
// original colours clash with the newer Kenney kits, so they are remapped to these values at
// load time. Values are tuned by eye in the lineup scene (?scene=lineup).

import type { PackId } from './catalog.generated'

export const PALETTE = {
  grass: '#7ccf6a',
  grassDark: '#5fb257',
  sand: '#ecd9a4',
  shallowWater: '#8fdcef',
  deepWater: '#4fb3df',
  path: '#d9b98a',
  /** Path slab and kerb, sampled from the Suburban colormap where `path-short` reads them. */
  pathSlab: '#747990',
  pathKerb: '#dc855e',
  road: '#cdbfa6',
  leafGreen: '#4fbf6b',
  leafDark: '#3c9f5e',
  leafFall: '#f2913d',
  wood: '#c98654',
  woodDark: '#a0623a',
  bark: '#8b5b3b',
  barkDark: '#6e4630',
  woodInner: '#ebc392',
  birch: '#f1e9da',
  stone: '#bcc2d3',
  stoneDark: '#8f97ad',
  dirt: '#c98a5d',
  dirtDark: '#a86c47',
  white: '#f7f4ee',
  red: '#f06262',
  redDark: '#c84b4b',
  yellow: '#f9d65e',
  purple: '#a97fe2',
  tan: '#e5c59c',
  corn: '#f4cf57',
  blue: '#6aa6e8',
  metalLight: '#e4e8f2',
  metalDark: '#5c6378',
} as const

/** Nature Kit material name -> palette colour. Every material used by an imported Nature model must appear here (tested). */
export const NATURE_MATERIAL_REMAP: Record<string, string> = {
  _defaultMat: PALETTE.white,
  grass: PALETTE.grass,
  leafsGreen: PALETTE.leafGreen,
  leafsDark: PALETTE.leafDark,
  leafsFall: PALETTE.leafFall,
  wood: PALETTE.wood,
  woodDark: PALETTE.woodDark,
  woodBark: PALETTE.bark,
  woodBarkDark: PALETTE.barkDark,
  woodInner: PALETTE.woodInner,
  woodBirch: PALETTE.birch,
  stone: PALETTE.stone,
  stoneDark: PALETTE.stoneDark,
  dirt: PALETTE.dirt,
  dirtDark: PALETTE.dirtDark,
  water: PALETTE.shallowWater,
  corn: PALETTE.corn,
  colorPurple: PALETTE.purple,
  colorWhite: PALETTE.white,
  colorRed: PALETTE.red,
  colorRedDark: PALETTE.redDark,
  colorYellow: PALETTE.yellow,
  colorTan: PALETTE.tan,
}

/** Furniture Kit material name -> palette colour. Every material used by an imported Furniture model must appear here (tested). */
export const FURNITURE_MATERIAL_REMAP: Record<string, string> = {
  _defaultMat: PALETTE.white,
  wood: PALETTE.wood,
  woodDark: PALETTE.woodDark,
  metal: PALETTE.stone,
  metalLight: PALETTE.metalLight,
  metalMedium: PALETTE.stoneDark,
  metalDark: PALETTE.metalDark,
  glass: PALETTE.shallowWater, // stays see-through: only the colour is replaced
  carpet: PALETTE.red,
  carpetDarker: PALETTE.redDark,
  carpetWhite: PALETTE.white,
  carpetBlue: PALETTE.blue,
  fur: PALETTE.bark,
  plant: PALETTE.leafGreen,
  lamp: PALETTE.yellow,
}

/** The remap table for each pack whose materials are recoloured. */
export const PACK_REMAPS: Partial<Record<PackId, Record<string, string>>> = {
  nature: NATURE_MATERIAL_REMAP,
  furniture: FURNITURE_MATERIAL_REMAP,
}
