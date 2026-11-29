import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { SessionContext } from '../game/hooks'
import { useKeyboard, type KeyHandlers } from '../game/input'
import { copyBuilding, rotateTool, setMode, setNotebookOpen, toggleBuild } from '../game/modes'
import { createSession, type Session } from '../game/session'
import type { GameState } from '../sim'
import { GameScene } from '../render/GameScene'
import { BuildHint, BuildMenu } from './BuildMenu'
import { BackpackBar, BuildButton, NotebookPanel, Notices, PauseMenu, TopBar } from './Hud'
import { InvitePanel } from './InvitePanel'
import { JobsBoard } from './JobsBoard'
import { Celebrations } from './Celebrations'
import { TipCards } from './TipCard'
import { TownPanel } from './TownPanel'
import { EdgeArrows } from './EdgeArrows'
import { attachTips, tipAction } from '../game/tips'
import { attachTracking } from '../game/tracking'
import type { Bar } from '../sim/types'
import { openManage } from '../game/manage'
import { audioStats } from '../audio/engine'
import { makeBuilding } from '../sim/construct'
import { addItem } from '../sim/inventory'
import { useGameAudio } from '../audio/useGameAudio'

export interface GameViewProps {
  initial: GameState
  /** A guest's session, already connected to the host's town; used instead of creating one. */
  session?: Session
  /** The save id, used to welcome each new town once. */
  townId?: string
  /** A town just created (not loaded from the list): it may get the welcome card. */
  fresh?: boolean
  onQuit: (state: GameState) => void
  onExport?: (state: GameState) => void
  /** Called with the live session so the app can wire autosave. */
  onSession?: (session: ReturnType<typeof createSession>) => void | (() => void)
}

export function GameView({ initial, session: given, townId, fresh, onQuit, onExport, onSession }: GameViewProps) {
  const session = useMemo(() => given ?? createSession(initial), [initial, given])
  useEffect(() => {
    // Exposed for debugging and automated browser checks.
    ;(window as unknown as { cozy?: unknown }).cozy = session
    const offTips = attachTips(session)
    const offTracking = attachTracking(session)
    const offSession = onSession?.(session)
    return () => {
      offTips()
      offTracking()
      offSession?.()
    }
  }, [session, onSession])
  const keys = useMemo<KeyHandlers>(
    () => ({
      onBuild: () => toggleBuild(session),
      onRotate: () => rotateTool(session),
      onEscape: () => {
        if (session.ui.inviteOpen) session.setUi({ inviteOpen: false })
        else if (session.ui.settingsOpen) session.setUi({ settingsOpen: false })
        else if (session.ui.panel) session.setUi({ panel: null })
        else if (session.ui.mode.kind !== 'play') setMode(session, { kind: 'play' })
        else session.setUi({ paused: !session.ui.paused })
      },
      onNotebook: () => {
        setNotebookOpen(session, !session.ui.notebookOpen)
      },
      onManage: () => openManage(session),
      onJobs: () => {
        const open = !session.ui.jobsOpen
        session.setUi({ jobsOpen: open })
        if (open) tipAction(session, 'jobsOpened')
      },
      onTown: () => session.setUi({ townOpen: !session.ui.townOpen }),
      onTravel: () => session.send({ type: 'travelToSquare' }),
      onCopy: () => { copyBuilding(session) },
    }),
    [session],
  )
  useKeyboard(session, keys)
  useGameAudio(session)
  useEffect(() => {
    // Development only: helpers for automated browser checks (place buildings, add items, raise a bar).
    if (import.meta.env.DEV) {
      const raiseBar = (bar: Bar, points: number) => {
        session.state().progress.bonus[bar] += points // the next once-a-second recompute celebrates
      }
      Object.assign(window, { cozyAudio: audioStats, cozyDev: { makeBuilding, addItem, raiseBar } })
    }
  }, [session])
  return (
    <SessionContext.Provider value={session}>
      <div className="game" onContextMenu={(e) => e.preventDefault()}>
        <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} gl={{ antialias: true }}>
          <GameScene />
        </Canvas>
        <EdgeArrows />
        <div className="hud">
          <TopBar />
          <BuildMenu />
          <BuildHint />
          <JobsBoard />
          <div className="right-stack">
            <NotebookPanel />
            <TownPanel />
          </div>
          <BackpackBar />
          <BuildButton />
          <TipCards townId={townId} fresh={fresh} />
          <Celebrations />
          <Notices />
          <InvitePanel />
          <PauseMenu
            onExport={() => onExport?.(session.state())}
            onQuit={() => {
              session.net?.close() // a host stops inviting before leaving the town
              onQuit(session.state())
            }}
          />
        </div>
      </div>
    </SessionContext.Provider>
  )
}
