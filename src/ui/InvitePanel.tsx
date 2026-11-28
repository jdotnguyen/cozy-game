// Invite friends: name yourself, open a room, share the code (online-coop spec, Inviting friends).
import { useEffect, useRef, useState } from 'react'
import { useRoster, useSession, useUi } from '../game/hooks'
import { inviteFriends, MAX_GUESTS, NetError, rememberedName } from '../net/coop'
import { NAME_MAX } from '../sim/features/players'
import { Panel } from './kit/Panel'

export interface InviteCardProps {
  /** The room code once a room is open; null before. */
  code: string | null
  name: string
  onName: (name: string) => void
  /** Opening the room is in progress. */
  busy: boolean
  error: string | null
  /** Friends in the room right now. */
  joined: number
  onOpen: () => void
  onStop: () => void
  onClose: () => void
}

/** The panel itself, with no session behind it (the `?ui` showcase draws it directly). */
export function InviteCard({ code, name, onName, busy, error, joined, onOpen, onStop, onClose }: InviteCardProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = () => {
    void navigator.clipboard?.writeText(code ?? '').then(() => {
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <Panel
      className="invite"
      role="dialog"
      aria-label="Invite friends"
      title="Invite friends"
      actions={
        <button type="button" data-role="ghost" data-size="sm" data-sfx="close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      }
    >
      {code ? (
        <>
          <div className="muted">Share this code. Friends choose Join a friend on the title screen.</div>
          <div className="invite-code" aria-label="Room code">
            {code}
          </div>
          <div className="row end">
            <button type="button" data-role="info" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div role="status">
            {joined} of {MAX_GUESTS} friends joined
          </div>
          <button type="button" data-role="danger" onClick={onStop}>
            Stop inviting
          </button>
        </>
      ) : (
        <>
          <label className="field">
            <span>Your name</span>
            <input aria-label="Your name" value={name} maxLength={NAME_MAX} disabled={busy} onChange={(e) => onName(e.target.value)} />
          </label>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button type="button" data-role="go" disabled={busy || !name.trim()} onClick={onOpen}>
            {busy ? 'Opening a room…' : 'Open room'}
          </button>
        </>
      )}
    </Panel>
  )
}

/** The Invite friends panel for the running game, shown while `ui.inviteOpen`. */
export function InvitePanel() {
  const session = useSession()
  const open = useUi((u) => u.inviteOpen)
  const roster = useRoster()
  const [name, setName] = useState(() => rememberedName('Mayor'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!open) return null
  const close = () => session.setUi({ inviteOpen: false })
  const code = session.net?.role === 'host' ? session.net.code : null
  return (
    <div className="overlay">
      <InviteCard
        code={code}
        name={name}
        onName={setName}
        busy={busy}
        error={error}
        joined={Math.max(0, roster.length - 1)}
        onClose={close}
        onStop={() => {
          session.net?.close()
          close()
        }}
        onOpen={async () => {
          setBusy(true)
          setError(null)
          try {
            await inviteFriends(session, name)
          } catch (e) {
            setError(e instanceof NetError ? e.message : 'Couldn’t open a room right now. Try again in a minute.')
          } finally {
            setBusy(false)
          }
        }}
      />
    </div>
  )
}
