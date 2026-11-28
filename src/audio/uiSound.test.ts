import { describe, expect, it } from 'vitest'
import { SOUND_FILES } from './sounds'
import { uiSoundFor } from './uiSound'

describe('interface sound by button kind (art-and-audio Sound)', () => {
  it('Confirm and cancel sound different', () => {
    const confirm = uiSoundFor({ role: 'go' })
    const cancel = uiSoundFor({ role: 'danger' })
    expect(confirm).toBe('uiConfirm')
    expect(cancel).toBe('uiBack')
    expect(confirm).not.toBe(cancel)
    expect(SOUND_FILES[confirm]).not.toEqual(SOUND_FILES[cancel])
  })

  it('Opening and closing a panel', () => {
    expect(uiSoundFor({ sfx: 'open' })).toBe('uiOpen')
    expect(uiSoundFor({ sfx: 'close' })).toBe('uiClose')
  })

  it('Ordinary button plays the plain click', () => {
    expect(uiSoundFor({})).toBe('click')
    expect(uiSoundFor({ role: 'info' })).toBe('click')
    expect(uiSoundFor({ role: 'reward' })).toBe('click')
  })

  it('tabs and switches toggle, and an explicit kind beats the role', () => {
    expect(uiSoundFor({ ariaRole: 'tab' })).toBe('uiToggle')
    expect(uiSoundFor({ ariaRole: 'switch' })).toBe('uiToggle')
    expect(uiSoundFor({ role: 'go', sfx: 'close' })).toBe('uiClose')
  })

  it('ignores an unknown data-sfx value', () => {
    expect(uiSoundFor({ sfx: 'boom', role: 'go' })).toBe('uiConfirm')
    expect(uiSoundFor({ sfx: 'constructor' })).toBe('click')
    expect(uiSoundFor({ sfx: 'toString', role: 'danger' })).toBe('uiBack')
  })

  it("keeps the interface sounds apart from the build and bump sounds' files", () => {
    expect(SOUND_FILES.uiConfirm.some((f) => SOUND_FILES.build.includes(f))).toBe(false)
    expect(SOUND_FILES.uiBack.some((f) => SOUND_FILES.bump.includes(f))).toBe(false)
  })
})
