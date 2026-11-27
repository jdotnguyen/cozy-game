#!/usr/bin/env node
// Copies the allowlisted Kenney models (GLB + their shared texture atlases) from the
// unzipped packs in ~/Downloads into public/assets/<pack>/ and writes CREDITS.md.
// Usage: npm run import-assets   (override the source folder with KENNEY_DIR)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = process.env.KENNEY_DIR ?? path.join(os.homedir(), 'Downloads')
const outRoot = path.join(root, 'public', 'assets')

const range = (prefix, from, to) =>
  Array.from({ length: to.charCodeAt(0) - from.charCodeAt(0) + 1 }, (_, i) => prefix + String.fromCharCode(from.charCodeAt(0) + i))

/** pack id -> { folder, glbDir (relative), textures: [[src, dest]], models: [...] } */
export const PACKS = {
  survival: {
    title: 'Survival Kit',
    folder: 'kenney_survival-kit',
    glbDir: 'Models/GLB format',
    textures: [['Models/GLB format/Textures/colormap.png', 'Textures/colormap.png']],
    models: [
      'tree', 'tree-tall', 'tree-autumn', 'tree-autumn-tall', 'tree-trunk', 'tree-autumn-trunk', 'tree-log', 'tree-log-small',
      'resource-wood', 'resource-planks', 'resource-stone', 'resource-stone-large',
      'rock-a', 'rock-b', 'rock-c', 'rock-flat-grass',
      'box', 'box-large', 'box-open', 'chest', 'barrel', 'bucket',
      'workbench', 'workbench-grind', 'workbench-anvil',
      'structure', 'structure-roof', 'structure-floor', 'structure-canvas', 'floor',
      'signpost', 'signpost-single', 'fence', 'fence-doorway',
      'tool-axe', 'tool-shovel', 'tool-hammer',
      'grass', 'grass-large', 'patch-grass', 'campfire-pit',
    ],
  },
  suburban: {
    title: 'City Kit Suburban (2.0)',
    folder: 'kenney_city-kit-suburban_20',
    glbDir: 'Models/GLB format',
    textures: [
      ['Models/GLB format/Textures/colormap.png', 'Textures/colormap.png'],
      ['Models/Textures/variation-a.png', 'Textures/variation-a.png'],
      ['Models/Textures/variation-b.png', 'Textures/variation-b.png'],
      ['Models/Textures/variation-c.png', 'Textures/variation-c.png'],
    ],
    models: [
      ...range('building-type-', 'a', 'u'),
      'fence', 'fence-low', 'fence-1x2', 'path-long', 'path-short', 'path-stones-long', 'path-stones-short', 'path-stones-messy',
      'planter', 'tree-large', 'tree-small',
    ],
  },
  commercial: {
    title: 'City Kit Commercial (2.1)',
    folder: 'kenney_city-kit-commercial_2.1',
    glbDir: 'Models/GLB format',
    textures: [['Models/GLB format/Textures/colormap.png', 'Textures/colormap.png']],
    models: ['detail-awning', 'detail-awning-wide', 'detail-parasol-a', 'detail-parasol-b', 'detail-overhang', 'detail-overhang-wide'],
  },
  nature: {
    title: 'Nature Kit',
    folder: 'kenney_nature-kit',
    glbDir: 'Models/GLTF format',
    textures: [],
    models: [
      ...['purple', 'red', 'yellow'].flatMap((c) => ['A', 'B', 'C'].map((v) => `flower_${c}${v}`)),
      'plant_bush', 'plant_bushSmall', 'plant_bushLarge', 'plant_bushDetailed',
      'mushroom_red', 'mushroom_tan', 'grass', 'grass_large', 'lily_large', 'lily_small',
      'stone_smallA', 'stone_smallB', 'stone_smallC', 'pot_small', 'pot_large',
    ],
  },
  characters: {
    title: 'Mini Characters',
    folder: 'kenney_mini-characters',
    glbDir: 'Models/GLB format',
    textures: [['Models/GLB format/Textures/colormap.png', 'Textures/colormap.png']],
    models: [
      ...range('character-female-', 'a', 'f'),
      ...range('character-male-', 'a', 'g'),
      'character-worker', 'character-knight', 'character-robot', 'character-alien',
    ],
  },
}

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
  const found = []
  for (const [id, pack] of Object.entries(AUDIO_PACKS)) {
    const dir = path.join(srcRoot, pack.folder)
    const dest = path.join(outRoot, 'audio', 'sfx', id)
    if (!fs.existsSync(dir)) {
      console.log(`import-assets: optional audio pack "${pack.title}" not found (${pack.folder}); using placeholder sounds`)
      continue
    }
    fs.rmSync(dest, { recursive: true, force: true })
    fs.mkdirSync(dest, { recursive: true })
    for (const f of findOggs(dir)) fs.copyFileSync(f, path.join(dest, path.basename(f)))
    found.push(pack.title)
  }
  return found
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
  if (!fs.existsSync(dir)) {
    console.log(`import-assets: optional music folder not found (${MUSIC.folder}); the game will play without music`)
    return false
  }
  const dest = path.join(outRoot, 'audio', 'music')
  const missing = MUSIC.files.filter((f) => !fs.existsSync(path.join(dir, `${f}.mp3`)))
  if (missing.length) fail(`music folder ${dir} is missing: ${missing.join(', ')}`)
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(dest, { recursive: true })
  for (const f of MUSIC.files) fs.copyFileSync(path.join(dir, `${f}.mp3`), path.join(dest, `${f}.mp3`))
  return true
}

