import { jsonEqual, useSimSelector } from '../game/hooks'
import type { ItemKind } from '../sim'
import { ItemVisual } from './CarriedItem'

/** Item piles on the ground. A pile shows 1-3 copies of its item depending on size. */
export function Piles() {
  const piles = useSimSelector(
    (s) => Object.values(s.entities).flatMap((e) => (e.kind === 'pile' ? [{ id: e.id, x: e.x, z: e.z, item: e.item, n: Math.min(3, Math.ceil(e.qty / 4)) }] : [])),
    jsonEqual,
  )
  return (
    <>
      {piles.map((p) => (
        <group key={p.id} position={[p.x, 0, p.z]}>
          {Array.from({ length: p.n }, (_, i) => (
            <group key={i} position={[(i % 2) * 0.18 - 0.09, Math.floor(i / 2) * 0.12 + (i === 2 ? 0.08 : 0), i === 1 ? 0.12 : 0]} rotation-y={i * 0.9}>
              <ItemVisual item={p.item as ItemKind} />
            </group>
          ))}
        </group>
      ))}
    </>
  )
}
