import { useAnimations } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { CompositeId, ModelId, Vec3 } from '../assets/manifest'
import { IsoCamera } from './IsoCamera'
import { Composite, Model, useModelGltf, useModelInstance } from './models'

/** Dev-only scale check (task 2.3): open /?scene=lineup. */
function IdleCharacter({ id, position }: { id: ModelId; position: Vec3 }) {
  const obj = useModelInstance(id)
  const gltf = useModelGltf(id)
  const { actions } = useAnimations(gltf.animations, obj)
  useEffect(() => {
    actions['idle']?.reset().play()
  }, [actions])
  return (
    <group position={position as unknown as THREE.Vector3Tuple}>
      <primitive object={obj} />
    </group>
  )
}

function TileGrid({ w, d }: { w: number; d: number }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[w / 2 - 0.5, -0.001, d / 2 - 0.5]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#7ccf6a" />
      </mesh>
      <gridHelper args={[Math.max(w, d), Math.max(w, d), '#4f9a4a', '#5fae57']} position={[Math.max(w, d) / 2 - 0.5, 0.002, Math.max(w, d) / 2 - 0.5]} />
    </group>
  )
}

const MODEL_ROW: [ModelId, Vec3][] = [
  ['houseH', [1, 0, 1.5]],
  ['tree', [4.5, 0, 0.5]],
  ['treeTall', [5.5, 0, 0.5]],
  ['stump', [6.5, 0, 0.5]],
  ['rockA', [7.5, 0, 0.5]],
  ['flowerRed', [4.5, 0, 2.5]],
  ['flowerYellow', [5.5, 0, 2.5]],
  ['bush', [6.5, 0, 2.5]],
  ['pathTile', [7.5, 0, 2.5]],
]

const COMPOSITE_ROW: [CompositeId, Vec3][] = [
  ['sawmill', [1.5, 0, 6.5]],
  ['marketStall', [4.5, 0, 6.5]],
  ['carpentryBench', [7.5, 0, 6]],
  ['storageShed', [1.5, 0, 9.5]],
  ['crate', [4, 0, 9]],
  ['requestBoard', [5, 0, 9]],
  ['bench', [6, 0, 9]],
  ['birdhouse', [7, 0, 9]],
  ['lamp', [8, 0, 9]],
  ['fenceSection', [4, 0, 10]],
  ['flowerbed', [5, 0, 10]],
]

export function LineupScene() {
  const params = new URLSearchParams(window.location.search)
  const target = useRef(new THREE.Vector3(Number(params.get('x') ?? 4.5), 0, Number(params.get('z') ?? 5)))
  const viewHeight = useRef(Number(params.get('vh') ?? 13))
  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]}>
      <color attach="background" args={['#bfe3f2']} />
      <IsoCamera target={target} viewHeight={viewHeight} />
      <hemisphereLight args={['#fff6e5', '#7ca86b', 1.4]} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />
      <Suspense fallback={null}>
        <TileGrid w={10} d={12} />
        {MODEL_ROW.map(([id, p]) => (
          <Model key={id} id={id} position={p} />
        ))}
        <IdleCharacter id="characterFemaleA" position={[2.5, 0, 3.5]} />
        <IdleCharacter id="characterMaleA" position={[3.3, 0, 3.5]} />
        {COMPOSITE_ROW.map(([id, p]) => (
          <Composite key={id} id={id} position={p} />
        ))}
      </Suspense>
    </Canvas>
  )
}
