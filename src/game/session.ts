// A running game: the sim, its fixed-tick runner, and UI-only state (build mode, panels).
// UI-only state never affects the simulation; it only decides which commands to send.
import { createSim, LOCAL_PLAYER, type Command, type GameState, type Sim, type SimEvent } from '../sim'
import { createRunner, type Runner } from '../sim/runner'

/** Commands applied straight away while the game is paused (the Settings page). */
const APPLY_WHILE_PAUSED = new Set<Command['type']>(['setTownSetting'])

export type ToolMode =
  | { kind: 'play' }
  /** `building` is a BuildingType, or `decor:<DecorId>` for a decoration piece. */
  | { kind: 'build'; building: string | null; rot: 0 | 1 | 2 | 3 }
  | { kind: 'move'; id: string | null; rot: 0 | 1 | 2 | 3 }
  | { kind: 'paint'; floor: 'path' | 'flowerbed' | 'road' | 'none' | 'sapling' }
  | { kind: 'land' }

export interface UiState {
  mode: ToolMode
  /** Entity whose in-world panel is open. */
  panel: string | null
  /** The open panel was opened from afar (manage from anywhere), so walking away keeps it open. */
  panelAnywhere: boolean
  paused: boolean
  /** The Settings page is open (over the pause menu). */
  settingsOpen: boolean
  notebookOpen: boolean
  /** The town jobs board is open (J). */
  jobsOpen: boolean
  notices: { id: number; text: string; at: number }[]
  /** The Notebook goal tracked in the world (objective-tracking spec). Personal, never saved. */
  tracked: string | null
  /** The Town panel with the six bars (T or the level badge). */
  townOpen: boolean
  /** Which Notebook tab is showing. */
  notebookTab: 'goals' | 'guide'
}

/** A command without the player id (the session fills in the local player). */
export type LocalCommand = Command extends infer C ? (C extends { playerId: string } ? Omit<C, 'playerId'> & { playerId?: string } : never) : never

/** Render-side view state shared between the scene, camera and UI (never saved). */
export interface ViewState {
  /** Interpolated local avatar position this frame. */
  avatar: { x: number; z: number } | null
  /** Where the camera is centred this frame. */
  target: { x: number; z: number }
  /** Current zoom (world units visible vertically). */
  viewHeight: number
  /** Build-mode pan focus; null = follow the player. */
  pan: { x: number; z: number } | null
  /** Screen-space pan input from WASD while in build mode. */
  panInput: { x: number; y: number }
}

export interface Session {
  sim: Sim
  runner: Runner
  playerId: string
  view: ViewState
  /** Interpolation alpha between the previous and current tick, updated each frame. */
  alpha: number
  ui: UiState
  send(cmd: LocalCommand): void
  setUi(patch: Partial<UiState>): void
  /** Show a short local notice (as the sim's notices are shown). */
  notify(text: string): void
  subscribeUi(fn: () => void): () => void
  /** Events from the sim, fanned out to audio/effects/notices each frame. */
  onEvents(fn: (events: SimEvent[]) => void): () => void
  pumpEvents(): void
  state(): GameState
}

export function createSession(state: GameState): Session {
  const sim = createSim(state)
  const runner = createRunner(sim)
  const uiListeners = new Set<() => void>()
  const eventListeners = new Set<(e: SimEvent[]) => void>()
  let noticeId = 1

  const session: Session = {
    sim,
    runner,
    playerId: LOCAL_PLAYER,
    view: { avatar: null, target: { x: state.map.spawnX + 0.5, z: state.map.spawnZ + 0.5 }, viewHeight: 14, pan: null, panInput: { x: 0, y: 0 } },
    alpha: 0,
    ui: { mode: { kind: 'play' }, panel: null, panelAnywhere: false, paused: false, settingsOpen: false, notebookOpen: !state.settings.notebookHidden, jobsOpen: false, notices: [],
      tracked: null, townOpen: false, notebookTab: 'goals' },
    send(cmd) {
      sim.submit({ ...cmd, playerId: cmd.playerId ?? LOCAL_PLAYER } as Command)
      if (runner.paused && APPLY_WHILE_PAUSED.has(cmd.type)) sim.flush() // the Settings page, without advancing time
    },
    setUi(patch) {
      session.ui = { ...session.ui, ...patch }
      // Any other way of opening or closing a panel makes it an ordinary, nearby one.
      if ('panel' in patch && !('panelAnywhere' in patch)) session.ui = { ...session.ui, panelAnywhere: false }
      if ('paused' in patch) {
        runner.paused = !!patch.paused
        if (!patch.paused) session.ui = { ...session.ui, settingsOpen: false }
      }
      for (const l of uiListeners) l()
    },
    notify(text) {
      session.setUi({ notices: [...session.ui.notices, { id: noticeId++, text, at: performance.now() }].slice(-4) })
    },
    subscribeUi(fn) {
      uiListeners.add(fn)
      return () => uiListeners.delete(fn)
    },
    onEvents(fn) {
      eventListeners.add(fn)
      return () => eventListeners.delete(fn)
    },
    pumpEvents() {
      const events = sim.drainEvents()
      if (!events.length) return
      const notices = events.flatMap((e) => {
        if (e.type === 'rejected' && e.playerId === LOCAL_PLAYER) return [e.reason]
        if (e.type === 'notice' && (e.playerId === null || e.playerId === LOCAL_PLAYER)) return [e.text]
        return []
      })
      for (const e of events) if (e.type === 'openPanel' && e.playerId === LOCAL_PLAYER) session.setUi({ panel: e.targetId })
      if (notices.length) {
        const now = performance.now()
        session.setUi({ notices: [...session.ui.notices, ...notices.map((text) => ({ id: noticeId++, text, at: now }))].slice(-4) })
      }
      for (const l of eventListeners) l(events)
    },
    state() {
      return sim.getState()
    },
  }
  return session
}
