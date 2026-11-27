import { useEffect, useState } from 'react'
import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { setPrefs, usePrefs } from '../game/settings'
import { ITEMS } from '../sim'
import { GOALS, visibleGoals } from '../sim/features/notebook'
import { clockText, dayNumber, phaseOf, timeOfDay } from '../sim/time'
import { itemIcon } from './icons'

const PHASE_ICON = { night: '🌙', dawn: '🌅', day: '☀️', dusk: '🌇' } as const

/** Coins, time of day and charm along the top (hud spec). */
export function TopBar() {
  const coins = useSimSelector((s) => s.coins)
  const charm = useSimSelector((s) => s.charm)
  const clock = useSimSelector((s) => {
    const t = timeOfDay(s)
    return `${PHASE_ICON[phaseOf(t)]} Day ${dayNumber(s)} · ${clockText(t)}`
  })
  return (
    <div className="topbar" role="status" aria-label="Town status">
      <span className="stat" title="Coins">🪙 {coins}</span>
      <span className="stat" title="Time of day">{clock}</span>
      <span className="stat" title="Town charm">🌸 {charm}</span>
    </div>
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
  const goals = useSimSelector(
    (s) =>
      visibleGoals(s).map((g) => ({
        id: g.id, text: g.text, target: g.target, reward: g.reward,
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
      {allDone && <div className="goal done">All done. Your town runs itself! 🎉</div>}
      {goals.map((g) => (
        <div key={g.id} className={`goal ${g.done ? 'done' : ''}`}>
          <span>{g.done ? '✅' : '⬜'}</span>
          <span>{g.text}</span>
          {g.done ? (
            <button type="button" className="primary" onClick={() => session.send({ type: 'claimGoal', goalId: g.id })}>
              +{g.reward} 🪙
            </button>
          ) : (
            <span className="progress">
              {g.progress}/{g.target}
            </span>
          )}
        </div>
      ))}
      <div className="key-help">
        WASD move · E use · B build · 1–8 pick slot · X drop · N notebook · Esc pause
      </div>
    </aside>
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
  const notebookOpen = useUi((u) => u.notebookOpen)
  const prefs = usePrefs()
  const [exported, setExported] = useState(false)
  if (!paused) return null
  return (
    <div className="overlay" role="dialog" aria-label="Paused">
      <div className="card pause col">
        <h2>Paused</h2>
        <button type="button" className="primary" onClick={() => session.setUi({ paused: false })}>
          Resume
        </button>
        <label className="slider">
          Music volume
          <input type="range" min={0} max={1} step={0.05} value={prefs.musicVolume} onChange={(e) => setPrefs({ musicVolume: Number(e.target.value) })} />
        </label>
        <label className="slider">
          Sound effects volume
          <input type="range" min={0} max={1} step={0.05} value={prefs.sfxVolume} onChange={(e) => setPrefs({ sfxVolume: Number(e.target.value) })} />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={notebookOpen}
            onChange={(e) => {
              session.setUi({ notebookOpen: e.target.checked })
              session.send({ type: 'setNotebookHidden', hidden: !e.target.checked })
            }}
          />
          Show the Mayor's Notebook
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.ambientOcclusion} onChange={(e) => setPrefs({ ambientOcclusion: e.target.checked })} />
          Soft shadows between objects (ambient occlusion)
        </label>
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
