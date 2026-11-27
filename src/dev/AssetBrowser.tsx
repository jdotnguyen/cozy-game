// Development-only browser for every imported model: open /?assets. Not part of production builds.
import { OrthographicCamera, View } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { PACK_INFO, type CatalogId, type PackId } from '../assets/catalog.generated'
import { modelScale } from '../assets/manifest'
import { ISO_OFFSET } from '../render/IsoCamera'
import { useModelInstance } from '../render/models'
import { ENTRIES, PACK_IDS, filterEntries, pageOf, type Entry } from './browse'
import './assetBrowser.css'

/** Catches a model that fails to load, so only its own preview is replaced. */
class PreviewBoundary extends Component<{ onError: (message: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    this.props.onError(error.message)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** An isometric camera that frames a box in whatever size its view is. */
function FitCamera({ box }: { box: THREE.Box3 }) {
  const ref = useRef<THREE.OrthographicCamera>(null)
  const size = useThree((s) => s.size)
  useLayoutEffect(() => {
    const camera = ref.current
    if (!camera || box.isEmpty()) return
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    camera.position.copy(sphere.center).add(ISO_OFFSET)
    camera.lookAt(sphere.center)
    camera.zoom = Math.min(size.width, size.height) / Math.max(sphere.radius * 2.1, 0.001)
    camera.updateProjectionMatrix()
  }, [box, size.width, size.height])
  return <OrthographicCamera ref={ref} makeDefault near={0.1} far={500} />
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff6e5', '#7ca86b', 1.4]} />
      <directionalLight position={[8, 14, 6]} intensity={2.2} />
    </>
  )
}

/** A scaled instance and its bounding box, with the model at the origin on its own pivot. */
function useMeasured(id: CatalogId) {
  const object = useModelInstance(id)
  const box = useMemo(() => {
    object.updateMatrixWorld(true)
    return new THREE.Box3().setFromObject(object)
  }, [object])
  return { object, box }
}

function Thumbnail({ id }: { id: CatalogId }) {
  const { object, box } = useMeasured(id)
  return (
    <>
      <primitive object={object} />
      <FitCamera box={box} />
    </>
  )
}

/** The model on tile (0, 0) of the grid, with a character beside it for size. */
function OnGrid({ id, onMeasure }: { id: CatalogId; onMeasure: (size: THREE.Vector3) => void }) {
  const { object, box } = useMeasured(id)
  const character = useModelInstance('characterMaleA')
  const characterX = Math.ceil(box.max.x) + 1
  const frame = useMemo(() => {
    const height = 1.2
    const framed = box.clone()
    framed.expandByPoint(new THREE.Vector3(-0.5, 0, -0.5))
    framed.expandByPoint(new THREE.Vector3(characterX + 0.6, height, 0.5))
    return framed
  }, [box, characterX])
  useEffect(() => onMeasure(box.getSize(new THREE.Vector3())), [box, onMeasure])
  const cells = Math.ceil(Math.max(frame.max.x - frame.min.x, frame.max.z - frame.min.z)) * 2 + 3
  const half = cells % 2 === 0 ? 0.5 : 0
  return (
    <>
      <primitive object={object} />
      <group position={[characterX, 0, 0]}>
        <primitive object={character} />
      </group>
      {/* grid lines fall on tile edges (k + 0.5); no ground plane, so sunken pieces stay visible */}
      <gridHelper args={[cells, cells, '#4f9a4a', '#7fbf76']} position={[half, 0, half]} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#e9885a" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <FitCamera box={frame} />
    </>
  )
}

function Preview({ className, onError, children }: { className: string; onError: (message: string) => void; children: ReactNode }) {
  return (
    <View as="span" className={className}>
      <Lights />
      <PreviewBoundary onError={onError}>
        <Suspense fallback={null}>{children}</Suspense>
      </PreviewBoundary>
    </View>
  )
}

function Card({ entry, selected, onSelect }: { entry: Entry; selected: boolean; onSelect: () => void }) {
  const [error, setError] = useState('')
  return (
    <button type="button" className={selected ? 'ab-card on' : 'ab-card'} onClick={onSelect} title={entry.id}>
      {error ? (
        <span className="ab-preview ab-error">Failed to load</span>
      ) : (
        <Preview className="ab-preview" onError={setError}>
          <Thumbnail id={entry.id} />
        </Preview>
      )}
      <span className="ab-name">{entry.name}</span>
      <span className="ab-pack">{entry.pack}</span>
    </button>
  )
}

function Detail({ id, onClose }: { id: CatalogId; onClose: () => void }) {
  const [size, setSize] = useState<THREE.Vector3>()
  const [error, setError] = useState('')
  const [copyLabel, setCopyLabel] = useState('Copy')
  const copy = async () => {
    try {
      // navigator.clipboard is missing over plain HTTP, except on localhost.
      await navigator.clipboard.writeText(id)
      setCopyLabel('Copied')
    } catch {
      setCopyLabel('Select the id to copy')
    }
  }
  return (
    <aside className="ab-detail">
      <div className="ab-row">
        <code>{id}</code>
        <button type="button" onClick={copy}>{copyLabel}</button>
        <button type="button" className="ghost" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {error ? (
        <p className="ab-error">Failed to load: {error}</p>
      ) : (
        <Preview className="ab-large" onError={setError}>
          <OnGrid id={id} onMeasure={setSize} />
        </Preview>
      )}
      {size && (
        <p>
          Size in tiles: <strong>{size.x.toFixed(2)}</strong> wide (x) × <strong>{size.y.toFixed(2)}</strong> tall ×{' '}
          <strong>{size.z.toFixed(2)}</strong> deep (z)
        </p>
      )}
      <p className="ab-pack">Scale {modelScale(id)[0]}. The orange tile marks the placement point.</p>
    </aside>
  )
}

export default function AssetBrowser() {
  const [query, setQuery] = useState('')
  const [pack, setPack] = useState<PackId | 'all'>('all')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<CatalogId>()
  const matches = useMemo(() => filterEntries(ENTRIES, query, pack), [query, pack])
  const shown = pageOf(matches, page)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    grid.current?.scrollTo(0, 0)
  }, [shown.page, query, pack])

  return (
    <div className="ab">
      <header className="ab-bar">
        <input
          aria-label="Search models"
          placeholder="Search by name"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(0)
          }}
        />
        <select
          aria-label="Pack"
          value={pack}
          onChange={(e) => {
            setPack(e.target.value as PackId | 'all')
            setPage(0)
          }}
        >
          <option value="all">All packs</option>
          {PACK_IDS.map((p) => (
            <option key={p} value={p}>{PACK_INFO[p].title}</option>
          ))}
        </select>
        <span>{matches.length} models</span>
        <span className="ab-spacer" />
        <button type="button" disabled={shown.page === 0} onClick={() => setPage(shown.page - 1)}>Previous</button>
        <span>Page {shown.page + 1} of {shown.pages}</span>
        <button type="button" disabled={shown.page >= shown.pages - 1} onClick={() => setPage(shown.page + 1)}>Next</button>
      </header>
      <div className="ab-body">
        <div className="ab-grid" ref={grid}>
          {shown.items.map((e) => (
            <Card key={e.id} entry={e} selected={e.id === selected} onSelect={() => setSelected(e.id)} />
          ))}
          {matches.length === 0 && <p>No models match.</p>}
        </div>
        {selected && <Detail key={selected} id={selected} onClose={() => setSelected(undefined)} />}
      </div>
      {/* One canvas draws every preview: a context per card would exceed the browser's limit. */}
      <Canvas className="ab-canvas" style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}>
        <View.Port />
      </Canvas>
    </div>
  )
}
