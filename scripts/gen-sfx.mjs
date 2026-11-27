#!/usr/bin/env node
// Generates sound effects the Kenney packs don't have, with the ElevenLabs sound-effects API.
// Reads ELEVENLABS_API_KEY from .env (git-ignored) or the environment; the key is never printed.
// Output: public/assets/audio/sfx/generated/<id>_<n>.mp3 (committed, so the game never calls the API).
// Usage: npm run gen-sfx            (skips files that already exist)
//        npm run gen-sfx -- --force (regenerates everything; spends ElevenLabs credits)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'public', 'assets', 'audio', 'sfx', 'generated')

/** id -> prompt, length in seconds and how many variations (one is picked at random in game). */
export const SOUNDS = {
  saw: {
    prompt: 'Hand saw cutting into a wooden log: three quick back-and-forth saw strokes, crisp and warm, cozy cartoon game sound effect, close up, no music, no background noise',
    seconds: 1.4,
    variations: 3,
  },
}

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim()
  const envFile = path.join(root, '.env')
  if (!fs.existsSync(envFile)) return null
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*ELEVENLABS_API_KEY\s*=\s*(.*)\s*$/.exec(line)
    if (m) return m[1].replace(/^['"]|['"]$/g, '').trim() || null
  }
  return null
}

async function generate(key, { prompt, seconds }) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: prompt, duration_seconds: seconds, prompt_influence: 0.6 }),
  })
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300)
    throw new Error(`ElevenLabs answered ${res.status}: ${body}`)
  }
  return Buffer.from(await res.arrayBuffer())
}

async function main() {
  const key = apiKey()
  if (!key) {
    console.error('gen-sfx: no ELEVENLABS_API_KEY in .env or the environment')
    process.exit(1)
  }
  const force = process.argv.includes('--force')
  fs.mkdirSync(outDir, { recursive: true })
  for (const [id, spec] of Object.entries(SOUNDS)) {
    for (let n = 1; n <= spec.variations; n++) {
      const file = path.join(outDir, `${id}_${n}.mp3`)
      if (!force && fs.existsSync(file)) {
        console.log(`gen-sfx: ${path.basename(file)} exists, skipping`)
        continue
      }
      const audio = await generate(key, spec)
      fs.writeFileSync(file, audio)
      console.log(`gen-sfx: wrote ${path.relative(root, file)} (${(audio.length / 1024).toFixed(0)} KB)`)
    }
  }
}

main().catch((e) => {
  console.error(`gen-sfx: ${e.message}`)
  process.exit(1)
})
