import { useEffect, useState } from 'react'
import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { SettingsPage } from './SettingsPage'
import { ITEMS } from '../sim'
import { GOALS, visibleGoals } from '../sim/features/notebook'
import { BAR_NAMES } from '../sim/features/progression'
import { clockText, dayNumber, phaseOf, timeOfDay } from '../sim/time'
import { toggleBuild } from '../game/modes'
import { goalTarget, needsBuildButton, trackGoal } from '../game/tracking'
import { seenTipsByTopic, useTips } from '../game/tips'
import { itemIcon } from './icons'
import { BAR_ICONS, claimText } from './progressLabels'
import { LevelBadge } from './TownPanel'

const PHASE_ICON = { night: '🌙', dawn: '🌅', day: '☀️', dusk: '🌇' } as const

/** Coins, the town level badge and time of day along the top (hud spec). */
export function TopBar() {
  const coins = useSimSelector((s) => s.coins)
  const clock = useSimSelector((s) => {
    const t = timeOfDay(s)
    return `${PHASE_ICON[phaseOf(t)]} Day ${dayNumber(s)} · ${clockText(t)}`
  })
  return (
    <div className="topbar" role="status" aria-label="Town status">
      <span className="stat" title="Coins">🪙 {coins}</span>
      <LevelBadge />
      <span className="stat" title="Time of day">{clock}</span>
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
  const toggle = (next: boolean) => {
    session.setUi({ notebookOpen: next })
    session.send({ type: 'setNotebookHidden', hidden: !next })
  }
  if (!open) {
    return (
      <button type="button" className="notebook-tab" onClick={() => toggle(true)} title="Mayor's Notebook (N)">
        📓 Notebook
      </button>
    )
  }
  return (
    <aside className="side-panel" aria-label="Mayor's Notebook">
      <h3>
        📓 Mayor's Notebook
        <button type="button" className="ghost" aria-label="Hide notebook" onClick={() => toggle(false)} style={{ padding: '0 8px' }}>
          –
        </button>
      </h3>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'goals'} className={tab === 'goals' ? 'on' : ''} onClick={() => session.setUi({ notebookTab: 'goals' })}>Goals</button>
        <button type="button" role="tab" aria-selected={tab === 'guide'} className={tab === 'guide' ? 'on' : ''} onClick={() => session.setUi({ notebookTab: 'guide' })}>Guide</button>
      </div>
      {tab === 'goals' && (
        <>
          {allDone && <div className="goal done">All done. Your town runs itself! 🎉</div>}
          {goals.map((g) => (
            <div key={g.id} className={`goal ${g.done ? 'done' : ''} ${tracked === g.id ? 'tracked' : ''}`}>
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
                <button type="button" className="primary" onClick={() => session.send({ type: 'claimGoal', goalId: g.id })}>
                  {claimText(g.reward, g.boost, g.bar)}
                </button>
              ) : (
                <span className="progress">
                  {g.progress}/{g.target}
                </span>
              )}
            </div>
          ))}
        </>
      )}
      {tab === 'guide' && <Guide seenCount={tips.seenCount} />}
      <div className="key-help">
        WASD move · E use · F manage · B build · J jobs · 1–8 pick slot · X drop · N notebook · T town · Esc pause
      </div>
    </aside>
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
          {g.tips.map((t) => (
            <div key={t.id} className="guide-tip">
              <div>{t.text}</div>
              <div className="muted" style={{ whiteSpace: 'pre-line' }}>{t.more}</div>
            </div>
          ))}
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
  const [exported, setExported] = useState(false)
  if (!paused) return null
  if (settingsOpen) {
    return (
      <div className="overlay">
        <SettingsPage onClose={() => session.setUi({ settingsOpen: false })} />
      </div>
    )
  }
  return (
    <div className="overlay" role="dialog" aria-label="Paused">
      <div className="card pause col">
        <h2>Paused</h2>
        <button type="button" className="primary" onClick={() => session.setUi({ paused: false })}>
          Resume
        </button>
        <button type="button" onClick={() => session.setUi({ settingsOpen: true })}>
          Settings
        </button>
        <button
          type="button"
          onClick={() => {
            onExport()
            setExported(true)
          }}
        >
          {exported ? 'Saved a copy ✓' : 'Export save file'}
        </button>
        <button type="button" className="ghost" onClick={onQuit}>
          Save and quit to title
        </button>
      </div>
    </div>
  )
}
