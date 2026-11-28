import { useEffect } from 'react'
import type { Session } from '../game/session'
import { usePrefs } from '../game/settings'
import { phaseOf, timeOfDay } from '../sim/time'
import { applyVolumes, playSfx, stopMusic, updateMusic } from './engine'
import { cuesFor } from './sounds'
import { uiSoundFor } from './uiSound'

/** Wire sim events, UI clicks and the day cycle to audio for one game session. */
export function useGameAudio(session: Session): void {
  const prefs = usePrefs()
  useEffect(() => {
    applyVolumes()
  }, [prefs.musicVolume, prefs.sfxVolume])

  useEffect(() => {
    const off = session.onEvents((events) => {
      const t = session.view.target
      for (const c of cuesFor(events, session.playerId, t.x, t.z)) playSfx(c.sfx, c.gain)
    })
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement | null)?.closest('button')
      if (!b || b.disabled) return
      playSfx(uiSoundFor({ sfx: b.dataset.sfx, role: b.dataset.role, ariaRole: b.getAttribute('role') }), 0.8)
    }
    window.addEventListener('click', onClick, true)
    const musicTimer = window.setInterval(() => {
      const ph = phaseOf(timeOfDay(session.state()))
      updateMusic(ph === 'night' || ph === 'dusk' ? 'night' : 'day')
    }, 2000)
    return () => {
      off()
      window.removeEventListener('click', onClick, true)
      clearInterval(musicTimer)
      stopMusic()
    }
  }, [session])
}
