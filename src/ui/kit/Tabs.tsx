import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { tabIndexForKey } from './motion'

export interface TabDef<T extends string> {
  id: T
  label: ReactNode
}

/** A tab bar: one look everywhere, arrow keys move between tabs, and switching plays the toggle sound (ui-style spec). */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly TabDef<T>[]; value: T; onChange: (id: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const current = Math.max(0, tabs.findIndex((t) => t.id === value))

  const onKey = (e: KeyboardEvent) => {
    const next = tabIndexForKey(e.key, current, tabs.length)
    const tab = next === null ? undefined : tabs[next]
    if (next === null || !tab) return
    e.preventDefault()
    e.stopPropagation() // arrow keys on a focused tab must not also walk the mayor
    onChange(tab.id)
    refs.current[next]?.focus()
  }

  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          aria-selected={i === current}
          tabIndex={i === current ? 0 : -1}
          data-sfx="toggle"
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
