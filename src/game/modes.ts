import type { Session, ToolMode } from './session'

/**
 * Switch tool mode. Leaving play mode detaches the camera for panning (camera spec); returning to
 * play clears the pan focus so the camera glides back to the player.
 */
export function setMode(session: Session, mode: ToolMode): void {
  const wasPlay = session.ui.mode.kind === 'play'
  if (mode.kind === 'play') {
    session.view.pan = null
    session.view.panInput = { x: 0, y: 0 }
  } else if (wasPlay) {
    session.view.pan = { ...session.view.target }
    // stop walking when entering build mode
    session.send({ type: 'setMoveInput', x: 0, y: 0 })
  }
  session.setUi({ mode, panel: null })
}

export function toggleBuild(session: Session): void {
  setMode(session, session.ui.mode.kind === 'play' ? { kind: 'build', building: null, rot: 0 } : { kind: 'play' })
}

export function rotateTool(session: Session): void {
  const m = session.ui.mode
  if (m.kind === 'build' || m.kind === 'move') setMode(session, { ...m, rot: (((m.rot + 1) % 4) as 0 | 1 | 2 | 3) })
}