function fail(msg) {
  console.error(`import-assets: ${msg}`)
  process.exit(1)
}

function main() {
  // Validate everything before touching the output so a missing pack leaves public/assets intact.
  const plan = []
  for (const [id, pack] of Object.entries(PACKS)) {
    const packDir = path.join(srcRoot, pack.folder)
    if (!fs.existsSync(packDir)) {
      fail(`missing Kenney pack "${pack.title}". Expected unzipped folder: ${packDir}\n` +
        `Download it from https://kenney.nl/assets and unzip it there, or set KENNEY_DIR.`)
    }
    for (const m of pack.models) {
      const src = path.join(packDir, pack.glbDir, `${m}.glb`)
      if (!fs.existsSync(src)) fail(`"${pack.title}" has no model ${m}.glb (looked in ${src})`)
      plan.push([src, path.join(outRoot, id, `${m}.glb`)])
    }
    for (const [s, d] of pack.textures) {
      const src = path.join(packDir, s)
      if (!fs.existsSync(src)) fail(`"${pack.title}" is missing texture ${s}`)
      plan.push([src, path.join(outRoot, id, d)])
    }
    plan.push([path.join(packDir, 'License.txt'), path.join(outRoot, id, 'License.txt')])
  }

  for (const id of Object.keys(PACKS)) fs.rmSync(path.join(outRoot, id), { recursive: true, force: true })
  for (const [src, dest] of plan) {
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.copyFileSync(src, dest)
  }

  const audio = importAudio()
  const music = importMusic()
  const credits = [
    '# Credits',
    '',
    '3D models by [Kenney](https://www.kenney.nl), licensed CC0 1.0 (public domain):',
    '',
    ...Object.values(PACKS).map((p) => `- ${p.title}: https://kenney.nl/assets/${p.folder.replace(/^kenney_/, '').replace(/_[\d.]+$/, '')}`),
    '',
    ...(audio.length ? ['Sound effects by Kenney, CC0 1.0:', '', ...audio.map((t) => `- ${t}`), ''] : []),
    'Saw sound (audio/sfx/generated/) generated with ElevenLabs (https://elevenlabs.io) via scripts/gen-sfx.mjs.',
    '',
    music
      ? 'Music from Open Lofi by btahir (https://github.com/btahir/open-lofi), CC0 1.0. Track list: src/audio/tracks.ts.'
      : 'Music: see src/audio/tracks.ts (each track lists its author and licence).',
    '',
    'Kenney asks for nothing, but credit is appreciated. Thank you, Kenney!',
    '',
  ].join('\n')
  fs.writeFileSync(path.join(outRoot, 'CREDITS.md'), credits)
  console.log(`import-assets: copied ${plan.length} files into ${path.relative(root, outRoot)}`)
}

main()
