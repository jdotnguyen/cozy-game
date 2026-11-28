import { BUILDINGS } from '../sim/buildings'
import { tileInFront } from '../sim/features/trees'
import { abilityLabel, hasAbility } from '../sim/tiers'
import type { BuildingEntity } from '../sim/types'
import { occupantAt } from '../sim/world'
import type { Session, ToolMode } from './session'
import { tipAction } from './tips'

/**
 * Switch tool mode. Leaving play mode detaches the camera for panning (camera spec); returning to
 * play clears the pan focus so the camera glides back to the player.
 */
export function setMode(session: Session, mode: ToolMode): void {
  const wasPlay = session.ui.mode.kind === 'play'
  if (mode.kind === 'play') {
    hoveredBuilding = null
    session.view.pan = null
    session.view.panInput = { x: 0, y: 0 }
  } else if (wasPlay) {
    session.view.pan = { ...session.view.target }
    // stop walking when entering build mode
    session.send({ type: 'setMoveInput', x: 0, y: 0 })
  }
  session.setUi({ mode, panel: null })
  if (wasPlay && mode.kind !== 'play') tipAction(session, 'buildOpened')
}

export function toggleBuild(session: Session): void {
  setMode(session, session.ui.mode.kind === 'play' ? { kind: 'build', building: null, rot: 0 } : { kind: 'play' })
}

export function rotateTool(session: Session): void {
  const m = session.ui.mode
  if (m.kind === 'build' || m.kind === 'move') setMode(session, { ...m, rot: (((m.rot + 1) % 4) as 0 | 1 | 2 | 3) })
}

/** The building under the pointer while in build mode (set by BuildTools); C copies it before the faced one. */
let hoveredBuilding: string | null = null
export const setHoveredBuilding = (id: string | null): void => { hoveredBuilding = id }

/** The building in front of the mayor (the tile they face), if any. */
export function facedBuilding(session: Session): BuildingEntity | null {
  const s = session.state()
  const p = s.players[session.playerId]
  if (!p) return null
  const [x, z] = tileInFront(p)
  const e = occupantAt(s, x, z)
  return e && e.kind === 'building' ? e : null
}

/**
 * Culture tier 2 (C): enter build mode placing the same building as the one hovered (`targetId`) or
 * faced, at its rotation; a decoration copies its piece. Placement is the normal command.
 */
export function copyBuilding(session: Session, targetId?: string): boolean {
  const s = session.state()
  if (!hasAbility(s, 'copyBuilding')) {
    session.notify(`Copying buildings unlocks at ${abilityLabel('copyBuilding')}`)
    return false
  }
  const hovered = s.entities[targetId ?? hoveredBuilding ?? '']
  const b = hovered && hovered.kind === 'building' ? hovered : facedBuilding(session)
  if (!b || (BUILDINGS[b.type].unlock === 'never' && b.type !== 'decor')) return false // not the Town Square
  const building = b.type === 'decor' ? `decor:${b.decor ?? ''}` : b.type
  setMode(session, { kind: 'build', building, rot: b.rot })
  return true
}

/**
 * Show or hide the Notebook. The host's choice is the town's setting; a guest's is personal to
 * their screen (mayor-notebook spec, Guests hide the Notebook for themselves).
 */
export function setNotebookOpen(session: Session, open: boolean): void {
  session.setUi({ notebookOpen: open })
  if (session.mode !== 'guest') session.send({ type: 'setNotebookHidden', hidden: !open })
}
