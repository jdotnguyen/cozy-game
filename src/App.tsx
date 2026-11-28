import { lazy, Suspense, useCallback, useState } from 'react'
import { downloadSave, loadTown, newTownId, saveTown } from './game/saves'
import type { Session } from './game/session'
import { LineupScene } from './render/LineupScene'
import { newGame, type GameState } from './sim'
import { CreditsScreen } from './ui/CreditsScreen'
import { GameView } from './ui/GameView'
import { SetupScreen } from './ui/SetupScreen'
import { TitleScreen } from './ui/TitleScreen'
import { TownList } from './ui/TownList'

const params = new URLSearchParams(window.location.search)

// Development only: the condition is false in production builds, so the browser is left out.
const AssetBrowser = import.meta.env.DEV ? lazy(() => import('./dev/AssetBrowser')) : null

const UiShowcase = import.meta.env.DEV ? lazy(() => import('./dev/UiShowcase')) : null

type Screen =
  | { id: 'title'; error?: string }
  | { id: 'setup' }
  | { id: 'game'; townId: string; state: GameState; fresh?: boolean }
  | { id: 'credits' }

/** Autosave every 60 seconds of simulation time and whenever the page is hidden (save-game spec). */
const AUTOSAVE_TICKS = 60 * 20

export function App() {
  const [screen, setScreen] = useState<Screen>({ id: 'title' })

  const townId = screen.id === 'game' ? screen.townId : null
  const wireAutosave = useCallback(
    (session: Session) => {
      if (!townId) return
      const save = () => saveTown(townId, session.state()).catch((e) => console.warn('Autosave failed', e))
      save()
      const unsub = session.sim.subscribe(() => {
        if (session.state().tick % AUTOSAVE_TICKS === 0) save()
      })
      const onHide = () => {
        if (document.visibilityState === 'hidden') save()
      }
      document.addEventListener('visibilitychange', onHide)
      window.addEventListener('pagehide', save)
      return () => {
        unsub()
        document.removeEventListener('visibilitychange', onHide)
        window.removeEventListener('pagehide', save)
      }
    },
    [townId],
  )

  if (import.meta.env.DEV && params.get('scene') === 'lineup') return <LineupScene />
  if (AssetBrowser && params.has('assets')) {
    return (
      <Suspense fallback={null}>
        <AssetBrowser />
      </Suspense>
    )
  }
  if (UiShowcase && params.has('ui')) {
    return (
      <Suspense fallback={null}>
        <UiShowcase />
      </Suspense>
    )
  }

  switch (screen.id) {
    case 'title':
      return (
        <TitleScreen onNew={() => setScreen({ id: 'setup' })} onCredits={() => setScreen({ id: 'credits' })}>
          <TownList
            onContinue={async (id) => {
              try {
                setScreen({ id: 'game', townId: id, state: await loadTown(id) })
              } catch (e) {
                setScreen({ id: 'title', error: e instanceof Error ? e.message : 'Could not load that town.' })
              }
            }}
          />
          {screen.error && <div className="error">{screen.error}</div>}
        </TitleScreen>
      )
    case 'setup':
      return <SetupScreen onBack={() => setScreen({ id: 'title' })} onStart={(settings) => setScreen({ id: 'game', townId: newTownId(), state: newGame(settings), fresh: true })} />
    case 'game':
      return (
        <GameView
          key={screen.townId}
          initial={screen.state}
          townId={screen.townId}
          fresh={screen.fresh}
          onSession={wireAutosave}
          onExport={(state) => downloadSave(state)}
          onQuit={async (state) => {
            await saveTown(screen.townId, state).catch(() => {})
            setScreen({ id: 'title' })
          }}
        />
      )
    case 'credits':
      return <CreditsScreen onBack={() => setScreen({ id: 'title' })} />
  }
}

