// Music tracks and their credits. Empty until the user picks free-licence tracks (task 13.1):
// drop the files in public/assets/audio/music/ and add an entry here.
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

export const MUSIC_TRACKS: MusicTrack[] = []

export const MUSIC_CREDITS = MUSIC_TRACKS.map(({ title, author, license, url }) => ({ title, author, license, url }))
