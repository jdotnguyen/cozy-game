// Music tracks and their credits. Files live in public/assets/audio/music/, copied by
// `npm run import-assets` (scripts/import-assets.mjs MUSIC lists the same files).
export interface MusicTrack {
  /** Path under /assets/audio/music/ */
  file: string
  title: string
  author: string
  license: string
  url?: string
  /** When to prefer this track. */
  mood: 'day' | 'night' | 'any'
}

const OPEN_LOFI = { author: 'btahir (Open Lofi)', license: 'CC0 1.0', url: 'https://github.com/btahir/open-lofi' }

const lofi = (slug: string, title: string, mood: MusicTrack['mood']): MusicTrack => ({ file: `${slug}.mp3`, title, mood, ...OPEN_LOFI })

export const MUSIC_TRACKS: MusicTrack[] = [
  lofi('a-taste-of-spring', 'A Taste of Spring', 'day'),
  lofi('pancakes-in-the-sun', 'Pancakes in the Sun', 'day'),
  lofi('hammock-in-the-shade', 'Hammock in the Shade', 'day'),
  lofi('spring-garden-loops', 'Spring Garden Loops', 'day'),
  lofi('porchlight-golden-hour', 'Porchlight Golden Hour', 'day'),
  lofi('fireplace-loop', 'Fireplace Loop', 'night'),
  lofi('moonlit-moss', 'Moonlit Moss', 'night'),
  lofi('warm-constellations', 'Warm Constellations', 'night'),
]

export const MUSIC_CREDITS = MUSIC_TRACKS.map(({ title, author, license, url }) => ({ title, author, license, url }))

/** Next track for a mood: a different one from `current` when the mood has more than one. */
export function nextTrack(mood: 'day' | 'night', current: MusicTrack | null, rand: number): MusicTrack | undefined {
  let pool = MUSIC_TRACKS.filter((t) => t.mood === mood || t.mood === 'any')
  if (!pool.length) pool = MUSIC_TRACKS
  if (pool.length > 1 && current) pool = pool.filter((t) => t !== current)
  return pool[Math.floor(rand * pool.length) % Math.max(1, pool.length)]
}
