import { useEffect, useReducer, useState, type ReactNode } from 'react'
import { EXIT_MS, presenceStep, type Presence } from './motion'

interface PanelProps {
  /** Shown while true; when it turns false the panel fades out, then unmounts. */
  open?: boolean
  /** Heading text in the fixed header. */
  title?: ReactNode
  /** Controls beside the heading (close button, tabs toggle). */
  actions?: ReactNode
  /** Fixed content under the header that doesn't scroll (a tab bar). */
  bar?: ReactNode
  /** World cards use the compact padding step. */
  compact?: boolean
  as?: 'aside' | 'section' | 'div'
  className?: string
  'aria-label'?: string
  role?: string
  children?: ReactNode
}

/**
 * True once a panel that `open` controls has closed and finished its exit fade. Use it to show the
 * button that reopens the panel, so the button doesn't appear beside the still-fading panel.
 */
export function useClosedAfterExit(open: boolean): boolean {
  const [gone, setGone] = useState(!open)
  useEffect(() => {
    if (open) {
      setGone(false)
      return
    }
    const t = window.setTimeout(() => setGone(true), EXIT_MS)
    return () => window.clearTimeout(t)
  }, [open])
  return !open && gone
}

/** A panel or card that pops in, keeps its header still, scrolls its body and fades out on close (ui-style spec). */
export function Panel({ open = true, title, actions, bar, compact, as: Tag = 'div', className, children, ...aria }: PanelProps) {
  const [p, dispatch] = useReducer(presenceStep, { mounted: open, leaving: false } satisfies Presence)

  useEffect(() => dispatch(open ? 'open' : 'close'), [open])
  useEffect(() => {
    if (!p.leaving) return
    const t = window.setTimeout(() => dispatch('exitDone'), EXIT_MS)
    return () => window.clearTimeout(t)
  }, [p.leaving])

  if (!p.mounted) return null
  return (
    <Tag className={`panel${compact ? ' compact' : ''}${className ? ` ${className}` : ''}`} data-leaving={p.leaving || undefined} {...aria}>
      {(title !== undefined || actions) && (
        <div className="panel-head">
          {title !== undefined && (compact ? <h4>{title}</h4> : <h3>{title}</h3>)}
          {actions}
        </div>
      )}
      {bar}
      <div className="panel-body">{children}</div>
    </Tag>
  )
}
