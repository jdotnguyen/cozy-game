#!/usr/bin/env node
// Copies every model and texture from the unzipped Kenney 3D packs in ~/Downloads into
// public/assets/<pack>/, writes the typed model catalog (src/assets/catalog.generated.ts) and
// CREDITS.md, then imports the curated audio.
// Usage: npm run import-assets   (override the source folder with KENNEY_DIR)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { missingMusic, planModels, projectAudio, renderCatalog, renderCredits } from './asset-plan.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = process.env.KENNEY_DIR ?? path.join(os.homedir(), 'Downloads')
const outRoot = path.join(root, 'public', 'assets')
const catalogFile = path.join(root, 'src', 'assets', 'catalog.generated.ts')

/**
 * Optional Kenney audio packs (task 13.1). Copied to public/assets/audio/sfx/<pack>/ when present;
 * missing packs are skipped with a note (the game falls back to synthesised placeholder sounds).
 * Reference files in src/audio/sounds.ts SOUND_FILES as "<pack>/<file>.ogg".
 */
export const AUDIO_PACKS = {
  impact: { title: 'Impact Sounds', folder: 'kenney_impact-sounds' },
  interface: { title: 'Interface Sounds', folder: 'kenney_interface-sounds' },
  rpg: { title: 'RPG Audio', folder: 'kenney_rpg-audio' },
  jingles: { title: 'Music Jingles', folder: 'kenney_music-jingles' },
}

function findOggs(dir) {
  const out = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...findOggs(p))
    else if (e.name.toLowerCase().endsWith('.ogg')) out.push(p)
  }
  return out
}

function importAudio() {
  for (const [id, pack] of Object.entries(AUDIO_PACKS)) {
    const dir = path.join(srcRoot, pack.folder)
    const dest = path.join(outRoot, 'audio', 'sfx', id)
    if (!fs.existsSync(dir)) {
      const fallback = fs.existsSync(dest) ? 'keeping the files already in the project' : 'using placeholder sounds'
      console.log(`import-assets: optional audio pack "${pack.title}" not found (${pack.folder}); ${fallback}`)
      continue
    }
    fs.rmSync(dest, { recursive: true, force: true })
    fs.mkdirSync(dest, { recursive: true })
    for (const f of findOggs(dir)) fs.copyFileSync(f, path.join(dest, path.basename(f)))
  }
}

/**
 * Music: a hand-picked handful from Open Lofi (https://github.com/btahir/open-lofi, CC0 1.0), unzipped
 * to ~/Downloads/openlofi. The full pack is ~530 MB, so only these are copied. Keep this list in
 * step with src/audio/tracks.ts (a test checks every listed track exists in public/).
 */
export const MUSIC = {
  folder: 'openlofi',
  files: [
    'a-taste-of-spring', 'pancakes-in-the-sun', 'hammock-in-the-shade', 'spring-garden-loops', 'porchlight-golden-hour',
    'fireplace-loop', 'moonlit-moss', 'warm-constellations',
  ],
}

function importMusic() {
  const dir = path.join(srcRoot, MUSIC.folder)
  const dest = path.join(outRoot, 'audio', 'music')
  if (!fs.existsSync(dir)) {
    const fallback = fs.existsSync(dest) ? 'keeping the files already in the project' : 'the game will play without music'
    console.log(`import-assets: optional music folder not found (${MUSIC.folder}); ${fallback}`)
    return
  }
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(dest, { recursive: true })
  for (const f of MUSIC.files) fs.copyFileSync(path.join(dir, `${f}.mp3`), path.join(dest, `${f}.mp3`))
}

function fail(msg) {
  console.error(`import-assets: ${msg}`)
  process.exit(1)
}

function main() {
  // Check every source before touching the output, so a bad one leaves public/assets intact.
  let plan
  try {
    plan = planModels(srcRoot)
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e))
  }

  const missing = missingMusic(srcRoot, MUSIC)
  if (missing.length) fail(`music folder ${path.join(srcRoot, MUSIC.folder)} is missing: ${missing.join(', ')}`)

  for (const id of Object.keys(plan.models)) fs.rmSync(path.join(outRoot, id), { recursive: true, force: true })
  for (const [src, dest] of plan.copies) {
    const out = path.join(outRoot, dest)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    // Kenney ships CRLF text (Nature Kit even has doubled CRs); the repo stores LF.
    if (out.endsWith('.txt')) fs.writeFileSync(out, fs.readFileSync(src, 'utf8').replace(/\r+\n/g, '\n'))
    else fs.copyFileSync(src, out)
  }
  fs.writeFileSync(catalogFile, renderCatalog(plan.models))

  importAudio()
  importMusic()
  const credits = renderCredits(plan.models, projectAudio(outRoot, AUDIO_PACKS, MUSIC))
  fs.writeFileSync(path.join(outRoot, 'CREDITS.md'), credits)
  const count = Object.values(plan.models).reduce((n, names) => n + names.length, 0)
  console.log(`import-assets: ${count} models from ${Object.keys(plan.models).length} packs (${plan.copies.length} files) into ${path.relative(root, outRoot)}`)
}

main()
