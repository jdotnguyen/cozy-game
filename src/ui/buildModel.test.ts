import { describe, expect, it } from 'vitest'
import { makeSim } from '../sim/testing'
import { decorChoice, decorGroups, lineTiles, menuEntry, parseBuildChoice } from './buildModel'

describe('buildModel', () => {
  it('groups pieces by set and labels locked sets', () => {
    const s = makeSim().getState()
    const groups = decorGroups(s)
    const garden = groups.find((g) => g.set === 'gardenSeating')!
    expect(garden.pieces.length).toBeGreaterThan(0)
    expect(groups.some((g) => !g.unlocked && /tier \d/.test(g.unlockedBy ?? ''))).toBe(true)
    s.settings.everythingUnlocked = true
    expect(decorGroups(s).every((g) => g.unlocked && g.unlockedBy === null)).toBe(true)
  })
  it('shows reward buildings as locked, and one-per-town buildings as taken', () => {
    const s = makeSim().getState()
    const locked = menuEntry(s, 'shuttleStop')
    expect(locked.available).toBe(false)
    expect(locked.note).toMatch(/^Unlocks at .* tier \d/)
    expect(menuEntry(s, 'sawmill').available).toBe(true)
    s.settings.everythingUnlocked = true
    expect(menuEntry(s, 'shuttleStop')).toMatchObject({ available: true, note: null })
    s.entities.bp1 = { id: 'bp1', kind: 'blueprint', type: 'shuttleStop' } as never
    expect(menuEntry(s, 'shuttleStop')).toMatchObject({ available: false, note: 'The town already has one' })
  })
  it('round-trips the build choice', () => {
    expect(parseBuildChoice(decorChoice('cushionBench'))).toEqual({ type: 'decor', decor: 'cushionBench' })
    expect(parseBuildChoice('sawmill')).toEqual({ type: 'sawmill' })
  })
  it('fills a drag line without gaps', () => {
    expect(lineTiles(1, 1, 4, 1, 10)).toEqual([11, 12, 13, 14])
    expect(lineTiles(2, 2, 2, 2, 10)).toEqual([22])
  })
})
