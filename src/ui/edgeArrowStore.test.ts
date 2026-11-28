import { afterEach, describe, expect, it } from 'vitest'
import { getArrows, setArrows, subscribeArrows, type ArrowView } from './edgeArrowStore'

const arrow = (id: string, extra: Partial<ArrowView> = {}): ArrowView => ({ id, x: 10, y: 20, angle: 0, ...extra })

afterEach(() => {
  setArrows('a', [])
  setArrows('b', [])
})

describe('edge arrow store', () => {
  it('merges arrows from separate sources', () => {
    setArrows('a', [arrow('goal')])
    setArrows('b', [arrow('player:2', { colour: 'info', label: 'S' })])
    expect(getArrows().map((a) => a.id).sort()).toEqual(['goal', 'player:2'])
    expect(getArrows().find((a) => a.id === 'player:2')?.label).toBe('S')
  })

  it('clearing one source leaves the other', () => {
    setArrows('a', [arrow('goal')])
    setArrows('b', [arrow('player:2')])
    setArrows('a', [])
    expect(getArrows().map((a) => a.id)).toEqual(['player:2'])
  })

  it('notifies only when something visibly changed', () => {
    let calls = 0
    const off = subscribeArrows(() => calls++)
    setArrows('a', [arrow('goal')])
    setArrows('a', [arrow('goal', { x: 10.2 })])
    expect(calls).toBe(1)
    setArrows('a', [arrow('goal', { x: 30 })])
    expect(calls).toBe(2)
    off()
  })
})
