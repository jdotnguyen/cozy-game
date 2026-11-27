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
import { WorkerTools } from './WorkerTools'

export function GameView({ initial, onQuit }: { initial: GameState; onQuit: (state: GameState) => void }) {
  const session = useMemo(() => createSession(initial), [initial])
  useEffect(() => {
    // Exposed for debugging and automated browser checks.
    ;(window as unknown as { cozy?: unknown }).cozy = session
  }, [session])
  const keys = useMemo<KeyHandlers>(
    () => ({
      onBuild: () => toggleBuild(session),
      onRotate: () => rotateTool(session),
      onEscape: () => {
        if (session.ui.mode.kind !== 'play') setMode(session, { kind: 'play' })
        else session.setUi({ paused: !session.ui.paused })
      },
      onNotebook: () => session.setUi({ notebookOpen: !session.ui.notebookOpen }),
    }),
    [session],
  )
  useKeyboard(session, keys)
  void onQuit
  return (
    <SessionContext.Provider value={session}>
      <div className="game" onContextMenu={(e) => e.preventDefault()}>
        <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} gl={{ antialias: true }}>
          <GameScene />
        </Canvas>
        <div className="hud">
          <BuildMenu />
          <BuildHint />
          <WorkerTools />
        </div>
      </div>
    </SessionContext.Provider>
  )
}
