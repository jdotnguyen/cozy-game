import { applesShown, wheatStage } from './growth'
import { Model } from './models'

const ROWS = [-1, 0, 1]
const COLS = [-1.2, -0.6, 0, 0.6, 1.2]

/** Wheat field (3x3): dirt rows that sprout through Nature Kit wheat stages A then B. `step` is a growth step. */
export function WheatFieldVisual({ step }: { step: number }) {
  const stage = wheatStage(step)
  return (
    <>
      {ROWS.map((z) => (
        <Model key={`row${z}`} id="nature/crops_dirtRow" position={[0, 0, z]} scale={[1.25, 1, 0.6]} />
      ))}
      {stage !== 'none' &&
        ROWS.flatMap((z) =>
          COLS.map((x) => (
            <Model key={`${z},${x}`} id={stage === 'A' ? 'nature/crops_wheatStageA' : 'nature/crops_wheatStageB'} position={[x, 0.08, z + 0.03]} scale={0.5} />
          )),
        )}
    </>
  )
}

const TREES: [number, number][] = [[-0.85, -0.8], [0.85, -0.8], [-0.85, 0.85], [0.85, 0.85]]
/** Apple spots on a tree, relative to its trunk (slot k of each tree gets the k-th apple in turn). */
const APPLE_SPOTS: [number, number, number][] = [[0.5, 1.15, 0.15], [-0.4, 1.4, 0.3], [0.05, 1.0, 0.55]]

/** Orchard (3x3): four trees; apples appear on them one by one as the harvest nears. */
export function OrchardVisual({ step }: { step: number }) {
  const shown = applesShown(step)
  return (
    <>
      {TREES.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Model id={i % 2 ? 'nature/tree_oak' : 'nature/tree_default'} scale={0.75} />
          {APPLE_SPOTS.map((p, k) =>
            k * TREES.length + i < shown ? <Model key={k} id="food/apple" position={p} scale={3} /> : null,
          )}
        </group>
      ))}
      <Model id="flowerYellow" position={[0, 0, 0]} scale={0.8} />
    </>
  )
}
