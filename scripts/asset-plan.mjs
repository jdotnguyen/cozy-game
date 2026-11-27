// Works out what a model import copies, without writing anything, so a bad or missing pack is
// reported before public/assets is touched. Used by import-assets.mjs.
import fs from 'node:fs'
import path from 'node:path'

const kenney = (slug) => `https://kenney.nl/assets/${slug}`

/** pack id -> where to find it. Every GLB and texture in the pack is imported. */
export const PACKS = {
  survival: { title: 'Survival Kit', url: kenney('survival-kit'), folder: 'kenney_survival-kit', glbDir: 'Models/GLB format' },
  suburban: { title: 'City Kit Suburban', url: kenney('city-kit-suburban'), folder: 'kenney_city-kit-suburban_20', glbDir: 'Models/GLB format' },
  commercial: { title: 'City Kit Commercial', url: kenney('city-kit-commercial'), folder: 'kenney_city-kit-commercial_2.1', glbDir: 'Models/GLB format' },
  industrial: { title: 'City Kit Industrial', url: kenney('city-kit-industrial'), folder: 'kenney_city-kit-industrial_2.0', glbDir: 'Models/GLB format' },
  nature: { title: 'Nature Kit', url: kenney('nature-kit'), folder: 'kenney_nature-kit', glbDir: 'Models/GLTF format' },
  characters: { title: 'Mini Characters', url: kenney('mini-characters'), folder: 'kenney_mini-characters', glbDir: 'Models/GLB format' },
  train: { title: 'Train Kit', url: kenney('train-kit'), folder: 'kenney_train-kit', glbDir: 'Models/GLB format' },
  car: { title: 'Car Kit', url: kenney('car-kit'), folder: 'kenney_car-kit', glbDir: 'Models/GLB format' },
  food: { title: 'Food Kit', url: kenney('food-kit'), folder: 'kenney_food-kit', glbDir: 'Models/GLB format' },
  furniture: { title: 'Furniture Kit', url: kenney('furniture-kit'), folder: 'kenney_furniture-kit', glbDir: 'Models/GLTF format' },
  coaster: { title: 'Coaster Kit', url: kenney('coaster-kit'), folder: 'kenney_coaster-kit', glbDir: 'Models/GLB format' },
  watercraft: { title: 'Watercraft Kit', url: kenney('watercraft-kit'), folder: 'kenney_watercraft-pack', glbDir: 'Models/GLB format' },
}

/** Folders (besides `<glbDir>/Textures`) that hold a pack's extra colour variations. */
const EXTRA_TEXTURE_DIR = 'Models/Textures'

/** Plain code-unit order, so output does not depend on the machine's locale. */
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile()
const filesIn = (dir, pattern) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => pattern.test(f) && isFile(path.join(dir, f))).sort(byName) : []

