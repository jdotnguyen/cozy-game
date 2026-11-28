import { useEffect, useRef, useState, type ReactNode } from 'react'
import { shouldBump } from './motion'

/** A number on the HUD that bumps briefly whenever its value changes (ui-style "Bouncy motion"). */
export function Counter({ value, children, className, title }: { value: number; children: ReactNode; className?: string; title?: string }) {
  const prev = useRef<number | undefined>(undefined)
  const [bumps, setBumps] = useState(0)

  useEffect(() => {
    if (shouldBump(prev.current, value)) setBumps((n) => n + 1)
    prev.current = value
  }, [value])

  // A new key per bump restarts the CSS animation even when values change quickly.
  return (
    <span className={`counter${className ? ` ${className}` : ''}`} title={title}>
      <span key={bumps} className={bumps > 0 ? 'bump-target bump' : 'bump-target'}>
        {children}
      </span>
    </span>
  )
}
