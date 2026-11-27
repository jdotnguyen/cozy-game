import { useState } from 'react'
import { LineupScene } from './render/LineupScene'
import { newGame, type GameState } from './sim'
import { GameView } from './ui/GameView'
import { SetupScreen } from './ui/SetupScreen'
import { TitleScreen } from './ui/TitleScreen'

const params = new URLSearchParams(window.location.search)

type Screen = { id: 'title' } | { id: 'setup' } | { id: 'game'; state: GameState } | { id: 'credits' }

export function App() {
  const [screen, setScreen] = useState<Screen>({ id: 'title' })
  if (import.meta.env.DEV && params.get('scene') === 'lineup') return <LineupScene />

  switch (screen.id) {
    case 'title':
      return <TitleScreen onNew={() => setScreen({ id: 'setup' })} onCredits={() => setScreen({ id: 'credits' })} />
    case 'setup':
      return <SetupScreen onBack={() => setScreen({ id: 'title' })} onStart={(settings) => setScreen({ id: 'game', state: newGame(settings) })} />
    case 'game':
      return <GameView initial={screen.state} onQuit={() => setScreen({ id: 'title' })} />
    case 'credits':
      return <TitleScreen onNew={() => setScreen({ id: 'setup' })} onCredits={() => setScreen({ id: 'title' })} />
  }
}
