import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CATALOG, PACK_INFO, type PackId } from './catalog.generated'
import { COMPOSITES, MODELS, PACK_RULES, modelDef, modelScale, modelUrl, type ModelId, type ModelRef } from './manifest'
import { PACK_REMAPS } from './palette'
import { DECOR } from '../sim/decor'

const publicDir = path.resolve(__dirname, '../../public')
const packs = Object.keys(CATALOG) as PackId[]
const refsOf = (pack: PackId) => CATALOG[pack].map((f) => `${pack}/${f}` as ModelRef)
const fileOf = (ref: ModelRef) => path.join(publicDir, modelUrl(ref))

function glbJson(file: string): { materials?: { name?: string }[]; images?: { uri?: string }[] } {
  const buf = fs.readFileSync(file)
  const len = buf.readUInt32LE(12)
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'))
}

describe('asset catalog', () => {
  it('matches the model files on disk in both directions', () => {
    for (const pack of packs) {
      const onDisk = fs.readdirSync(path.join(publicDir, 'assets', pack)).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))
      expect([...CATALOG[pack]].sort(), pack).toEqual(onDisk.sort())
    }
  })

  it('has info, rules and a licence for all 12 packs', () => {
    expect(packs).toHaveLength(12)
    expect(Object.keys(PACK_INFO)).toEqual(packs)
    expect(Object.keys(PACK_RULES).sort()).toEqual([...packs].sort())
    for (const pack of packs) expect(fs.existsSync(path.join(publicDir, 'assets', pack, 'License.txt')), pack).toBe(true)
  })

  it('every texture referenced by any model exists next to it', () => {
    const missing: string[] = []
    for (const ref of packs.flatMap(refsOf)) {
      for (const img of glbJson(fileOf(ref)).images ?? []) {
        if (img.uri && !fs.existsSync(path.join(path.dirname(fileOf(ref)), decodeURIComponent(img.uri)))) missing.push(`${ref}: ${img.uri}`)
      }
    }
    expect(missing).toEqual([])
  }, 30_000)

  it('every material of a recoloured pack has a palette remap', () => {
    const recoloured = packs.filter((p) => PACK_RULES[p].recolor)
    expect(recoloured.sort()).toEqual(['furniture', 'nature'])
    for (const pack of recoloured) {
      const remap = PACK_REMAPS[pack] ?? {}
      const missing = new Set<string>()
      for (const ref of refsOf(pack)) {
        for (const mat of glbJson(fileOf(ref)).materials ?? []) {
          if (mat.name && !(mat.name in remap)) missing.add(mat.name)
        }
      }
      expect([...missing], pack).toEqual([])
    }
  })
})

describe('modelDef', () => {
  it('returns the curated entry for a game id', () => {
    expect(modelDef('stump')).toBe(MODELS.stump)
  })

  it('builds a default from the pack rules for any catalog id, and reuses it', () => {
    const chair = modelDef('furniture/chair')
    expect(chair).toEqual({ pack: 'furniture', file: 'chair', footprint: [1, 1], recolor: true, center: true })
    expect(modelDef('furniture/chair')).toBe(chair)
    expect(modelDef('food/bread')).toEqual({ pack: 'food', file: 'bread', footprint: [1, 1] })
    expect(modelUrl('food/bread')).toBe('/assets/food/bread.glb')
    expect(modelScale('food/bread', 2)).toEqual([0.8, 0.8, 0.8])
  })
})

describe('asset manifest', () => {
  it('every curated model path exists under public/assets', () => {
    expect((Object.keys(MODELS) as ModelId[]).filter((id) => !fs.existsSync(fileOf(id)))).toEqual([])
  })

  it('curated entries agree with their file on recolour and centring', () => {
    for (const id of Object.keys(MODELS) as ModelId[]) {
      const entry = modelDef(id)
      const byFile = modelDef(`${entry.pack}/${entry.file}` as ModelRef)
      expect([entry.recolor, entry.center], id).toEqual([byFile.recolor, byFile.center])
    }
  })

  it('composites only reference models that exist', () => {
    for (const [id, def] of Object.entries(COMPOSITES)) {
      for (const p of def.pieces) expect(fs.existsSync(fileOf(p.model)), `${id} uses ${p.model}`).toBe(true)
    }
  })
})

describe('decoration pieces (task 7.1)', () => {
  it('every piece uses a model in the catalog, with its file on disk', () => {
    const all = new Set(packs.flatMap(refsOf))
    for (const [id, def] of Object.entries(DECOR)) {
      expect(all.has(def.model as ModelRef), `${id}: ${def.model}`).toBe(true)
      expect(fs.existsSync(fileOf(def.model as ModelRef)), id).toBe(true)
    }
  })
})
