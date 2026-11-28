import { useEffect, useRef, useState } from 'react'
import { useSession } from '../game/hooks'
import { levelName } from '../sim/features/progression'
import { celebrationOf, type Celebration } from './progressLabels'

/**
 * Tier, level and star cards, shown one at a time from a queue so they never pile up. They are
 * pointer-transparent: no pause, no blocking (town-progression spec). Only live events are used,
 * so nothing replays on load.
 */
export function Celebrations() {
  const session = useSession()
  const [shown, setShown] = useState<(Celebration & { key: number }) | null>(null)
  const queue = useRef<Celebration[]>([])
  const key = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const next = () => {
      const c = queue.current.shift()
      if (!c) {
        setShown(null)
        timer.current = null
        return
      }
      setShown({ ...c, key: ++key.current })
      timer.current = setTimeout(next, c.ms)
    }
    const off = session.onEvents((events) => {
      for (const e of events) {
        const c = celebrationOf(e, levelName)
        if (c) queue.current.push(c)
      }
      if (queue.current.length && !timer.current) next()
    })
    return () => {
      off()
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      queue.current = []
    }
  }, [session])

  if (!shown) return null
  const gift = shown.gift > 0 ? <div className="gift chip" data-role="reward">+{shown.gift} 🪙</div> : null
  if (shown.kind === 'level') {
    return (
      <div key={shown.key} className="celebrate level" role="status" aria-live="polite">
        <div className="big">{shown.icon}</div>
        <h2>{shown.title}</h2>
        <div>{shown.line}</div>
        {gift}
      </div>
    )
  }
  return (
    <div key={shown.key} className="celebrate tier" role="status" aria-live="polite">
      <div className="head">{shown.icon} {shown.title}</div>
      {shown.line && <div>{shown.line}</div>}
      {shown.note && <div className="muted">{shown.note}</div>}
      {gift}
    </div>
  )
}
