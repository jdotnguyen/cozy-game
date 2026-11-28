import { useState } from 'react'
import tokensCss from '../ui/theme/tokens.css?raw'
import { BUTTON_ROLES, parseTokens, roleContrasts } from '../ui/theme/contrast'
import { InviteCard } from '../ui/InvitePanel'
import { Counter } from '../ui/kit/Counter'
import { Panel } from '../ui/kit/Panel'
import { Tabs } from '../ui/kit/Tabs'
import { btn, type ButtonRole, type ButtonSize } from '../ui/kit/types'
import './uiShowcase.css'

const tokens = parseTokens(tokensCss)
const ratios = Object.fromEntries(roleContrasts(tokens).map((r) => [r.role, r.ratio]))

const SURFACES = ['paper', 'paper-2', 'paper-3', 'line', 'ink', 'ink-soft']
const TYPE_SIZES = ['tiny', 'small', 'body', 'heading', 'title', 'display'] as const
const ROLES: (ButtonRole | undefined)[] = [undefined, 'go', 'danger', 'reward', 'info', 'ghost']
const SIZES: (ButtonSize | undefined)[] = ['sm', undefined, 'lg']
const STATES = ['normal', 'hover', 'pressed', 'focus', 'disabled'] as const
const TABS = [
  { id: 'one', label: 'First' },
  { id: 'two', label: 'Second' },
  { id: 'three', label: 'Third' },
] as const
const ROW_STATES = ['normal', 'done', 'selected', 'reward'] as const

function Swatch({ token, note }: { token: string; note?: string }) {
  return (
    <div className="us-swatch">
      <div className={`chipface us-sw-${token}`} />
      <div>
        <strong>{token}</strong>
        <small>{tokens[`--${token}`] ?? ''}</small>
        {note && <small>{note}</small>}
      </div>
    </div>
  )
}

export default function UiShowcase() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('one')
  const [coins, setCoins] = useState(10)
  const [popOpen, setPopOpen] = useState(true)
  const [inviteName, setInviteName] = useState('Mayor')
  const [toggles, setToggles] = useState({ a: true, b: false })

  return (
    <div className="ui-showcase">
      <main>
        <h1>UI showcase</h1>

        <section>
          <h2>Palette</h2>
          <div className="us-swatches">
            {SURFACES.map((s) => (
              <Swatch key={s} token={s} />
            ))}
          </div>
          <div className="us-swatches">
            {BUTTON_ROLES.flatMap((role) =>
              (['face', 'lip', 'label'] as const).map((part) => (
                <Swatch key={`${role}-${part}`} token={`${role}-${part}`} note={part === 'label' ? `contrast on face ${ratios[role]?.toFixed(2)}:1` : undefined} />
              )),
            )}
          </div>
        </section>

        <section>
          <h2>Type scale</h2>
          <div className="us-card">
            {TYPE_SIZES.map((s) => (
              <div key={s} className="us-type">
                <small>
                  text-{s} ({tokens[`--text-${s}`]})
                </small>
                <span className={`us-type-${s}`}>Cozy towns grow slowly</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Buttons</h2>
          <div className="us-card us-btn-group">
            {SIZES.map((size) => (
              <div key={size ?? 'normal'} className="us-btn-group">
                <h3>Size {size ?? 'normal'}</h3>
                <div className="us-btn-grid">
                  <span />
                  {STATES.map((st) => (
                    <small key={st}>{st}</small>
                  ))}
                  {ROLES.map((role) => [
                    <small key={`${role}-name`}>{role ?? 'neutral'}</small>,
                    ...STATES.map((st) => (
                      <button key={`${role}-${st}`} type="button" {...btn({ role, size })} data-state={st === 'normal' ? undefined : st} disabled={st === 'disabled'}>
                        {role ?? 'neutral'}
                      </button>
                    )),
                  ])}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Primitives</h2>
          <div className="us-prims">
            <div>
              <Panel
                title="Panel with a fixed header"
                actions={
                  <button type="button" {...btn({ role: 'ghost', size: 'sm', sfx: 'close' })} aria-label="Close">
                    ✕
                  </button>
                }
                bar={<Tabs tabs={TABS} value={tab} onChange={setTab} label="Showcase tabs" />}
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <div key={i} className="list-row">
                    <span className="grow">
                      {tab} row {i + 1}
                    </span>
                  </div>
                ))}
              </Panel>
            </div>
            <div>
              <Panel compact title="World card">
                <span>A compact panel, as used for cards in the world.</span>
              </Panel>

              <h3>Chips</h3>
              <div className="us-row">
                <span className="chip">neutral</span>
                {(['go', 'danger', 'reward', 'info'] as const).map((r) => (
                  <span key={r} className="chip" data-role={r}>
                    {r}
                  </span>
                ))}
              </div>

              <h3>List rows</h3>
              <div className="list-group">
                {ROW_STATES.map((s) => (
                  <div key={s} className="list-row" data-state={s === 'normal' ? undefined : s}>
                    <span className="grow">{s}</span>
                  </div>
                ))}
              </div>

              <h3>Toggles</h3>
              {(['a', 'b'] as const).map((k) => (
                <div key={k} className="us-label">
                  <button type="button" className="toggle" role="switch" aria-checked={toggles[k]} aria-label={`Option ${k}`} data-sfx="toggle" onClick={() => setToggles((t) => ({ ...t, [k]: !t[k] }))} />
                  <span>
                    Option {k} is {toggles[k] ? 'on' : 'off'}
                  </span>
                </div>
              ))}

              <h3>Counter</h3>
              <div className="us-row">
                <Counter value={coins}>🪙 {coins}</Counter>
                <button type="button" {...btn({ role: 'reward', size: 'sm' })} onClick={() => setCoins((c) => c + 5)}>
                  Add 5 coins
                </button>
              </div>

              <h3>Pop-in and fade-out</h3>
              <div className="us-row">
                <button type="button" {...btn({ role: 'info', size: 'sm' })} onClick={() => setPopOpen((o) => !o)}>
                  {popOpen ? 'Close' : 'Open'} panel
                </button>
              </div>
              <Panel open={popOpen} compact title="Pops in, fades out">
                <span>Toggle me with the button above.</span>
              </Panel>
            </div>
          </div>
        </section>

        <section>
          <h2>Co-op</h2>
          <h3>Name tags</h3>
          <div className="us-card us-row">
            {(['reward', 'info', 'danger', 'go'] as const).map((c) => (
              <div key={c} className="name-tag us-name-tag" data-colour={c}>
                {c === 'reward' ? 'Sam' : c === 'info' ? 'Robin' : c === 'danger' ? 'Alex' : 'Jo'}
              </div>
            ))}
          </div>
          <h3>Invite panel</h3>
          <div className="us-prims">
            <InviteCard code={null} name={inviteName} onName={setInviteName} busy={false} error="Couldn’t open a room right now. Try again in a minute." joined={0} onOpen={() => {}} onStop={() => {}} onClose={() => {}} />
            <InviteCard code="KQMZRT" name={inviteName} onName={setInviteName} busy={false} error={null} joined={2} onOpen={() => {}} onStop={() => {}} onClose={() => {}} />
          </div>
        </section>
      </main>
    </div>
  )
}
