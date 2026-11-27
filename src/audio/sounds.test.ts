import { describe, expect, it } from 'vitest'
import type { SimEvent } from '../sim'
import { busVolume, cuesFor, SOUND_FILES, SYNTH } from './sounds'

describe('audio mapping', () => {
  it('maps actions to their sounds: chop, pick-up, place, build complete, coin pop', () => {
    const events: SimEvent[] = [
      { type: 'chop', x: 1, z: 1 },
      { type: 'pickup', playerId: 'p1', item: 'log', qty: 3 },
      { type: 'place', x: 2, z: 2 },
      { type: 'buildComplete', id: 'e1', x: 3, z: 3 },
      { type: 'coins', amount: 10, x: 1, z: 2 },
    ]
    expect(cuesFor(events, 'p1', 0, 0).map((c) => c.sfx).sort()).toEqual(['build', 'chop', 'coin', 'pickup', 'place'])
  })

  it("other players' pick-ups are silent, far-away sounds are quieter or silent", () => {
    expect(cuesFor([{ type: 'pickup', playerId: 'p2', item: 'log', qty: 1 }], 'p1', 0, 0)).toEqual([])
    const near = cuesFor([{ type: 'chop', x: 1, z: 0 }], 'p1', 0, 0)[0]!
    const mid = cuesFor([{ type: 'chop', x: 9, z: 0 }], 'p1', 0, 0)[0]!
    expect(near.gain).toBeGreaterThan(mid.gain)
    expect(cuesFor([{ type: 'chop', x: 40, z: 0 }], 'p1', 0, 0)).toEqual([])
  })

  it('collapses bursts of the same sound into one cue', () => {
    const many: SimEvent[] = Array.from({ length: 5 }, () => ({ type: 'chop', x: 0, z: 0 }))
    expect(cuesFor(many, 'p1', 0, 0)).toHaveLength(1)
  })

  it('effects and music buses are independent', () => {
    const prefs = { sfxVolume: 0.2, musicVolume: 0.9 }
    expect(busVolume('sfx', prefs)).toBe(0.2)
    expect(busVolume('music', prefs)).toBe(0.9)
    expect(busVolume('sfx', { ...prefs, musicVolume: 0 })).toBe(0.2)
  })

  it('every sound slot has a placeholder until files are added', () => {
    for (const k of Object.keys(SOUND_FILES)) expect(SYNTH).toHaveProperty(k)
  })
})
