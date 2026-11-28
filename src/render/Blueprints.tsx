import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { BUILDINGS } from '../sim/buildings'
import { jsonEqual, useSession, useSimSelector } from '../game/hooks'
import { ITEMS, type BuildingType, type ItemKind } from '../sim'
import { remainingNeeds } from '../sim/features/building'
import { BuildingVisual, rotToYaw } from './Buildings'
import { GHOST, GhostGroup } from './Ghost'
import { itemIcon } from '../ui/icons'

interface BpInfo {
  id: string
  type: BuildingType
  x: number
  z: number
  w: number
  d: number
  rot: number
  variant: number
  needs: Partial<Record<ItemKind, number>>
  building: boolean
  total: number
}

/** A blueprint: see-through until materials arrive, then it rises during construction. */
function BlueprintNode({ b }: { b: BpInfo }) {
  const session = useSession()
  const rise = useRef<THREE.Group>(null)
  useFrame(() => {
    const e = session.state().entities[b.id]
    const g = rise.current
    if (!g || !e || e.kind !== 'blueprint') return
    const t = e.constructing < 0 ? 0 : 1 - e.constructing / Math.max(1, b.total)
    g.scale.set(1, Math.max(0.02, t), 1)
    g.visible = e.constructing >= 0
  })
  const near = useSimSelector((s) => {
    const p = s.players[session.playerId]
    return !!p && Math.hypot(p.x - (b.x + b.w / 2), p.z - (b.z + b.d / 2)) < 6
  })
  const mode = session.ui.mode.kind
  return (
    <group position={[b.x + b.w / 2, 0, b.z + b.d / 2]}>
      <group rotation-y={rotToYaw(b.rot)}>
        {!b.building && (
          <GhostGroup material={GHOST.blueprint}>
            <BuildingVisual type={b.type} variant={b.variant} lightOn={false} />
          </GhostGroup>
        )}
        <group ref={rise}>
          <BuildingVisual type={b.type} variant={b.variant} lightOn={false} />
        </group>
      </group>
      {(near || mode !== 'play') && !b.building && (
        <Html position={[0, 2.2, 0]} zIndexRange={[20, 0]}>
          <div className="world-label">
            <h4>{BUILDINGS[b.type].name}</h4>
            <div className="items">
              {(Object.entries(b.needs) as [ItemKind, number][]).map(([item, n]) => (
                <span key={item}>
                  {itemIcon(item)} {n} {ITEMS[item].name.toLowerCase()}
                  {n === 1 ? '' : 's'}
                </span>
              ))}
            </div>
            <div className="actions">
              <button type="button" data-size="sm" data-role="danger" onClick={() => session.send({ type: 'cancelBlueprint', id: b.id })}>
                Cancel
              </button>
            </div>
          </div>
        </Html>
      )}
    </group>
  )
}

export function Blueprints() {
  const list = useSimSelector(
    (s) =>
      Object.values(s.entities).flatMap((e): BpInfo[] =>
        e.kind === 'blueprint'
          ? [{ id: e.id, type: e.type, x: e.x, z: e.z, w: e.w, d: e.d, rot: e.rot, variant: e.variant, needs: remainingNeeds(e), building: e.constructing >= 0, total: BUILDINGS[e.type].buildTicks }]
          : [],
      ),
    jsonEqual,
  )
  return (
    <>
      {list.map((b) => (
        <BlueprintNode key={b.id} b={b} />
      ))}
    </>
  )
}
