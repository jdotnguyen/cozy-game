import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { Ground, OwnedBoundary } from './Ground'
import { IsoCamera } from './IsoCamera'
import { Scatter, TreesAndRocks } from './Nature'

/** Drives the fixed-tick runner from the render loop and pumps sim events. */
function SimDriver() {
  const session = useSession()
  useFrame((_, delta) => {
    session.alpha = session.runner.advance(Math.min(delta, 0.25) * 1000)
    session.pumpEvents()
  }, -100)
  return null
}

export function GameScene() {
  const session = useSession()
  const s = session.state()
  const target = useRef(new THREE.Vector3(s.map.spawnX + 0.5, 0, s.map.spawnZ + 0.5))
  const viewHeight = useRef(Number(new URLSearchParams(window.location.search).get('vh')) || 14)
  useFrame(() => {
    const p = session.state().players[session.playerId]
    if (p) target.current.set(p.x, 0, p.z)
  })
  return (
    <>
      <SimDriver />
      <color attach="background" args={['#a9dcef']} />
      <IsoCamera target={target} viewHeight={viewHeight} />
      <hemisphereLight args={['#fff6e5', '#7ca86b', 1.3]} />
      <directionalLight position={[20, 30, 12]} intensity={2.2} />
      <Suspense fallback={null}>
        <Ground />
        <OwnedBoundary />
        <TreesAndRocks />
        <Scatter />
      </Suspense>
    </>
  )
}
