/** Pure motion logic behind the kit components, kept free of React so it can be unit-tested. */

/** How long a closing panel fades before it unmounts; matches --dur-base in tokens.css. */
export const EXIT_MS = 200

export interface Presence {
  /** In the DOM. */
  mounted: boolean
  /** Fading out; still mounted until the exit finishes. */
  leaving: boolean
}

export type PresenceEvent = 'open' | 'close' | 'exitDone'

/** Next presence of a panel: opening mounts it at once, closing fades it out, and the end of the fade unmounts it. */
export function presenceStep(p: Presence, e: PresenceEvent): Presence {
  switch (e) {
    case 'open':
      return { mounted: true, leaving: false }
    case 'close':
      return p.mounted ? { mounted: true, leaving: true } : p
    case 'exitDone':
      return p.leaving ? { mounted: false, leaving: false } : p
  }
}

/** A counter bumps when its value changes after it was first shown, not on first render. */
export function shouldBump(prev: number | undefined, next: number): boolean {
  return prev !== undefined && prev !== next
}

/** Index of the tab an arrow, Home or End key moves to, wrapping at the ends; null for other keys. */
export function tabIndexForKey(key: string, current: number, count: number): number | null {
  if (count <= 0) return null
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (current - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
