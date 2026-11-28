import { describe, expect, it } from 'vitest'
import { Floor } from '../sim'
import { floorPreviewColor } from './previewColors'

describe('floorPreviewColor', () => {
  it('draws roads and paths but not bare ground', () => {
    expect(floorPreviewColor(Floor.Road)).not.toBeNull()
    expect(floorPreviewColor(Floor.Path)).not.toBeNull()
    expect(floorPreviewColor(Floor.None)).toBeNull()
  })
})
