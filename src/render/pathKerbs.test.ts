// connected-paths task 1.1: the kerb rule.
import { describe, expect, it } from 'vitest'
import { pathKerbs, type Corner, type Side } from './pathKerbs'

/**
 * A small map from rows of characters: '#' path, 'R' road, 'Q' Town Square, '.' anything else.
 * Paths join paths, road and square.
 */
function kerbsOf(rows: string[]) {
  const h = rows.length
  const w = rows[0]!.length
  const cell = (i: number) => rows[Math.floor(i / w)]![i % w]!
  const k = pathKerbs(w, h, (i) => cell(i) === '#', (i) => '#RQ'.includes(cell(i)))
  const xz = (i: number) => `${i % w},${Math.floor(i / w)}`
  const edgesAt = (x: number, z: number): Side[] => k.edges.filter((e) => xz(e.tile) === `${x},${z}`).map((e) => e.side).sort()
  const capsAt = (x: number, z: number): Corner[] => k.caps.filter((c) => xz(c.tile) === `${x},${z}`).map((c) => c.corner).sort()
  return { k, edgesAt, capsAt }
}

describe('pathKerbs', () => {
  it('a single tile gets a kerb on all four sides and no caps', () => {
    const { k, edgesAt } = kerbsOf(['...', '.#.', '...'])
    expect(k.slabs).toHaveLength(1)
    expect(edgesAt(1, 1)).toEqual(['e', 'n', 's', 'w'])
    expect(k.caps).toEqual([])
  })

  it('a straight lane gets side kerbs, closed ends and no kerb between its tiles', () => {
    const { k, edgesAt } = kerbsOf(['.......', '.#####.', '.......'])
    expect(edgesAt(1, 1)).toEqual(['n', 's', 'w'])
    expect(edgesAt(3, 1)).toEqual(['n', 's'])
    expect(edgesAt(5, 1)).toEqual(['e', 'n', 's'])
    expect(k.edges).toHaveLength(5 * 2 + 2)
    expect(k.caps).toEqual([])
  })

  it('an L shape gets exactly one cap, on the inside of the turn', () => {
    const { k, edgesAt, capsAt } = kerbsOf(['.....', '.#...', '.#...', '.###.', '.....'])
    expect(edgesAt(1, 3)).toEqual(['s', 'w']) // the corner tile: kerbs on its outer sides
    expect(capsAt(1, 3)).toEqual(['ne'])
    expect(k.caps).toHaveLength(1)
  })

  it('a T gets caps in its two inner corners, a crossing in all four', () => {
    const t = kerbsOf(['.....', '.###.', '..#..', '..#..'])
    expect(t.capsAt(2, 1)).toEqual(['se', 'sw'])
    expect(t.k.caps).toHaveLength(2)
    const x = kerbsOf(['.....', '..#..', '.###.', '..#..', '.....'])
    expect(x.edgesAt(2, 2)).toEqual([])
    expect(x.capsAt(2, 2)).toEqual(['ne', 'nw', 'se', 'sw'])
    expect(x.k.caps).toHaveLength(4)
  })

  it('a 2-wide lane and a 3x3 plaza have no kerbs or caps inside them', () => {
    const lane = kerbsOf(['......', '.####.', '.####.', '......'])
    expect(lane.edgesAt(2, 1)).toEqual(['n'])
    expect(lane.edgesAt(2, 2)).toEqual(['s'])
    expect(lane.k.caps).toEqual([])
    const plaza = kerbsOf(['.....', '.###.', '.###.', '.###.', '.....'])
    expect(plaza.edgesAt(2, 2)).toEqual([])
    expect(plaza.k.edges).toHaveLength(12) // just the outline
    expect(plaza.k.caps).toEqual([])
  })

  it('a path has no kerb where it meets the road or the Town Square', () => {
    const { edgesAt, capsAt } = kerbsOf(['.QQQ.', '.###R', '.....'])
    expect(edgesAt(2, 1)).toEqual(['s'])
    expect(edgesAt(3, 1)).toEqual(['s'])
    expect(edgesAt(1, 1)).toEqual(['s', 'w']) // the square is north (joined); only the west is grass
    expect(capsAt(3, 1)).toEqual([]) // square north, road east: no kerbs meet in that corner, so no cap
  })

  it('tiles off the map never join, so a path on the edge is kerbed there', () => {
    const { edgesAt } = kerbsOf(['##', '..'])
    expect(edgesAt(0, 0)).toEqual(['n', 's', 'w'])
  })

  it('the same input always gives the same output', () => {
    const rows = ['.Q#..', '.##R.', '..#..']
    expect(kerbsOf(rows).k).toEqual(kerbsOf(rows).k)
  })
})
