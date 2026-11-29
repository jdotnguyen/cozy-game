// Join a friend's town: room code, a name and a character (online-coop spec, Joining).
import { useState } from 'react'
import { getPrefs } from '../game/settings'
import { joinFriend, NetError, type GuestGame } from '../net/coop'
import { NAME_MAX } from '../sim/features/players'
import { CharacterChooser } from './SetupScreen'

export function JoinScreen({ onJoined, onBack }: { onJoined: (game: GuestGame) => void; onBack: () => void }) {
  const [code, setCode] = useState('')
  const [name, setName] = useState(() => getPrefs().playerName)
  const [character, setCharacter] = useState(() => getPrefs().guestCharacter)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const join = async () => {
    setJoining(true)
    setError(null)
    try {
      onJoined(await joinFriend({ code, name, character }))
    } catch (e) {
      // Stay here with everything typed kept, and say what went wrong.
      setError(e instanceof NetError ? e.message : 'Couldn’t join that town.')
      setJoining(false)
    }
  }

  return (
    <div className="screen setup">
      <div className="card join-card">
        <h1>Join a friend</h1>
        <div className="col">
          <label className="field">
            <span>Room code</span>
            <input
              aria-label="Room code"
              className="code-input"
              value={code}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={joining}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !joining && name.trim() && void join()}
            />
          </label>
          <label className="field">
            <span>Your name</span>
            <input aria-label="Your name" value={name} maxLength={NAME_MAX} disabled={joining} onChange={(e) => setName(e.target.value)} />
          </label>
          <CharacterChooser legend="Your mayor" value={character} onChange={setCharacter} />
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="row end">
          <button type="button" data-role="ghost" disabled={joining} onClick={onBack}>
            Back
          </button>
          <button type="button" data-role="go" data-size="lg" disabled={joining || !name.trim() || !code.trim()} onClick={() => void join()}>
            {joining ? 'Joining…' : 'Join'}
          </button>
        </div>
      </div>
    </div>
  )
}
