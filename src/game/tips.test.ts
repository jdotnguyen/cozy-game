import { beforeEach, describe, expect, it } from 'vitest'
import { addTree, blankTown, P } from '../sim/testing'
import {
  checkTips, currentTip, dismissTip, fireTip, isWelcomed, markWelcomed, resetTips, seenTipsByTopic, setShowTips, TIPS, tipEvents,
  useTipStorage, type TipStorage,
} from './tips'

function memory(): TipStorage {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}

beforeEach(() => useTipStorage(memory()))

const seenIds = () => seenTipsByTopic().flatMap((g) => g.tips.map((t) => t.id))

describe('tips', () => {
  it('every tip is one short line of 12 words or fewer, with a short "more"', () => {
    for (const t of TIPS) {
      expect(t.text.split(/\s+/).length, t.id).toBeLessThanOrEqual(12)
      expect(t.text, t.id).not.toContain('\n')
      expect(t.more.split('\n').length, t.id).toBeLessThanOrEqual(2)
    }
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length)
  })

  it('First hire: the card says residents take jobs where work piles up; More mentions J', () => {
    tipEvents([{ type: 'hired', residentId: 'r1', workplaceId: 'w1' }], 'p1')
    expect(currentTip()?.text).toMatch(/jobs where work piles up/)
    expect(currentTip()?.more).toMatch(/\bJ\b/)
  })

  it('Never twice: a tip seen once does not show again, even after another hire', () => {
    const hire = { type: 'hired', residentId: 'r1', workplaceId: 'w1' } as const
    tipEvents([hire], 'p1')
    dismissTip()
    expect(currentTip()).toBeNull()
    tipEvents([hire], 'p1')
    expect(currentTip()).toBeNull()
  })

  it('Tips off: the moment is recorded for the Guide but no card shows', () => {
    setShowTips(false)
    fireTip('buildOpened')
    expect(currentTip()).toBeNull()
    expect(seenTipsByTopic().find((g) => g.topic === 'Building')?.tips.map((t) => t.id)).toEqual(['buildOpened'])
    setShowTips(true)
    expect(currentTip()).toBeNull()
  })

  it('shows one tip at a time, the others waiting in trigger order', () => {
    fireTip('manageOpened')
    fireTip('jobsOpened')
    fireTip('buildOpened')
    expect(currentTip()?.id).toBe('manageOpened')
    dismissTip()
    expect(currentTip()?.id).toBe('jobsOpened')
    dismissTip()
    expect(currentTip()?.id).toBe('buildOpened')
    dismissTip()
    expect(currentTip()).toBeNull()
  })

  it('the Guide groups seen tips by topic in order, hiding unseen tips and empty topics', () => {
    expect(seenTipsByTopic()).toEqual([])
    fireTip('buildOpened')
    fireTip('firstHire')
    fireTip('facingTree')
    expect(seenTipsByTopic().map((g) => g.topic)).toEqual(['Getting started', 'Workers & jobs', 'Building'])
  })

  it('resets seen tips and welcomed towns and reports how many tips', () => {
    fireTip('buildOpened')
    fireTip('firstHire')
    markWelcomed('town-1')
    expect(isWelcomed('town-1')).toBe(true)
    expect(resetTips()).toBe(2)
    expect(isWelcomed('town-1')).toBe(false)
    expect(seenTipsByTopic()).toEqual([])
    fireTip('buildOpened')
    expect(seenIds()).toEqual(['buildOpened'])
  })

  it('is stored on the device and survives a reload', () => {
    const st = memory()
    useTipStorage(st)
    fireTip('buildOpened')
    markWelcomed('t')
    setShowTips(false)
    useTipStorage(st)
    expect(seenTipsByTopic()).toHaveLength(1)
    expect(isWelcomed('t')).toBe(true)
    fireTip('firstHire')
    expect(currentTip()).toBeNull()
    expect(seenIds()).toContain('firstHire')
  })

  it('state tips fire from the world: facing a tree, a delivery waiting for a courier', () => {
    const { s, p } = blankTown()
    checkTips(s, P)
    expect(seenIds()).not.toContain('facingTree')
    p.x = 10.5
    p.z = 10.5
    p.facing = 0 // +Z
    addTree(s, 10, 11)
    checkTips(s, P)
    expect(seenIds()).toContain('facingTree')
    s.deliveries.push({ id: 'd1', item: 'log', qty: 1, from: null, to: null, posted: 0, claim: null })
    s.tick = 10 * 20
    checkTips(s, P)
    expect(seenIds()).not.toContain('courierWaiting')
    s.tick = 31 * 20
    checkTips(s, P)
    expect(seenIds()).toContain('courierWaiting')
  })
})

describe('tips follow the local player (online-coop)', () => {
  it('Friend picks up logs: the guest sees the logs tip, the host does not', () => {
    const pickup = { type: 'pickup', playerId: 'g1', item: 'log', qty: 2 } as const
    tipEvents([pickup], 'p1')
    expect(currentTip()).toBeNull()
    tipEvents([pickup], 'g1')
    expect(currentTip()?.id).toBe('firstLogs')
  })

  it('Town moment: a first hire shows the hiring tip to every player', () => {
    tipEvents([{ type: 'hired', residentId: 'r1', workplaceId: 'w1' }], 'g1')
    expect(currentTip()?.id).toBe('firstHire')
  })

  it('First guest: the host sees that coins and the Notebook are shared; the joiner does not', () => {
    const joined = { type: 'playerJoined', playerId: 'g1', name: 'Sam', rejoin: false } as const
    tipEvents([joined], 'g1')
    expect(currentTip()).toBeNull()
    tipEvents([joined], 'p1')
    expect(currentTip()?.id).toBe('firstGuest')
    expect(currentTip()?.text).toMatch(/coins and Notebook/)
    expect(currentTip()?.text).toMatch(/own backpacks/)
  })

  it('the Co-op topic has tips for opening a room and joining as a guest', () => {
    const coop = TIPS.filter((t) => t.topic === 'Co-op').map((t) => t.id)
    expect(coop).toEqual(['roomOpened', 'firstGuest', 'joinedAsGuest'])
  })
})
