import { describe, expect, it } from 'vitest'

describe('test runner', () => {
  it('runs in node', () => {
    expect(typeof window).toBe('undefined')
  })
})
