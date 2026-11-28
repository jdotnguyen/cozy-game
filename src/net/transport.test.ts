// online-coop: the loopback transport and liveness (design Decisions 3–4).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLoopbackPair } from './loopback'
import { PING_MS, SILENCE_MS, watchLiveness, type Wire } from './transport'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('loopback transport', () => {
  it('delivers messages in order, after the delay', async () => {
    const [a, b] = createLoopbackPair({ delayMs: 50 })
    const got: Wire[] = []
    b.onMessage((d) => got.push(d))
    a.send('one')
    a.send(new Uint8Array([1, 2]))
    a.send('three')
    await vi.advanceTimersByTimeAsync(49)
    expect(got).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(got).toEqual(['one', new Uint8Array([1, 2]), 'three'])
  })

  it('closing one end closes both, once', async () => {
    const [a, b] = createLoopbackPair()
    const closes = { a: 0, b: 0 }
    a.onClose(() => closes.a++)
    b.onClose(() => closes.b++)
    a.close()
    a.close()
    await vi.advanceTimersByTimeAsync(1)
    expect(closes).toEqual({ a: 1, b: 1 })
    expect(b.open).toBe(false)
  })

  it('messages sent before a listener is set are kept for it', async () => {
    const [a, b] = createLoopbackPair()
    a.send('early')
    await vi.advanceTimersByTimeAsync(1)
    const got: Wire[] = []
    b.onMessage((d) => got.push(d))
    expect(got).toEqual(['early'])
  })
})

describe('liveness', () => {
  it('pings every 2 s, and a silent peer is dropped after 10 s', async () => {
    const ping = vi.fn()
    const silent = vi.fn()
    watchLiveness(ping, silent, Date.now)
    await vi.advanceTimersByTimeAsync(PING_MS * 2)
    expect(ping).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(SILENCE_MS - PING_MS * 2 - 300)
    expect(silent).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    expect(silent).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(SILENCE_MS)
    expect(silent).toHaveBeenCalledTimes(1)
  })

  it('hearing from the peer keeps it alive', async () => {
    const silent = vi.fn()
    const live = watchLiveness(() => {}, silent, Date.now)
    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(PING_MS)
      live.heard()
    }
    expect(silent).not.toHaveBeenCalled()
    live.stop()
  })
})