/** Relative image paths a GLB loads from disk. */
export function glbImageUris(file) {
  const buf = fs.readFileSync(file)
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${file} is not a GLB file`)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  return (json.images ?? []).map((i) => i.uri).filter((u) => u && !u.startsWith('data:')).map((u) => decodeURIComponent(u))
}

/**
 * Plan the import of every pack. Throws, naming the pack, if one is missing or incomplete.
 * Returns `copies` (source file -> destination relative to public/assets) and the sorted model
 * names per pack.
 */
export function planModels(srcRoot, packs = PACKS) {
  const copies = []
  const models = {}
  for (const [id, pack] of Object.entries(packs)) {
    const packDir = path.join(srcRoot, pack.folder)
    const problem = (msg) =>
      new Error(`Kenney pack "${pack.title}": ${msg}\nExpected the unzipped folder: ${packDir}\n` +
        `Download it from ${pack.url} and unzip it there, or set KENNEY_DIR.`)
    if (!fs.existsSync(packDir)) throw problem('folder not found')

    const glbDir = path.join(packDir, pack.glbDir)
    const glbs = filesIn(glbDir, /\.glb$/i)
    if (glbs.length === 0) throw problem(`no .glb models in ${pack.glbDir}`)
    const license = path.join(packDir, 'License.txt')
    if (!isFile(license)) throw problem('License.txt not found')

    const textures = new Map()
    for (const dir of [path.join(glbDir, 'Textures'), path.join(packDir, EXTRA_TEXTURE_DIR)]) {
      for (const f of filesIn(dir, /\.(png|jpe?g)$/i)) {
        if (!textures.has(`Textures/${f}`)) textures.set(`Textures/${f}`, path.join(dir, f))
      }
    }

    const names = glbs.map((f) => f.replace(/\.glb$/i, ''))
    for (const [i, f] of glbs.entries()) {
      const src = path.join(glbDir, f)
      let uris
      try {
        uris = glbImageUris(src)
      } catch (e) {
        throw problem(`model ${f} could not be read: ${e instanceof Error ? e.message : e}`)
      }
      for (const uri of uris) {
        if (!textures.has(uri)) throw problem(`model ${f} needs the texture ${uri}, which is missing`)
      }
      // The game asks for ".glb", and some web hosts are case-sensitive.
      copies.push([src, `${id}/${names[i]}.glb`])
    }
    for (const [dest, src] of [...textures].sort(([a], [b]) => byName(a, b))) copies.push([src, `${id}/${dest}`])
    copies.push([license, `${id}/License.txt`])
    models[id] = names
  }
  return { copies, models }
}

const quote = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/** Source of src/assets/catalog.generated.ts. */
export function renderCatalog(models, packs = PACKS) {
  return [
    '// Generated by `npm run import-assets` from the Kenney packs. Do not edit.',
    '',
    '/** Every imported model, by pack: public/assets/<pack>/<name>.glb */',
    'export const CATALOG = {',
    ...Object.entries(models).flatMap(([id, names]) => [`  ${id}: [`, ...names.map((n) => `    ${quote(n)},`), '  ],']),
    '} as const',
    '',
    'export const PACK_INFO = {',
    ...Object.keys(models).map((id) => `  ${id}: { title: ${quote(packs[id].title)}, url: ${quote(packs[id].url)} },`),
    '} as const satisfies Record<keyof typeof CATALOG, { title: string; url: string }>',
    '',
    'export type PackId = keyof typeof CATALOG',
    'export type PackFile<P extends PackId> = (typeof CATALOG)[P][number]',
    '/** "<pack>/<name>" for any imported model. */',
    'export type CatalogId = { [P in PackId]: `${P}/${PackFile<P>}` }[PackId]',
    '',
  ].join('\n')
}

/** The model section of public/assets/CREDITS.md. */
export function renderModelCredits(models, packs = PACKS) {
  return [
    '3D models by [Kenney](https://www.kenney.nl), licensed CC0 1.0 (public domain):',
    '',
    ...Object.keys(models).map((id) => `- ${packs[id].title}: ${packs[id].url}`),
  ]
}

/** Listed music files absent from the music folder. No folder at all is fine: music is optional. */
export function missingMusic(srcRoot, music) {
  const dir = path.join(srcRoot, music.folder)
  return fs.existsSync(dir) ? music.files.filter((f) => !isFile(path.join(dir, `${f}.mp3`))) : []
}

/** The audio the project actually holds, whether or not this run imported it. */
export function projectAudio(outRoot, audioPacks, music) {
  const sfx = Object.entries(audioPacks)
    .filter(([id]) => filesIn(path.join(outRoot, 'audio', 'sfx', id), /\.ogg$/i).length > 0)
    .map(([, pack]) => pack.title)
  return { sfx, music: music.files.some((f) => isFile(path.join(outRoot, 'audio', 'music', `${f}.mp3`))) }
}

/** Source of public/assets/CREDITS.md. */
export function renderCredits(models, audio, packs = PACKS) {
  return [
    '# Credits',
    '',
    ...renderModelCredits(models, packs),
    '',
    ...(audio.sfx.length ? ['Sound effects by Kenney, CC0 1.0:', '', ...audio.sfx.map((t) => `- ${t}`), ''] : []),
    'Saw sound (audio/sfx/generated/) generated with ElevenLabs (https://elevenlabs.io) via scripts/gen-sfx.mjs.',
    '',
    audio.music
      ? 'Music from Open Lofi by btahir (https://github.com/btahir/open-lofi), CC0 1.0. Track list: src/audio/tracks.ts.'
      : 'Music: see src/audio/tracks.ts (each track lists its author and licence).',
    '',
    'Kenney asks for nothing, but credit is appreciated. Thank you, Kenney!',
    '',
  ].join('\n')
}
