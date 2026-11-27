import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PACKS, missingMusic, planModels, projectAudio, renderCatalog, renderCredits, renderModelCredits, type PackSource } from './asset-plan.mjs'

const packs: Record<string, PackSource> = {
  town: { title: 'Town Kit', url: 'https://example.test/town', folder: 'kit_town', glbDir: 'Models/GLB format' },
  plants: { title: 'Plant Kit', url: 'https://example.test/plants', folder: 'kit_plants', glbDir: 'Models/GLTF format' },
}

/** A minimal GLB: header plus a JSON chunk that references the given images. */
function glb(images: string[] = []): Buffer {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, images: images.map((uri) => ({ uri })) }))
  const header = Buffer.alloc(20)
  header.write('glTF', 0, 'ascii')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(20 + json.length, 8)
  header.writeUInt32LE(json.length, 12)
  header.write('JSON', 16, 'ascii')
  return Buffer.concat([header, json])
}

let dir: string
const write = (file: string, data: Buffer | string = 'x') => {
  const p = path.join(dir, file)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, data)
}
const listFiles = () => fs.readdirSync(dir, { recursive: true }).map(String).sort()

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asset-plan-'))
  write('kit_town/License.txt')
  write('kit_town/Models/GLB format/shop.glb', glb(['Textures/colormap.png']))
  write('kit_town/Models/GLB format/house.glb', glb(['Textures/colormap.png']))
  write('kit_town/Models/GLB format/Textures/colormap.png')
  write('kit_town/Models/Textures/variation-a.png')
  write('kit_town/Models/FBX format/shop.fbx')
  write('kit_plants/License.txt')
  write('kit_plants/Models/GLTF format/fern.glb', glb())
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('planModels', () => {
  it('plans every model, texture and licence, sorted', () => {
    const { copies, models } = planModels(dir, packs)
    expect(models).toEqual({ town: ['house', 'shop'], plants: ['fern'] })
    expect(copies.map(([, dest]) => dest)).toEqual([
      'town/house.glb', 'town/shop.glb', 'town/Textures/colormap.png', 'town/Textures/variation-a.png', 'town/License.txt',
      'plants/fern.glb', 'plants/License.txt',
    ])
    for (const [src] of copies) expect(fs.existsSync(src)).toBe(true)
  })

  it('names a missing pack and its expected folder, writing nothing', () => {
    fs.rmSync(path.join(dir, 'kit_plants'), { recursive: true })
    const before = listFiles()
    expect(() => planModels(dir, packs)).toThrow(/Plant Kit[\s\S]*kit_plants/)
    expect(listFiles()).toEqual(before)
  })

  it('names the pack, model and texture when a referenced texture is missing', () => {
    fs.rmSync(path.join(dir, 'kit_town/Models/GLB format/Textures/colormap.png'))
    const before = listFiles()
    expect(() => planModels(dir, packs)).toThrow(/Town Kit[\s\S]*house\.glb[\s\S]*Textures\/colormap\.png/)
    expect(listFiles()).toEqual(before)
  })

  it('rejects a pack with no models', () => {
    fs.rmSync(path.join(dir, 'kit_plants/Models/GLTF format/fern.glb'))
    expect(() => planModels(dir, packs)).toThrow(/Plant Kit.*no \.glb models/)
  })

  it('names the pack and model when a model cannot be read', () => {
    write('kit_plants/Models/GLTF format/fern.glb', glb().subarray(0, 24))
    expect(() => planModels(dir, packs)).toThrow(/Plant Kit[\s\S]*fern\.glb could not be read/)
  })

  it('writes a lower-case extension whatever the source uses', () => {
    write('kit_plants/Models/GLTF format/Moss.GLB', glb())
    const { copies, models } = planModels(dir, packs)
    expect(models.plants).toEqual(['Moss', 'fern'])
    expect(copies.map(([, dest]) => dest)).toContain('plants/Moss.glb')
  })

  it('covers the 12 chosen packs', () => {
    expect(Object.keys(PACKS)).toEqual([
      'survival', 'suburban', 'commercial', 'industrial', 'nature', 'characters',
      'train', 'car', 'food', 'furniture', 'coaster', 'watercraft',
    ])
  })
})

describe('generated files', () => {
  it('lists exactly the planned models in the catalog, in order', () => {
    const { models } = planModels(dir, packs)
    const source = renderCatalog(models, packs)
    const body = source.slice(source.indexOf('export const CATALOG'), source.indexOf('export const PACK_INFO'))
    expect([...body.matchAll(/^ {4}'([^']+)',$/gm)].map((m) => m[1])).toEqual(['house', 'shop', 'fern'])
    expect(source).toContain("town: { title: 'Town Kit', url: 'https://example.test/town' },")
    expect(renderCatalog(models, packs)).toBe(source)
  })

  it('credits every pack with its page', () => {
    const lines = renderModelCredits(planModels(dir, packs).models, packs)
    expect(lines).toContain('- Town Kit: https://example.test/town')
    expect(lines).toContain('- Plant Kit: https://example.test/plants')
  })
})

describe('audio', () => {
  const sfxPacks = { impact: { title: 'Impact Sounds' }, rpg: { title: 'RPG Audio' } }
  const music = { folder: 'lofi', files: ['one', 'two'] }

  it('reports missing music only when the music folder is there', () => {
    expect(missingMusic(dir, music)).toEqual([])
    write('lofi/one.mp3')
    expect(missingMusic(dir, music)).toEqual(['two'])
  })

  it('credits the audio the project holds, not what this run imported', () => {
    const out = path.join(dir, 'out')
    expect(projectAudio(out, sfxPacks, music)).toEqual({ sfx: [], music: false })
    write('out/audio/sfx/rpg/creak.ogg')
    write('out/audio/music/one.mp3')
    const audio = projectAudio(out, sfxPacks, music)
    expect(audio).toEqual({ sfx: ['RPG Audio'], music: true })
    const credits = renderCredits(planModels(dir, packs).models, audio, packs)
    expect(credits).toContain('- RPG Audio')
    expect(credits).toContain('Music from Open Lofi')
    expect(credits).not.toContain('Impact Sounds')
  })
})
