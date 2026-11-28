import { useState } from 'react'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import { dismissTip, isWelcomed, markWelcomed, tipsShown, useTips } from '../game/tips'
import { trackGoal } from '../game/tracking'
import { visibleGoals } from '../sim/features/notebook'
import { btn } from './kit/types'

/** A first-time tip: one small card, never a modal, never pauses. */
function TipCardView() {
  const { current } = useTips()
  const [more, setMore] = useState<string | null>(null)
  if (!current) return null
  const open = more === current.id
  return (
    <div className="panel tip-card" role="status" aria-live="polite">
      <div className="tip-text">💡 {current.text}</div>
      {open && <div className="tip-more">{current.more}</div>}
      <div className="tip-actions">
        <button type="button" {...btn({ role: 'info', size: 'sm' })} onClick={() => setMore(open ? null : current.id)}>{open ? 'Less' : 'More'}</button>
        <button type="button" {...btn({ role: 'go', size: 'sm' })} onClick={() => { setMore(null); dismissTip() }}>Got it</button>
      </div>
    </div>
  )
}

/** Welcome card for a newly created town: names the first goal. */
function WelcomeCard({ townId, goal }: { townId: string; goal: { id: string; text: string } }) {
  const session = useSession()
  const close = () => markWelcomed(townId)
  return (
    <div className="panel tip-card welcome" role="dialog" aria-label="Welcome">
      <div className="tip-text"><strong>Welcome to your town!</strong></div>
      <div>A good first goal: {goal.text}.</div>
      <div className="tip-actions">
        <button type="button" {...btn({ role: 'ghost', size: 'sm', sfx: 'close' })} onClick={close}>Got it</button>
        <button type="button" {...btn({ role: 'go', size: 'sm' })} onClick={() => { trackGoal(session, goal.id); close() }}>Track it</button>
      </div>
    </div>
  )
}

/** The welcome card (once per new town) goes before any tip; otherwise the current tip shows. */
export function TipCards({ townId, fresh }: { townId?: string; fresh?: boolean }) {
  useTips() // re-render when tips or welcomed towns change
  const goal = useSimSelector((s) => {
    const g = visibleGoals(s)[0]
    return g ? { id: g.id, text: g.text } : null
  }, jsonEqual)
  if (fresh && townId && goal && tipsShown() && !isWelcomed(townId)) return <WelcomeCard townId={townId} goal={goal} />
  return <TipCardView />
}
