import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { setMode } from '../game/modes'
import { ITEMS, type BuildingType, type ItemKind } from '../sim'
import { BUILD_MENU, BUILDINGS } from '../sim/buildings'
import { countItem } from '../sim/inventory'
import { itemIcon } from './icons'

function costText(type: BuildingType): string {
  const def = BUILDINGS[type]
  if (def.decoration) return `Place from backpack (${ITEMS[def.decoration].name})`
  return (Object.entries(def.cost) as [ItemKind, number][]).map(([item, n]) => `${itemIcon(item)} ${n}`).join('  ')
}

/** Build-mode menu: buildable items with costs (locked ones shown as locked) and the tools. */
export function BuildMenu() {
  const session = useSession()
  const mode = useUi((u) => u.mode)
  const unlocked = useSimSelector((s) => s.unlockedBuildings, jsonEqual)
  const decoCounts = useSimSelector((s) => {
    const p = s.players[session.playerId]
    return p ? { bench: countItem(p.backpack, 'bench'), birdhouse: countItem(p.backpack, 'birdhouse'), fence: countItem(p.backpack, 'fence') } : {}
  }, jsonEqual)
  const sandbox = useSimSelector((s) => s.settings.everythingUnlocked)
  if (mode.kind === 'play') return null
  const tool = (label: string, active: boolean, onClick: () => void, hint?: string) => (
    <button type="button" className={`build-item ${active ? 'on' : ''}`} onClick={onClick}>
      <span>{label}</span>
      {hint && <span className="cost">{hint}</span>}
    </button>
  )
  return (
    <div className="build-menu" role="menu" aria-label="Build menu">
      <h3>Build</h3>
      {BUILD_MENU.map((type) => {
        const def = BUILDINGS[type]
        const isUnlocked = unlocked.includes(type)
        if (!isUnlocked) {
          return (
            <button key={type} type="button" className="build-item locked" disabled>
              <span>🔒 {def.name}</span>
              <span className="cost">Locked</span>
            </button>
          )
        }
        const have = def.decoration ? (decoCounts as Record<string, number>)[def.decoration] ?? 0 : null
        return (
          <button
            key={type}
            type="button"
            className={`build-item ${mode.kind === 'build' && mode.building === type ? 'on' : ''}`}
            onClick={() => setMode(session, { kind: 'build', building: type, rot: mode.kind === 'build' ? mode.rot : 0 })}
          >
            <span>
              {def.name}
              {have !== null ? ` ×${have}` : ''}
            </span>
            <span className="cost">{costText(type)}</span>
          </button>
        )
      })}
      <h3>Tools</h3>
      {tool('✋ Move building', mode.kind === 'move', () => setMode(session, { kind: 'move', id: null, rot: 0 }), 'Click a building, then click where it goes')}
      {tool('🟫 Paint path', mode.kind === 'paint' && mode.floor === 'path', () => setMode(session, { kind: 'paint', floor: 'path' }), `${itemIcon('stone')} 1 per tile · faster walking`)}
      {tool('🛣️ Paint road', mode.kind === 'paint' && mode.floor === 'road', () => setMode(session, { kind: 'paint', floor: 'road' }), `${itemIcon('stone')} 1 per tile · where visitors arrive`)}
      {tool('🌷 Paint flowerbed', mode.kind === 'paint' && mode.floor === 'flowerbed', () => setMode(session, { kind: 'paint', floor: 'flowerbed' }), `${itemIcon('plank')} 1 ${itemIcon('sapling')} 1 per tile`)}
      {tool('🧹 Remove', mode.kind === 'paint' && mode.floor === 'none', () => setMode(session, { kind: 'paint', floor: 'none' }), 'Paths, road, flowerbeds, decorations (refunded)')}
      {!sandbox && tool('🗺️ Buy land', mode.kind === 'land', () => setMode(session, { kind: 'land' }))}
    </div>
  )
}

export function BuildHint() {
  const mode = useUi((u) => u.mode)
  if (mode.kind === 'play') return null
  const text =
    mode.kind === 'build' && mode.building
      ? 'Click to place · R rotate · WASD / right-drag to pan · B to finish'
      : mode.kind === 'move'
        ? mode.id ? 'Click to drop it · R rotate' : 'Click a building to move it'
        : mode.kind === 'paint'
          ? 'Click or drag to paint'
          : 'Pick something to build · WASD / right-drag to pan · B to finish'
  return <div className="hint">{text}</div>
}
