import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SimEvent } from '../sim'
import { busVolume, cuesFor, SOUND_FILES, SYNTH } from './sounds'
import { MUSIC_TRACKS, nextTrack } from './tracks'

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

  it('visitor arrivals chime (differently by train) and purchases pop a coin', () => {
    const walk = cuesFor([{ type: 'visitorArrived', id: 'v1', gateway: 'g1', train: false }], 'p1', 0, 0)
    const train = cuesFor([{ type: 'visitorArrived', id: 'v2', gateway: 'g2', train: true }], 'p1', 0, 0)
    expect(walk).toHaveLength(1)
    expect(train).toHaveLength(1)
    expect(walk[0]!.sfx).not.toBe(train[0]!.sfx)
    expect(cuesFor([{ type: 'visitorBought', id: 'v1', item: 'bread', coins: 5, x: 1, z: 1 }], 'p1', 0, 0).map((c) => c.sfx)).toEqual(['coin'])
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

  it('every sound slot has a placeholder synth as a fallback', () => {
    for (const k of Object.keys(SOUND_FILES)) expect(SYNTH).toHaveProperty(k)
  })

  it('loading logs into a sawmill plays the saw', () => {
    expect(cuesFor([{ type: 'sawmillLoaded', logs: 5, x: 0, z: 0 }], 'p1', 0, 0).map((c) => c.sfx)).toEqual(['saw'])
  })

  it('celebrations: tier -> fanfare, level-up and star -> their own jingles', () => {
    const sfx = (e: SimEvent) => cuesFor([e], 'p1', 0, 0).map((c) => c.sfx)
    expect(sfx({ type: 'tierReached', bar: 'industry', tier: 1, reward: { kind: 'coins', amount: 1 } as never, gift: 0 })).toEqual(['fanfare'])
    expect(sfx({ type: 'levelUp', level: 2, gift: 0 })).toEqual(['levelUp'])
    expect(sfx({ type: 'star', n: 1, gift: 0 })).toEqual(['star'])
    expect(SOUND_FILES.chime.length).toBeGreaterThan(0)
  })

  it('a felled tree has its own heavier thud', () => {
    expect(cuesFor([{ type: 'treeFelled', id: 't', x: 0, z: 0 } as SimEvent], 'p1', 0, 0).map((c) => c.sfx)).toEqual(['fell'])
  })
})

const publicDir = path.resolve(__dirname, '../../public/assets/audio')

describe('audio files', () => {
  it('every sound slot is filled and each file exists (run npm run import-assets)', () => {
    for (const [slot, files] of Object.entries(SOUND_FILES)) {
      expect(files.length, slot).toBeGreaterThan(0)
      for (const f of files) expect(fs.existsSync(path.join(publicDir, 'sfx', f)), f).toBe(true)
    }
  })

  it('every music track exists, has a credit, and both moods have music', () => {
    for (const t of MUSIC_TRACKS) {
      expect(fs.existsSync(path.join(publicDir, 'music', t.file)), t.file).toBe(true)
      expect(t.author && t.license).toBeTruthy()
    }
    expect(MUSIC_TRACKS.some((t) => t.mood === 'day')).toBe(true)
    expect(MUSIC_TRACKS.some((t) => t.mood === 'night')).toBe(true)
  })

  it('the playlist moves on to a different track for the same mood', () => {
    const night = MUSIC_TRACKS.filter((t) => t.mood === 'night')
    for (let i = 0; i < 20; i++) {
      const next = nextTrack('night', night[0]!, i / 20)!
      expect(next.mood).toBe('night')
      expect(next).not.toBe(night[0])
    }
  })
})
