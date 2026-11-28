import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { setMode } from '../game/modes'
import { ITEMS, type BuildingType, type ItemKind } from '../sim'
import { BUILD_MENU, BUILDINGS } from '../sim/buildings'
import { countItem } from '../sim/inventory'
import { goalTarget } from '../game/tracking'
import { decorDef } from '../sim/decor'
import { abilityLabel, hasAbility } from '../sim/tiers'
import { decorChoice, decorGroups, menuEntry, parseBuildChoice } from './buildModel'
import { itemIcon } from './icons'
import { Panel } from './kit/Panel'
import './build.css'

function costText(type: BuildingType): string {
  const def = BUILDINGS[type]
  if (def.decoration) return `Place from backpack (${ITEMS[def.decoration].name})`
  return (Object.entries(def.cost) as [ItemKind, number][]).map(([item, n]) => `${itemIcon(item)} ${n}`).join('  ')
}

/** Build-mode menu: buildable items with costs (locked ones shown as locked) and the tools. */
export function BuildMenu() {
  const session = useSession()
  const mode = useUi((u) => u.mode)
  const entries = useSimSelector((s) => BUILD_MENU.map((type) => menuEntry(s, type)), jsonEqual)
  const decoCounts = useSimSelector((s) => {
    const p = s.players[session.playerId]
    return p ? { bench: countItem(p.backpack, 'bench'), birdhouse: countItem(p.backpack, 'birdhouse'), fence: countItem(p.backpack, 'fence') } : {}
  }, jsonEqual)
  const sandbox = useSimSelector((s) => s.settings.everythingUnlocked)
  const groups = useSimSelector((s) => decorGroups(s), jsonEqual)
  const canPlant = useSimSelector((s) => hasAbility(s, 'plantingBrush'))
  // The tracked goal's build/tool target gets a mark in the menu (objective-tracking spec).
  const tracked = useUi((u) => u.tracked)
  const target = useSimSelector((s) => (tracked ? goalTarget(s, tracked, session.playerId) : null), jsonEqual)
  const markType = target?.kind === 'build' ? target.building : null
  const markTool = target?.kind === 'tool' ? target.tool : null
  const mark = (on: boolean) => (on ? ' tracked' : '')
  const tool = (label: string, active: boolean, onClick: () => void, hint?: string, toolKey?: string) => (
    <button type="button" className={`build-item${mark(markTool !== null && toolKey === markTool)}`} data-role={active ? 'info' : undefined} onClick={onClick}>
      <span>{label}</span>
      {hint && <span className="cost">{hint}</span>}
    </button>
  )
  return (
    <Panel open={mode.kind !== 'play'} className="build-menu" role="menu" aria-label="Build menu" title="Build">
      {entries.map(({ type, available, note }) => {
        const def = BUILDINGS[type]
        if (!available) {
          return (
            <button key={type} type="button" className="build-item locked" disabled>
              <span>{note === 'The town already has one' ? '' : '🔒 '}{def.name}</span>
              <span className="cost">{note}</span>
            </button>
          )
        }
        const have = def.decoration ? (decoCounts as Record<string, number>)[def.decoration] ?? 0 : null
        return (
          <button
            key={type}
            type="button"
            className={`build-item${mark(markType === type)}`}
            data-role={mode.kind === 'build' && mode.building === type ? 'info' : undefined}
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
      {tool('🟫 Paint path', mode.kind === 'paint' && mode.floor === 'path', () => setMode(session, { kind: 'paint', floor: 'path' }), `${itemIcon('stone')} 1 per tile · faster walking`, 'path')}
      {tool('🛣️ Paint road', mode.kind === 'paint' && mode.floor === 'road', () => setMode(session, { kind: 'paint', floor: 'road' }), `${itemIcon('stone')} 1 per tile · where visitors arrive`)}
      {tool('🌷 Paint flowerbed', mode.kind === 'paint' && mode.floor === 'flowerbed', () => setMode(session, { kind: 'paint', floor: 'flowerbed' }), `${itemIcon('plank')} 1 ${itemIcon('sapling')} 1 per tile`, 'flowerbed')}
      {tool('🧹 Remove', mode.kind === 'paint' && mode.floor === 'none', () => setMode(session, { kind: 'paint', floor: 'none' }), 'Paths, road, flowerbeds, decorations (refunded)')}
      {!sandbox && tool('🗺️ Buy land', mode.kind === 'land', () => setMode(session, { kind: 'land' }), undefined, 'land')}
      {canPlant ? (
        tool('🌱 Plant saplings', mode.kind === 'paint' && mode.floor === 'sapling', () => setMode(session, { kind: 'paint', floor: 'sapling' }), `Drag to plant · ${itemIcon('sapling')} 1 per tile`)
      ) : (
        <button type="button" className="build-item locked" disabled>
          <span>🔒 Plant saplings</span>
          <span className="cost">Unlocks at {abilityLabel('plantingBrush')}</span>
        </button>
      )}
      <h3>Decorations</h3>
      {groups.map((g) =>
        g.unlocked ? (
          <details key={g.set} className="decor-set">
            <summary>{g.name}</summary>
            {g.pieces.map((p) => {
              const choice = decorChoice(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`build-item${p.affordable ? '' : ' poor'}`}
                  data-role={mode.kind === 'build' && mode.building === choice ? 'info' : undefined}
                  onClick={() => setMode(session, { kind: 'build', building: choice, rot: mode.kind === 'build' ? mode.rot : 0 })}
                >
                  <span>{p.name}</span>
                  <span className="cost">{p.price} coins{p.affordable ? '' : ' · not enough coins'}</span>
                </button>
              )
            })}
          </details>
        ) : (
          <div key={g.set} className="decor-set locked">
            <span>🔒 {g.name}</span>
            <span className="cost">Unlocks at {g.unlockedBy}</span>
          </div>
        ),
      )}
    </Panel>
  )
}

function decorPrice(building: string): string {
  const { decor } = parseBuildChoice(building)
  const def = decor ? decorDef(decor) : undefined
  return def ? ` (${def.price} coins)` : ''
}

export function BuildHint() {
  const mode = useUi((u) => u.mode)
  if (mode.kind === 'play') return null
  const text =
    mode.kind === 'build' && mode.building
      ? `Click to place${decorPrice(mode.building)} · R rotate · WASD / right-drag to pan · B to finish`
      : mode.kind === 'move'
        ? mode.id ? 'Click to drop it · R rotate' : 'Click a building to move it'
        : mode.kind === 'paint'
          ? mode.floor === 'sapling' ? 'Drag over free grass to plant saplings' : 'Click or drag to paint'
          : 'Pick something to build · WASD / right-drag to pan · B to finish'
  return <div className="hint">{text}</div>
}
