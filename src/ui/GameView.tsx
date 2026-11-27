import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { SessionContext } from '../game/hooks'
import { createSession } from '../game/session'
import type { GameState } from '../sim'
import { GameScene } from '../render/GameScene'

export function GameView({ initial, onQuit }: { initial: GameState; onQuit: (state: GameState) => void }) {
  const session = useMemo(() => createSession(initial), [initial])
  useEffect(() => {
    // Expose for debugging and automated browser checks.
    ;(window as unknown as { cozy?: unknown }).cozy = session
  }, [session])
  void onQuit
  return (
    <SessionContext.Provider value={session}>
      <div className="game">
        <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }}>
          <GameScene />
        </Canvas>
      </div>
    </SessionContext.Provider>
  )
}
