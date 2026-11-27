// Howler-based audio with separate effects and music buses (design.md, Decision 12).
import { Howl, Howler } from 'howler'
import { getPrefs } from '../game/settings'
import { busVolume, FIXED_PITCH, SOUND_FILES, SYNTH, type Sfx } from './sounds'
import { MUSIC_TRACKS, nextTrack, type MusicTrack } from './tracks'

const howls = new Map<string, Howl>()
let music: { track: MusicTrack; howl: Howl; mood: 'day' | 'night' } | null = null

/** Plays-per-sound counter, exposed for automated checks. */
export const audioStats: Record<string, number> = {}

function howlFor(src: string): Howl {
  let h = howls.get(src)
  if (!h) {
    h = new Howl({ src: [src], preload: true })
    howls.set(src, h)
  }
  return h
}

let ownCtx: AudioContext | null = null

/** Howler only creates its AudioContext once a file loads; the placeholder synth needs one regardless. */
function audioContext(): AudioContext | null {
  const hc = Howler.ctx as AudioContext | undefined
  if (hc) return hc
  if (!ownCtx && typeof AudioContext !== 'undefined') ownCtx = new AudioContext()
  if (ownCtx?.state === 'suspended') void ownCtx.resume()
  return ownCtx
}

function synth(sfx: Sfx, volume: number): void {
  const ctx = audioContext()
  if (!ctx || ctx.state !== 'running') return
  const [f0, f1, dur, type, gain] = SYNTH[sfx]
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f0, ctx.currentTime)
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), ctx.currentTime + dur)
  g.gain.setValueAtTime(gain * volume, ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
  osc.connect(g).connect(ctx === (Howler.ctx as AudioContext | undefined) && Howler.masterGain ? Howler.masterGain : ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + dur + 0.02)
}

/** Play a sound effect on the effects bus. `gain` is distance attenuation (0..1). */
export function playSfx(sfx: Sfx, gain = 1): void {
  const vol = busVolume('sfx', getPrefs()) * gain
  audioStats[sfx] = (audioStats[sfx] ?? 0) + 1
  if (vol <= 0) return
  const files = SOUND_FILES[sfx]
  if (files.length) {
    const src = files[Math.floor(Math.random() * files.length)] as string
    const h = howlFor(`/assets/audio/sfx/${src}`)
    const id = h.play()
    h.volume(vol, id)
    if (!FIXED_PITCH.has(sfx)) h.rate(0.92 + Math.random() * 0.16, id)
  } else {
    synth(sfx, vol)
  }
}

const FADE_MS = 2500

/** Crossfade from whatever is playing to the next track for `mood`. */
function startTrack(mood: 'day' | 'night'): void {
  const want = nextTrack(mood, music?.track ?? null, Math.random())
  if (!want) return
  const vol = busVolume('music', getPrefs())
  const old = music
  const howl = new Howl({ src: [`/assets/audio/music/${want.file}`], volume: 0, html5: true })
  // A playlist, not a loop: when a track ends, the next one for the current time of day follows.
  howl.once('end', () => {
    if (music?.howl === howl) startTrack(music.mood)
  })
  howl.play()
  howl.fade(0, vol, FADE_MS)
  music = { track: want, howl, mood }
  if (old) {
    old.howl.fade(old.howl.volume(), 0, FADE_MS)
    setTimeout(() => old.howl.unload(), FADE_MS + 100)
  }
}

/** Keep music playing and suited to the time of day (switches on dawn and dusk). No tracks = silence. */
export function updateMusic(mood: 'day' | 'night'): void {
  if (!MUSIC_TRACKS.length) return
  if (!music || music.mood !== mood) startTrack(mood)
}

/** Apply bus volumes after a settings change: music only touches music, effects only effects. */
export function applyVolumes(): void {
  if (music) music.howl.volume(busVolume('music', getPrefs()))
}

export function stopMusic(): void {
  music?.howl.unload()
  music = null
}
