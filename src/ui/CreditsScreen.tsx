import { PACK_INFO } from '../assets/catalog.generated'
import { MUSIC_CREDITS } from '../audio/tracks'

/** Credits: Kenney and every third-party music source with its licence (art-and-audio spec). */
export function CreditsScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen">
      <div className="card credits">
        <h1>Credits</h1>
        <h3>3D models and sound effects</h3>
        <p>
          By <a href="https://kenney.nl" target="_blank" rel="noreferrer">Kenney</a> (kenney.nl), CC0 1.0 public domain:
        </p>
        <ul className="credit-packs">
          {Object.values(PACK_INFO).map((pack) => (
            <li key={pack.title}>
              <a href={pack.url} target="_blank" rel="noreferrer">{pack.title}</a>
            </li>
          ))}
        </ul>
        <ul>
          <li>Impact Sounds, Interface Sounds, RPG Audio, Music Jingles (Kenney, CC0 1.0)</li>
          <li>
            Saw sound generated with <a href="https://elevenlabs.io" target="_blank" rel="noreferrer">ElevenLabs</a>
          </li>
        </ul>
        <h3>Music</h3>
        {MUSIC_CREDITS.length === 0 ? (
          <p>No music tracks added yet.</p>
        ) : (
          <ul>
            {MUSIC_CREDITS.map((c) => (
              <li key={c.title}>
                “{c.title}” by {c.author} ({c.license}){c.url ? <> · <a href={c.url} target="_blank" rel="noreferrer">source</a></> : null}
              </li>
            ))}
          </ul>
        )}
        <h3>Font</h3>
        <p>
          <a href="https://fonts.google.com/specimen/Fredoka" target="_blank" rel="noreferrer">Fredoka</a> by The Fredoka Project Authors (SIL Open Font License 1.1).
        </p>
        <h3>Inspiration</h3>
        <p>Go-Go Town! by Prideful Sloth.</p>
        <div className="row end">
          <button type="button" data-role="go" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    </div>
  )
}
