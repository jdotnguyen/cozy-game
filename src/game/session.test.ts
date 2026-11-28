// Session: per-player notices and events, and the co-op pause rule (online-coop spec).
import { describe, expect, it, vi } from 'vitest'
import { makeSim, P } from '../sim/testing'
import { createSession, type NetLink, type RosterEntry } from './session'

vi.stubGlobal('performance', { now: () => 0 })

function link(roster: RosterEntry[]): NetLink & { set(r: RosterEntry[]): void } {
  const fns = new Set<() => void>()
  let current = roster
  return {
    role: 'host', code: 'KTRBWE',
    roster: () => current,
    subscribe: (fn) => { fns.add(fn); return () => fns.delete(fn) },
    close: () => {},
    set(r) { current = r; for (const f of fns) f() },
  }
}
const host: RosterEntry = { id: P, name: 'Mayor', colour: 'reward' }
const sam: RosterEntry = { id: 'g1', name: 'Sam', colour: 'info' }

describe('session', () => {
  it('rejections and notices for another player do not reach this session', () => {
    const session = createSession(makeSim('S1').getState())
    session.sim.submit({ type: 'playerJoin', playerId: P, name: 'Sam', character: 'characterMaleB', key: 'k' })
    session.sim.submit({ type: 'selectSlot', playerId: 'g1', slot: 99 })
    session.sim.tick()
    session.pumpEvents()
    // Only "Sam joined" reaches the host; Sam's rejection is Sam's.
    expect(session.ui.notices.map((n) => n.text)).toEqual(['Sam joined'])
    session.send({ type: 'selectSlot', slot: 99 })
    session.sim.tick()
    session.pumpEvents()
    expect(session.ui.notices.map((n) => n.text)).toEqual(['Sam joined', 'No such backpack slot'])
  })

  it('a session for a guest sends commands as that guest', () => {
    const sim = makeSim('S2')
    sim.submit({ type: 'playerJoin', playerId: P, name: 'Sam', character: 'characterMaleB', key: 'k' })
    sim.tick()
    const submit = vi.spyOn(sim, 'submit')
    const session = createSession(sim.getState(), { sim, playerId: 'g1', mode: 'guest' })
    session.send({ type: 'selectSlot', slot: 1 })
    expect(submit).toHaveBeenCalledWith({ type: 'selectSlot', slot: 1, playerId: 'g1' })
  })

  it('Host alone: Escape pauses the town even with the room open', () => {
    const session = createSession(makeSim('S3').getState())
    session.setNet(link([host]))
    expect(session.mode).toBe('host')
    session.setUi({ paused: true })
    expect(session.runner.paused).toBe(true)
  })

  it('with a guest connected the menu does not pause the town, and a guest joining a paused host unpauses it', () => {
    const session = createSession(makeSim('S4').getState())
    const l = link([host])
    session.setNet(l)
    session.setUi({ paused: true })
    expect(session.runner.paused).toBe(true)
    l.set([host, sam])
    expect(session.runner.paused).toBe(false)
    expect(session.ui.paused).toBe(true) // the host's menu stays open
    session.setUi({ paused: false })
    session.setUi({ paused: true })
    expect(session.runner.paused).toBe(false)
    // Everyone leaves: the open menu pauses again.
    l.set([host])
    expect(session.runner.paused).toBe(true)
    session.setNet(null)
    expect(session.mode).toBe('solo')
  })

  it('Guest opens the menu: the guest session never pauses', () => {
    const sim = makeSim('S5')
    const session = createSession(sim.getState(), { sim, playerId: P, mode: 'guest' })
    session.setUi({ paused: true })
    expect(session.runner.paused).toBe(false)
  })
})

describe('Guest hides the Notebook (mayor-notebook spec)', () => {
  it("the guest's Notebook hides, and the town's setting is unchanged", async () => {
    const { setNotebookOpen } = await import('./modes')
    const sim = makeSim('NB')
    const guest = createSession(sim.getState(), { sim, playerId: P, mode: 'guest' })
    const submit = vi.spyOn(sim, 'submit')
    setNotebookOpen(guest, false)
    expect(guest.ui.notebookOpen).toBe(false)
    expect(submit).not.toHaveBeenCalled()
    const solo = createSession(makeSim('NB2').getState())
    const soloSubmit = vi.spyOn(solo.sim, 'submit')
    setNotebookOpen(solo, false)
    expect(soloSubmit).toHaveBeenCalledWith({ type: 'setNotebookHidden', hidden: true, playerId: P })
  })
})
