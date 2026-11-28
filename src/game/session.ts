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
  /** The Invite friends panel is showing. */
  inviteOpen: boolean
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

/** A player colour, from the UI role faces (player-presence spec). */
export type PlayerColour = 'reward' | 'info' | 'danger' | 'go'

export interface RosterEntry {
  id: string
  name: string
  colour: PlayerColour
}

/**
 * The co-op link a session has while a room is open (host) or while joined (guest). The session
 * only needs to know who is here; src/net implements the rest (online-coop design, Decision 6).
 */
export interface NetLink {
  role: 'host' | 'guest'
  /** The room code (host only). */
  code: string | null
  /** Everyone in town, host first. */
  roster(): RosterEntry[]
  subscribe(fn: () => void): () => void
  /** Host only: remove a guest from the room. */
  removeGuest?(playerId: string): void
  /** Host: stop inviting. Guest: leave town. */
  close(): void
}

export type SessionMode = 'solo' | 'host' | 'guest'

export interface SessionOptions {
  /** A guest's mirror of the host's town, standing in for the local sim and runner. */
  sim?: Sim
  runner?: Runner
  playerId?: string
  mode?: SessionMode
}

export interface Session {
  sim: Sim
  runner: Runner
  playerId: string
  /** Solo, hosting a room, or a guest in someone else's town. */
  mode: SessionMode
  net: NetLink | null
  /** Attach or detach the co-op link (sets mode for a host; a guest is always a guest). */
  setNet(link: NetLink | null): void
  /** Other players are connected, so the town must not pause (online-coop spec). */
  shared(): boolean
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

export function createSession(state: GameState, opts: SessionOptions = {}): Session {
  const sim = opts.sim ?? createSim(state)
  const runner = opts.runner ?? createRunner(sim)
  const playerId = opts.playerId ?? state.host ?? LOCAL_PLAYER
  let offRoster: (() => void) | null = null
  const uiListeners = new Set<() => void>()
  const eventListeners = new Set<(e: SimEvent[]) => void>()
  let noticeId = 1

  const session: Session = {
    sim,
    runner,
    playerId,
    mode: opts.mode ?? 'solo',
    net: null,
    setNet(link) {
      offRoster?.()
      offRoster = null
      session.net = link
      if (session.mode !== 'guest') session.mode = link ? 'host' : 'solo'
      if (link) offRoster = link.subscribe(() => { syncPause(); for (const l of uiListeners) l() })
      syncPause()
      for (const l of uiListeners) l()
    },
    shared() {
      return session.mode === 'guest' || (!!session.net && session.net.roster().length > 1)
    },
    view: { avatar: null, target: { x: state.map.spawnX + 0.5, z: state.map.spawnZ + 0.5 }, viewHeight: 14, pan: null, panInput: { x: 0, y: 0 } },
    alpha: 0,
    ui: { mode: { kind: 'play' }, panel: null, panelAnywhere: false, paused: false, settingsOpen: false, notebookOpen: !state.settings.notebookHidden, jobsOpen: false, notices: [],
      tracked: null, townOpen: false, notebookTab: 'goals', inviteOpen: false },
    send(cmd) {
      sim.submit({ ...cmd, playerId: cmd.playerId ?? session.playerId } as Command)
      if (runner.paused && APPLY_WHILE_PAUSED.has(cmd.type)) sim.flush() // the Settings page, without advancing time
    },
    setUi(patch) {
      session.ui = { ...session.ui, ...patch }
      // Any other way of opening or closing a panel makes it an ordinary, nearby one.
      if ('panel' in patch && !('panelAnywhere' in patch)) session.ui = { ...session.ui, panelAnywhere: false }
      if ('paused' in patch) {
        if (!patch.paused) session.ui = { ...session.ui, settingsOpen: false }
        syncPause()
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
        if (e.type === 'rejected' && e.playerId === session.playerId) return [e.reason]
        if (e.type === 'notice' && (e.playerId === null || e.playerId === session.playerId)) return [e.text]
        // "Sam joined" / "Sam left", for everyone but Sam (online-coop spec).
        if (e.type === 'playerJoined' && e.playerId !== session.playerId) return [`${e.name} joined`]
        if (e.type === 'playerLeft' && e.playerId !== session.playerId) return [`${e.name} left`]
        return []
      })
      for (const e of events) if (e.type === 'openPanel' && e.playerId === session.playerId) session.setUi({ panel: e.targetId })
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
  /** The menu being open pauses the town only when nobody else is playing in it. */
  function syncPause() {
    runner.paused = session.ui.paused && !session.shared()
  }
  return session
}
