import { useEffect, useState } from 'react'
import { jsonEqual, useRoster, useSession, useSimSelector, useUi } from '../game/hooks'
import { SettingsPage } from './SettingsPage'
import { ITEMS } from '../sim'
import { GOALS, visibleGoals } from '../sim/features/notebook'
import { BAR_NAMES } from '../sim/features/progression'
import { clockText, dayNumber, phaseOf, timeOfDay } from '../sim/time'
import { setNotebookOpen, toggleBuild } from '../game/modes'
import { goalTarget, needsBuildButton, trackGoal } from '../game/tracking'
import { seenTipsByTopic, useTips } from '../game/tips'
import { itemIcon } from './icons'
import { BAR_ICONS, claimText } from './progressLabels'
import { LevelBadge } from './TownPanel'
import { Counter } from './kit/Counter'
import { Panel, useClosedAfterExit } from './kit/Panel'
import { Tabs } from './kit/Tabs'

const PHASE_ICON = { night: '🌙', dawn: '🌅', day: '☀️', dusk: '🌇' } as const

/** Coins, the town level badge and time of day along the top (hud spec). */
export function TopBar() {
  const session = useSession()
  const roster = useRoster()
  const coins = useSimSelector((s) => s.coins)
  const clock = useSimSelector((s) => {
    const t = timeOfDay(s)
    return `${PHASE_ICON[phaseOf(t)]} Day ${dayNumber(s)} · ${clockText(t)}`
  })
  return (
    <div className="topbar" role="status" aria-label="Town status">
      <Counter className="stat" value={coins} title="Coins">🪙 {coins}</Counter>
      <LevelBadge />
      <span className="stat" title="Time of day">{clock}</span>
      {session.net?.role === 'host' && session.net.code && (
        <button type="button" className="invite-chip" data-role="info" data-size="sm" title="Show the room code" onClick={() => session.setUi({ inviteOpen: true })}>
          {session.net.code} · {roster.length} {roster.length === 1 ? 'player' : 'players'}
        </button>
      )}
    </div>
  )
}

/** A small Build button beside the backpack; it pulses while the tracked goal needs build mode. */
export function BuildButton() {
  const session = useSession()
  const active = useUi((u) => u.mode.kind !== 'play')
  const pulse = useSimSelector((s) => {
    const id = session.ui.tracked
    return !!id && needsBuildButton(goalTarget(s, id, session.playerId))
  })
  useUi((u) => u.tracked) // re-render when the tracked goal changes
  return (
    <button
      type="button"
      className={`build-button ${active ? 'active' : ''} ${pulse && !active ? 'pulse' : ''}`}
      title="Build (B)"
      aria-label="Build"
      onClick={() => toggleBuild(session)}
    >
      🔨 Build
    </button>
  )
}

/** The 8 backpack slots with icons and counts; click or 1-8 selects the active slot. */
export function BackpackBar() {
  const session = useSession()
  const data = useSimSelector((s) => {
    const p = s.players[session.playerId]
    return p ? { slots: p.backpack, active: p.activeSlot } : { slots: [], active: 0 }
  }, jsonEqual)
  return (
    <div className="backpack" role="toolbar" aria-label="Backpack">
      {data.slots.map((sl, i) => (
        <button
          key={i}
          type="button"
          className={`slot ${i === data.active ? 'active' : ''}`}
          title={sl ? `${ITEMS[sl.item].name} × ${sl.qty}` : 'Empty'}
          aria-label={sl ? `Slot ${i + 1}: ${ITEMS[sl.item].name} × ${sl.qty}` : `Slot ${i + 1}: empty`}
          onClick={() => session.send({ type: 'selectSlot', slot: i })}
        >
          <span className="key">{i + 1}</span>
          {sl && itemIcon(sl.item)}
          {sl && <span className="qty">{sl.qty}</span>}
        </button>
      ))}
    </div>
  )
}

