import { describe, expect, it } from 'vitest'
import { jsonEqual, snapshot, type SnapshotCache } from './hooks'

describe('sim selector snapshots', () => {
  it('notices in-place changes to a live object (backpack emptied into a sawmill)', () => {
    const backpack: ({ item: string; qty: number } | null)[] = [{ item: 'log', qty: 8 }, null]
    const cache: SnapshotCache<typeof backpack> = {}
    const first = snapshot(cache, backpack, jsonEqual)
    expect(first[0]?.qty).toBe(8)
    backpack[0] = null // the sim mutates in place
    const second = snapshot(cache, backpack, jsonEqual)
    expect(second).not.toBe(first)
    expect(second[0]).toBeNull()
  })

  it('keeps the same reference while nothing changes', () => {
    const cache: SnapshotCache<{ a: number }> = {}
    const first = snapshot(cache, { a: 1 }, jsonEqual)
    expect(snapshot(cache, { a: 1 }, jsonEqual)).toBe(first)
  })

  it('plain Object.is selectors still work', () => {
    const cache: SnapshotCache<number> = {}
    expect(snapshot(cache, 3, Object.is)).toBe(3)
    expect(snapshot(cache, 4, Object.is)).toBe(4)
  })
})
