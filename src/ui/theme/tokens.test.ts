import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio, parseTokens, roleContrasts } from './contrast'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')

describe('design tokens (ui-style spec)', () => {
  it('defines face, lip and label for every button role', () => {
    const t = parseTokens(css)
    for (const role of ['neutral', 'go', 'danger', 'reward', 'info']) {
      for (const part of ['face', 'lip', 'label']) expect(t[`--${role}-${part}`], `--${role}-${part}`).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('gives every role label at least 3:1 contrast on its face (WCAG AA, large text)', () => {
    for (const { role, ratio } of roleContrasts(parseTokens(css))) expect(ratio, role).toBeGreaterThanOrEqual(3)
  })

  it('fails when a label is set to its own face colour', () => {
    const broken = css.replace(/--go-label:\s*#[0-9a-f]{6}/i, '--go-label: #3f9e47')
    const go = roleContrasts(parseTokens(broken)).find((r) => r.role === 'go')
    expect(go?.ratio).toBeLessThan(3)
  })

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
  })

  it('keeps the type scale floor at 14px, with 13px only for tiny hints', () => {
    const t = parseTokens(css)
    expect(t['--text-small']).toBe('14px')
    expect(t['--text-tiny']).toBe('13px')
    expect(t['--text-body']).toBe('16px')
  })
})