/** Collapsible Mayor's Notebook (mayor-notebook spec). Never blocks anything when hidden. */
export function NotebookPanel() {
  const session = useSession()
  const open = useUi((u) => u.notebookOpen)
  const tab = useUi((u) => u.notebookTab)
  const tracked = useUi((u) => u.tracked)
  const tips = useTips()
  const goals = useSimSelector(
    (s) =>
      visibleGoals(s).map((g) => ({
        id: g.id, text: g.text, target: g.target, reward: g.reward, bar: g.bar, boost: g.boost,
        progress: Math.min(g.target, g.progress(s)), done: !!s.notebook.completed[g.id],
      })),
    jsonEqual,
  )
  const allDone = useSimSelector((s) => GOALS.every((g) => s.notebook.claimed[g.id]))
  const toggle = (next: boolean) => setNotebookOpen(session, next)
  const showTab = useClosedAfterExit(open)
  return (
    <>
      {showTab && (
        <button type="button" className="notebook-tab" data-sfx="open" onClick={() => toggle(true)} title="Mayor's Notebook (N)">
          📓 Notebook
        </button>
      )}
      <Panel
        open={open}
        as="aside"
        className="side-panel"
        aria-label="Mayor's Notebook"
        title="📓 Mayor's Notebook"
        actions={
          <button type="button" data-role="ghost" data-size="sm" data-sfx="close" aria-label="Hide notebook" onClick={() => toggle(false)}>
            –
          </button>
        }
        bar={
          <Tabs
            label="Notebook"
            value={tab}
            onChange={(id) => session.setUi({ notebookTab: id })}
            tabs={[{ id: 'goals', label: 'Goals' }, { id: 'guide', label: 'Guide' }]}
          />
        }
      >
        {tab === 'goals' && (
          <div className="list-group">
            {allDone && <div className="list-row goal" data-state="done">All done. Your town runs itself! 🎉</div>}
            {goals.map((g) => (
              <div key={g.id} className="list-row goal" data-state={tracked === g.id ? 'selected' : g.done ? 'reward' : undefined}>
                <span>{g.done ? '✅' : '⬜'}</span>
                <span title={BAR_NAMES[g.bar]}>{BAR_ICONS[g.bar]}</span>
                <button
                  type="button"
                  className="goal-text"
                  aria-pressed={tracked === g.id}
                  title={tracked === g.id ? 'Stop tracking' : 'Track this goal'}
                  onClick={() => trackGoal(session, g.id)}
                >
                  {tracked === g.id ? '📍 ' : ''}{g.text}
                </button>
                {g.done ? (
                  <button type="button" data-role="reward" data-size="sm" onClick={() => session.send({ type: 'claimGoal', goalId: g.id })}>
                    {claimText(g.reward, g.boost, g.bar)}
                  </button>
                ) : (
                  <span className="progress">
                    {g.progress}/{g.target}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {tab === 'guide' && <Guide seenCount={tips.seenCount} />}
        <div className="key-help">
          WASD move · E use · F manage · B build · J jobs · 1–8 pick slot · X drop · N notebook · T town · Esc pause
        </div>
      </Panel>
    </>
  )
}

/** Every tip seen on this device, by topic, with its full text. */
function Guide({ seenCount }: { seenCount: number }) {
  const groups = seenTipsByTopic() // re-read when the seen count changes
  void seenCount
  if (!groups.length) return <div className="muted">Tips you come across will be kept here.</div>
  return (
    <div className="guide">
      {groups.map((g) => (
        <section key={g.topic}>
          <h4>{g.topic}</h4>
          <div className="list-group">
            {g.tips.map((t) => (
              <div key={t.id} className="list-row guide-tip">
                <div className="grow">
                  <div>{t.text}</div>
                  <div className="muted">{t.more}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** Short-lived notices that fade on their own and never need dismissing. */
export function Notices() {
  const session = useSession()
  const notices = useUi((u) => u.notices)
  useEffect(() => {
    if (!notices.length) return
    const t = setTimeout(() => {
      const now = performance.now()
      session.setUi({ notices: session.ui.notices.filter((n) => now - n.at < 3200) })
    }, 3300)
    return () => clearTimeout(t)
  }, [notices, session])
  return (
    <div className="notices" aria-live="polite">
      {notices.map((n) => (
        <div key={n.id} className="notice">
          {n.text}
        </div>
      ))}
    </div>
  )
}

/** Escape menu: resume, settings, save export, quit (hud spec). Pausing stops the sim tick. */
export function PauseMenu({ onExport, onQuit }: { onExport: () => void; onQuit: () => void }) {
  const session = useSession()
  const paused = useUi((u) => u.paused)
  const settingsOpen = useUi((u) => u.settingsOpen)
  const roster = useRoster()
  const [exported, setExported] = useState(false)
  if (!paused) return null
  const guest = session.mode === 'guest'
  const host = session.net?.role === 'host'
  if (settingsOpen) {
    return (
      <div className="overlay">
        <SettingsPage onClose={() => session.setUi({ settingsOpen: false })} />
      </div>
    )
  }
  return (
    <div className="overlay" role="dialog" aria-label="Paused">
      <Panel className="pause" title="Paused">
        <button type="button" data-role="go" onClick={() => session.setUi({ paused: false })}>
          Resume
        </button>
        <button type="button" onClick={() => session.setUi({ settingsOpen: true })}>
          Settings
        </button>
        {!guest && (
          <button type="button" onClick={() => session.setUi({ inviteOpen: true, paused: false })}>
            Invite friends
          </button>
        )}
        {(guest || host) && roster.length > 0 && (
          <div className="who-list" aria-label="Who's here">
            <h4>Who's here</h4>
            {roster.map((r, i) => (
              <div key={r.id} className="list-row">
                <span className="chip" data-role={r.colour}>
                  {r.name}
                  {r.id === session.playerId ? ' (you)' : ''}
                </span>
                {host && i > 0 && session.net?.removeGuest && (
                  <button type="button" data-role="danger" data-size="sm" onClick={() => session.net?.removeGuest?.(r.id)}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {!guest && (
          <button
            type="button"
            onClick={() => {
              onExport()
              setExported(true)
            }}
          >
            {exported ? 'Saved a copy ✓' : 'Export save file'}
          </button>
        )}
        {guest ? (
          <button type="button" data-role="danger" onClick={() => session.net?.close()}>
            Leave town
          </button>
        ) : (
          <button type="button" data-role="danger" onClick={onQuit}>
            Save and quit to title
          </button>
        )}
      </Panel>
    </div>
  )
}
