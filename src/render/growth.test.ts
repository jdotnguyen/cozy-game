import { describe, expect, it } from 'vitest'
import { applesShown, GROWTH_STEPS, growthStep, wheatStage } from './growth'

describe('growth steps', () => {
  it('is empty with no progress or no recipe time', () => {
    expect(growthStep(0, 600)).toBe(0)
    expect(growthStep(10, 0)).toBe(0)
    expect(wheatStage(0)).toBe('none')
    expect(applesShown(0)).toBe(0)
  })
  it('grows through stage A then B as progress rises', () => {
    expect(wheatStage(growthStep(60, 600))).toBe('A')
    expect(wheatStage(growthStep(299, 600))).toBe('A')
    expect(wheatStage(growthStep(300, 600))).toBe('B')
    expect(growthStep(600, 600)).toBe(GROWTH_STEPS)
  })
  it('never exceeds the last step', () => {
    expect(growthStep(9999, 600)).toBe(GROWTH_STEPS)
    expect(applesShown(99)).toBe(GROWTH_STEPS)
  })
})
