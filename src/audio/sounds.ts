// Sound slots and the sim-event -> sound mapping (art-and-audio spec).
// Files come from the Kenney audio packs (CC0), copied by `npm run import-assets` into
// public/assets/audio/sfx/<pack>/. A slot with no files falls back to a synthesised placeholder.
import type { SimEvent } from '../sim'

export type Sfx = 'chop' | 'fell' | 'saw' | 'mine' | 'pickup' | 'drop' | 'place' | 'build' | 'coin' | 'deliver' | 'craft' | 'hired' | 'fanfare' | 'bump' | 'click' | 'chime' | 'levelUp' | 'star' | 'uiConfirm' | 'uiBack' | 'uiToggle' | 'uiOpen' | 'uiClose'

const series = (pack: string, name: string, from: number, to: number, pad = 3) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${pack}/${name}${String(from + i).padStart(pad, '0')}.ogg`)

/** Files per slot, as "<pack>/<file>.ogg"; one is picked at random (with slight pitch variation). */
export const SOUND_FILES: Record<Sfx, string[]> = {
  chop: series('impact', 'impactWood_medium_', 0, 4),
  fell: series('impact', 'impactWood_heavy_', 0, 4),
  // Generated with ElevenLabs (npm run gen-sfx); no Kenney pack has a saw.
  saw: ['generated/saw_1.mp3', 'generated/saw_2.mp3', 'generated/saw_3.mp3'],
  mine: series('impact', 'impactMining_', 0, 4),
  pickup: ['rpg/handleSmallLeather.ogg', 'rpg/handleSmallLeather2.ogg'],
  drop: series('impact', 'impactSoft_medium_', 0, 4),
  place: series('interface', 'drop_', 1, 4),
  build: ['interface/confirmation_001.ogg', 'interface/confirmation_002.ogg'],
  coin: ['rpg/handleCoins.ogg', 'rpg/handleCoins2.ogg'],
  deliver: series('impact', 'impactPlank_medium_', 0, 4),
  craft: ['interface/pluck_001.ogg', 'interface/pluck_002.ogg'],
  hired: series('interface', 'question_', 1, 4),
  fanfare: ['jingles/jingles_PIZZI00.ogg'],
  bump: ['interface/back_001.ogg', 'interface/back_002.ogg'],
  click: series('interface', 'click_', 1, 3),
  // Goal chime and the celebration jingles (Kenney jingles pack; levelUp is the longer one).
  chime: ['interface/glass_002.ogg', 'interface/glass_003.ogg'],
  levelUp: ['jingles/jingles_PIZZI03.ogg'],
  star: ['jingles/jingles_HIT04.ogg'],
  // Interface sounds by button kind (art-and-audio Sound; ui-foundation design decision 5).
  uiConfirm: series('interface', 'confirmation_', 3, 4),
  uiBack: series('interface', 'back_', 3, 4),
  uiToggle: series('interface', 'toggle_', 1, 4),
  uiOpen: series('interface', 'open_', 1, 4),
  uiClose: series('interface', 'close_', 1, 4),
}

/** Slots that play at their natural pitch (melodic jingles sound wrong pitch-shifted). */
export const FIXED_PITCH: ReadonlySet<Sfx> = new Set(['fanfare', 'levelUp', 'star'])

/** Placeholder synth recipes: [frequency Hz, end frequency Hz, duration s, waveform, gain]. */
export const SYNTH: Record<Sfx, [number, number, number, OscillatorType, number]> = {
  chop: [220, 120, 0.09, 'square', 0.18],
  fell: [160, 70, 0.22, 'triangle', 0.25],
  saw: [300, 260, 0.3, 'sawtooth', 0.12],
  mine: [520, 300, 0.08, 'triangle', 0.2],
  pickup: [520, 880, 0.08, 'sine', 0.22],
  drop: [400, 220, 0.09, 'sine', 0.2],
  place: [330, 440, 0.1, 'triangle', 0.22],
  build: [440, 880, 0.25, 'triangle', 0.25],
  coin: [988, 1319, 0.12, 'square', 0.12],
  deliver: [300, 360, 0.08, 'triangle', 0.18],
  craft: [660, 990, 0.15, 'triangle', 0.2],
  hired: [660, 880, 0.18, 'sine', 0.25],
  fanfare: [523, 1047, 0.35, 'triangle', 0.25],
  bump: [180, 140, 0.1, 'sine', 0.2],
  click: [800, 800, 0.03, 'sine', 0.12],
  chime: [1319, 1760, 0.3, 'sine', 0.18],
  levelUp: [523, 1319, 0.5, 'triangle', 0.25],
  star: [880, 1760, 0.4, 'triangle', 0.25],
  uiConfirm: [660, 990, 0.12, 'triangle', 0.18],
  uiBack: [520, 390, 0.1, 'sine', 0.16],
  uiToggle: [700, 900, 0.05, 'square', 0.08],
  uiOpen: [440, 660, 0.09, 'sine', 0.16],
  uiClose: [660, 440, 0.09, 'sine', 0.16],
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
      case 'treeFelled': at('fell', e.x, e.z); break
      case 'pickup': if (e.playerId === localPlayer) out.push({ sfx: 'pickup', gain: 1 }); break
      case 'drop': at('drop', e.x, e.z); break
      case 'place': at('place', e.x, e.z); break
      case 'deliver': at('deliver', e.x, e.z); break
      case 'sawmillLoaded': at('saw', e.x, e.z); break
      case 'buildComplete': at('build', e.x, e.z); break
      case 'coins': at('coin', e.x, e.z); break
      case 'crafted': if (e.playerId === localPlayer) out.push({ sfx: 'craft', gain: 1 }); break
      case 'hired': out.push({ sfx: 'hired', gain: 1 }); break
      case 'requestFulfilled': out.push({ sfx: 'fanfare', gain: 1 }); break
      // A soft chime for a walker arriving; a warmer cue when a train brings them. Coins pop where they buy.
      case 'visitorArrived': out.push({ sfx: e.train ? 'hired' : 'chime', gain: 0.5 }); break
      case 'visitorBought': at('coin', e.x, e.z); break
      case 'tierReached': out.push({ sfx: 'fanfare', gain: 1 }); break
      case 'levelUp': out.push({ sfx: 'levelUp', gain: 1 }); break
      case 'star': out.push({ sfx: 'star', gain: 1 }); break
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
