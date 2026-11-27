// Sound slots and the sim-event -> sound mapping (art-and-audio spec).
// SOUND_FILES are EMPTY SLOTS (task 13.1): once Kenney audio packs are downloaded, put the chosen
// .ogg files under public/assets/audio/sfx/ and list them here. Until then each slot falls back to
// a short synthesised placeholder so the game is not silent.
import type { SimEvent } from '../sim'

export type Sfx = 'chop' | 'mine' | 'pickup' | 'drop' | 'place' | 'build' | 'coin' | 'deliver' | 'craft' | 'offer' | 'fanfare' | 'bump' | 'click'

/**
 * Files per slot (one is picked at random for variety). Suggested Kenney picks:
 * chop: Impact Sounds "impactWood_medium_00x.ogg"; mine: "impactMining_00x.ogg";
 * pickup/drop: RPG Audio "cloth1.ogg"/"dropLeather.ogg"; place: Interface Sounds "drop_00x.ogg";
 * build: "confirmation_00x.ogg"; coin: RPG Audio "handleCoins.ogg"; click: Interface "click_00x.ogg";
 * craft: "metalClick.ogg"; offer: Interface "question_00x.ogg"; fanfare: Music Jingles "jingles_NES00.ogg";
 * bump: Interface "error_00x.ogg".
 */
export const SOUND_FILES: Record<Sfx, string[]> = {
  chop: [], mine: [], pickup: [], drop: [], place: [], build: [], coin: [], deliver: [], craft: [], offer: [], fanfare: [], bump: [], click: [],
}

/** Placeholder synth recipes: [frequency Hz, end frequency Hz, duration s, waveform, gain]. */
export const SYNTH: Record<Sfx, [number, number, number, OscillatorType, number]> = {
  chop: [220, 120, 0.09, 'square', 0.18],
  mine: [520, 300, 0.08, 'triangle', 0.2],
  pickup: [520, 880, 0.08, 'sine', 0.22],
  drop: [400, 220, 0.09, 'sine', 0.2],
  place: [330, 440, 0.1, 'triangle', 0.22],
  build: [440, 880, 0.25, 'triangle', 0.25],
  coin: [988, 1319, 0.12, 'square', 0.12],
  deliver: [300, 360, 0.08, 'triangle', 0.18],
  craft: [660, 990, 0.15, 'triangle', 0.2],
  offer: [660, 880, 0.18, 'sine', 0.25],
  fanfare: [523, 1047, 0.35, 'triangle', 0.25],
  bump: [180, 140, 0.1, 'sine', 0.2],
  click: [800, 800, 0.03, 'sine', 0.12],
}

export interface SoundCue {
  sfx: Sfx
  /** 0..1 before the effects bus volume is applied (distance attenuation). */
  gain: number
}

const HEAR_RADIUS = 18

function atten(x: number, z: number, lx: number, lz: number): number {
  const d = Math.hypot(x - lx, z - lz)
  return d >= HEAR_RADIUS ? 0 : 1 - d / HEAR_RADIUS
}

/**
 * Map a batch of sim events to sounds for the local listener. Events far from the listener are
 * quieter (or silent); local-player-only events (pick-ups, rejections) always play.
 */
export function cuesFor(events: SimEvent[], localPlayer: string, lx: number, lz: number): SoundCue[] {
  const out: SoundCue[] = []
  const at = (sfx: Sfx, x: number, z: number) => {
    const g = atten(x, z, lx, lz)
    if (g > 0.02) out.push({ sfx, gain: g })
  }
  for (const e of events) {
    switch (e.type) {
      case 'chop': at('chop', e.x, e.z); break
      case 'mine': at('mine', e.x, e.z); break
      case 'treeFelled': at('drop', e.x, e.z); break
      case 'pickup': if (e.playerId === localPlayer) out.push({ sfx: 'pickup', gain: 1 }); break
      case 'drop': at('drop', e.x, e.z); break
      case 'place': at('place', e.x, e.z); break
      case 'deliver': at('deliver', e.x, e.z); break
      case 'buildComplete': at('build', e.x, e.z); break
      case 'coins': at('coin', e.x, e.z); break
      case 'crafted': if (e.playerId === localPlayer) out.push({ sfx: 'craft', gain: 1 }); break
      case 'offer': out.push({ sfx: 'offer', gain: 1 }); break
      case 'requestFulfilled': out.push({ sfx: 'fanfare', gain: 1 }); break
      case 'rejected': if (e.playerId === localPlayer) out.push({ sfx: 'bump', gain: 0.7 }); break
      default: break
    }
  }
  // Collapse bursts of the same sound in one frame.
  const seen = new Map<Sfx, SoundCue>()
  for (const c of out) {
    const prev = seen.get(c.sfx)
    if (!prev || prev.gain < c.gain) seen.set(c.sfx, c)
  }
  return [...seen.values()]
}

/** Final volume on a bus: sound effects and music are independent. */
export function busVolume(bus: 'sfx' | 'music', prefs: { sfxVolume: number; musicVolume: number }): number {
  return Math.max(0, Math.min(1, bus === 'sfx' ? prefs.sfxVolume : prefs.musicVolume))
}
