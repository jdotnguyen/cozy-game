import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { SessionContext } from '../game/hooks'
import { useKeyboard, type KeyHandlers } from '../game/input'
import { createSession } from '../game/session'
import type { GameState } from '../sim'
import { GameScene } from '../render/GameScene'

export function GameView({ initial, onQuit }: { initial: GameState; onQuit: (state: GameState) => void }) {
  const session = useMemo(() => createSession(initial), [initial])
  useEffect(() => {
    // Exposed for debugging and automated browser checks.
    ;(window as unknown as { cozy?: unknown }).cozy = session
  }, [session])
  const keys = useMemo<KeyHandlers>(
    () => ({
      onBuild: () => session.setUi({ mode: session.ui.mode.kind === 'play' ? { kind: 'build', building: null, rot: 0 } : { kind: 'play' } }),
      onRotate: () => {},
      onEscape: () => session.setUi({ paused: !session.ui.paused }),
      onNotebook: () => session.setUi({ notebookOpen: !session.ui.notebookOpen }),
    }),
    [session],
  )
  useKeyboard(session, keys)
  void onQuit
  return (
    <SessionContext.Provider value={session}>
      <div className="game">
        <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} gl={{ antialias: true }}>
          <GameScene />
        </Canvas>
      </div>
    </SessionContext.Provider>
  )
}
