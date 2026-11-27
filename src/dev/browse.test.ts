import { describe, expect, it } from 'vitest'
import { ENTRIES, PACK_IDS, PAGE_SIZE, filterEntries, pageOf } from './browse'

describe('asset browser list', () => {
  it('lists every imported model with its pack', () => {
    expect(ENTRIES).toHaveLength(1292)
    expect(new Set(ENTRIES.map((e) => e.id)).size).toBe(ENTRIES.length)
    expect(PACK_IDS).toHaveLength(12)
  })

  it('searches names, ignoring case and spaces', () => {
    const boats = filterEntries(ENTRIES, ' BOAT ', 'all')
    expect(boats.length).toBeGreaterThan(10)
    expect(boats.every((e) => e.name.toLowerCase().includes('boat'))).toBe(true)
    expect(boats.map((e) => e.id)).toContain('watercraft/boat-fishing-small')
  })

  it('does not match on the pack name', () => {
    expect(filterEntries(ENTRIES, 'furniture', 'all')).toEqual([])
  })

  it('filters by pack, alone or with a search', () => {
    expect(filterEntries(ENTRIES, '', 'car').every((e) => e.pack === 'car')).toBe(true)
    expect(filterEntries(ENTRIES, 'boat', 'car')).toEqual([])
  })

  it('pages the list without losing or repeating anything', () => {
    const { pages } = pageOf(ENTRIES, 0)
    const all = Array.from({ length: pages }, (_, i) => pageOf(ENTRIES, i).items).flat()
    expect(all).toEqual(ENTRIES)
    expect(pageOf(ENTRIES, 0).items).toHaveLength(PAGE_SIZE)
  })

  it('clamps the page number', () => {
    expect(pageOf([1, 2, 3], 99, 2)).toEqual({ items: [3], page: 1, pages: 2 })
    expect(pageOf([1, 2, 3], -1, 2).page).toBe(0)
    expect(pageOf([], 4, 2)).toEqual({ items: [], page: 0, pages: 1 })
  })
})
