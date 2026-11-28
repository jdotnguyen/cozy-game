import { useEffect, useRef } from 'react'
import { PALETTE } from '../assets/palette'
import { Terrain, type GameState } from '../sim'
import { BUILDING_PREVIEW_COLOR, floorPreviewColor } from './previewColors'

const TERRAIN_COLORS: Record<number, string> = {
  [Terrain.Grass]: PALETTE.grass,
  [Terrain.Meadow]: '#94d873',
  [Terrain.Sand]: PALETTE.sand,
  [Terrain.Water]: PALETTE.deepWater,
}

/** Top-down 2D render of a generated map (design.md, Decision 10: cheap to redraw on reroll). */
export function MapPreview({ state, size = 288 }: { state: GameState; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const { w, h, terrain } = state.map
    const px = size / w
    ctx.clearRect(0, 0, size, size)
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        ctx.fillStyle = TERRAIN_COLORS[terrain[z * w + x] as number] ?? PALETTE.grass
        ctx.fillRect(x * px, z * px, Math.ceil(px), Math.ceil(px))
      }
    }
    const { floor } = state.map
    for (let i = 0; i < floor.length; i++) {
      const color = floorPreviewColor(floor[i] as number)
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect((i % w) * px, Math.floor(i / w) * px, Math.ceil(px), Math.ceil(px))
    }
    for (const e of Object.values(state.entities)) {
      if (e.kind === 'building') {
        ctx.fillStyle = BUILDING_PREVIEW_COLOR
        ctx.fillRect(e.x * px, e.z * px, Math.ceil(e.w * px), Math.ceil(e.d * px))
        continue
      }
      if (e.kind === 'tree') ctx.fillStyle = PALETTE.leafDark
      else if (e.kind === 'rock') ctx.fillStyle = PALETTE.stoneDark
      else continue
      ctx.fillRect(e.x * px, e.z * px, Math.ceil(px), Math.ceil(px))
    }
    // Owned land outline
    const { cols, areaSize, owned } = state.land
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 2
    ctx.setLineDash([4, 3])
    for (let a = 0; a < owned.length; a++) {
      if (!owned[a]) continue
      const ax = (a % cols) * areaSize * px
      const az = Math.floor(a / cols) * areaSize * px
      const edge = (nx: number, nz: number) => nx < 0 || nz < 0 || nx >= cols || nz >= cols || !owned[nz * cols + nx]
      const cx = a % cols
      const cz = Math.floor(a / cols)
      const len = areaSize * px
      ctx.beginPath()
      if (edge(cx, cz - 1)) { ctx.moveTo(ax, az); ctx.lineTo(ax + len, az) }
      if (edge(cx, cz + 1)) { ctx.moveTo(ax, az + len); ctx.lineTo(ax + len, az + len) }
      if (edge(cx - 1, cz)) { ctx.moveTo(ax, az); ctx.lineTo(ax, az + len) }
      if (edge(cx + 1, cz)) { ctx.moveTo(ax + len, az); ctx.lineTo(ax + len, az + len) }
      ctx.stroke()
    }
    ctx.setLineDash([])
    // Spawn marker
    ctx.fillStyle = '#ff6b8a'
    ctx.beginPath()
    ctx.arc((state.map.spawnX + 0.5) * px, (state.map.spawnZ + 0.5) * px, Math.max(3, px * 1.5), 0, Math.PI * 2)
    ctx.fill()
  }, [state, size])
  return <canvas ref={ref} width={size} height={size} className="map-preview" aria-label="Map preview" />
}
