import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { SessionContext } from '../game/hooks'
import { useKeyboard, type KeyHandlers } from '../game/input'
import { rotateTool, setMode, toggleBuild } from '../game/modes'
import { createSession } from '../game/session'
import type { GameState } from '../sim'
import { GameScene } from '../render/GameScene'
import { BuildHint, BuildMenu } from './BuildMenu'
import { BackpackBar, NotebookPanel, Notices, PauseMenu, TopBar } from './Hud'
import { JobsBoard } from './JobsBoard'
import { openManage } from '../game/manage'
import { audioStats } from '../audio/engine'
import { makeBuilding } from '../sim/construct'
import { addItem } from '../sim/inventory'
import { useGameAudio } from '../audio/useGameAudio'

export interface GameViewProps {
  initial: GameState
  onQuit: (state: GameState) => void
  onExport?: (state: GameState) => void
  /** Called with the live session so the app can wire autosave. */
  onSession?: (session: ReturnType<typeof createSession>) => void | (() => void)
}

export function GameView({ initial, onQuit, onExport, onSession }: GameViewProps) {
  const session = useMemo(() => createSession(initial), [initial])
  useEffect(() => {
    // Exposed for debugging and automated browser checks.
    ;(window as unknown as { cozy?: unknown }).cozy = session
    return onSession?.(session) ?? undefined
  }, [session, onSession])
  const keys = useMemo<KeyHandlers>(
    () => ({
      onBuild: () => toggleBuild(session),
      onRotate: () => rotateTool(session),
      onEscape: () => {
        if (session.ui.settingsOpen) session.setUi({ settingsOpen: false })
        else if (session.ui.panel) session.setUi({ panel: null })
        else if (session.ui.mode.kind !== 'play') setMode(session, { kind: 'play' })
        else session.setUi({ paused: !session.ui.paused })
      },
      onNotebook: () => {
        const next = !session.ui.notebookOpen
        session.setUi({ notebookOpen: next })
        session.send({ type: 'setNotebookHidden', hidden: !next })
      },
      onManage: () => openManage(session),
      onJobs: () => session.setUi({ jobsOpen: !session.ui.jobsOpen }),
    }),
    [session],
  )
  useKeyboard(session, keys)
  useGameAudio(session)
  useEffect(() => {
    // Development only: helpers for automated browser checks (place buildings, add items).
    if (import.meta.env.DEV) Object.assign(window, { cozyAudio: audioStats, cozyDev: { makeBuilding, addItem } })
  }, [])
  return (
    <SessionContext.Provider value={session}>
      <div className="game" onContextMenu={(e) => e.preventDefault()}>
        <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} gl={{ antialias: true }}>
          <GameScene />
        </Canvas>
        <div className="hud">
          <TopBar />
          <BuildMenu />
          <BuildHint />
          <JobsBoard />
          <NotebookPanel />
          <BackpackBar />
          <Notices />
          <PauseMenu onExport={() => onExport?.(session.state())} onQuit={() => onQuit(session.state())} />
        </div>
      </div>
    </SessionContext.Provider>
  )
}
