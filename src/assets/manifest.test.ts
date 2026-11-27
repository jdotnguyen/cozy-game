import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { COMPOSITES, MODELS, modelUrl, type ModelId } from './manifest'
import { NATURE_MATERIAL_REMAP } from './palette'

const publicDir = path.resolve(__dirname, '../../public')

function glbJson(file: string): { materials?: { name?: string }[]; images?: { uri?: string }[] } {
  const buf = fs.readFileSync(file)
  const len = buf.readUInt32LE(12)
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'))
}

describe('asset manifest', () => {
  it('every model path exists under public/assets', () => {
    const missing = (Object.keys(MODELS) as ModelId[]).filter((id) => !fs.existsSync(path.join(publicDir, modelUrl(id))))
    expect(missing).toEqual([])
  })

  it('every texture referenced by a used GLB exists next to it', () => {
    const missing: string[] = []
    for (const id of Object.keys(MODELS) as ModelId[]) {
      const file = path.join(publicDir, modelUrl(id))
      for (const img of glbJson(file).images ?? []) {
        if (img.uri && !fs.existsSync(path.join(path.dirname(file), img.uri))) missing.push(`${id}: ${img.uri}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('composites only reference known models', () => {
    for (const [id, def] of Object.entries(COMPOSITES)) {
      for (const p of def.pieces) expect(MODELS, `${id} uses ${p.model}`).toHaveProperty(p.model)
    }
  })

  it('every Nature Kit material used has a palette remap', () => {
    const missing = new Set<string>()
    for (const [id, def] of Object.entries(MODELS)) {
      if (def.pack !== 'nature') continue
      for (const mat of glbJson(path.join(publicDir, modelUrl(id as ModelId))).materials ?? []) {
        if (mat.name && !(mat.name in NATURE_MATERIAL_REMAP)) missing.add(mat.name)
      }
    }
    expect([...missing]).toEqual([])
  })
})
