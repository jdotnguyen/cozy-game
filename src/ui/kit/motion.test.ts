import { describe, expect, it } from 'vitest'
import { presenceStep, shouldBump, tabIndexForKey, type Presence } from './motion'

const hidden: Presence = { mounted: false, leaving: false }

describe('panel presence (ui-style "Bouncy motion")', () => {
  it('mounts at once when opened', () => {
    expect(presenceStep(hidden, 'open')).toEqual({ mounted: true, leaving: false })
  })

  it('stays mounted through its exit fade, then unmounts', () => {
    const open = presenceStep(hidden, 'open')
    const closing = presenceStep(open, 'close')
    expect(closing).toEqual({ mounted: true, leaving: true })
    expect(presenceStep(closing, 'exitDone')).toEqual(hidden)
  })

  it('reopening during the fade cancels the exit', () => {
    const closing = presenceStep(presenceStep(hidden, 'open'), 'close')
    const reopened = presenceStep(closing, 'open')
    expect(reopened).toEqual({ mounted: true, leaving: false })
    expect(presenceStep(reopened, 'exitDone')).toEqual(reopened)
  })

  it('ignores close when already hidden', () => {
    expect(presenceStep(hidden, 'close')).toEqual(hidden)
  })
})

describe('counter bump', () => {
  it('does not bump on first render', () => {
    expect(shouldBump(undefined, 120)).toBe(false)
  })
  it('bumps only when the value changes', () => {
    expect(shouldBump(120, 120)).toBe(false)
    expect(shouldBump(120, 135)).toBe(true)
    expect(shouldBump(135, 100)).toBe(true)
  })
})

describe('tab keyboard movement', () => {
  it('moves with arrows and wraps', () => {
    expect(tabIndexForKey('ArrowRight', 0, 3)).toBe(1)
    expect(tabIndexForKey('ArrowRight', 2, 3)).toBe(0)
    expect(tabIndexForKey('ArrowLeft', 0, 3)).toBe(2)
  })
  it('jumps with Home and End and ignores other keys', () => {
    expect(tabIndexForKey('Home', 2, 3)).toBe(0)
    expect(tabIndexForKey('End', 0, 3)).toBe(2)
    expect(tabIndexForKey('a', 0, 3)).toBeNull()
  })
})
