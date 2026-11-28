import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useSession } from '../game/hooks'
import { PlayerArrows, TrackedArrow } from './ArrowProjector'
import { TrackTint } from './TrackTint'
import { Blueprints } from './Blueprints'
import { BuildTools } from './BuildTools'
import { Buildings, fadeStats } from './Buildings'
import { Effects } from './Effects'
import { Players } from './Character'
import { Floors } from './Floors'
import { Ground, OwnedBoundary } from './Ground'
import { InteractHighlight } from './Highlight'
import { IsoCamera } from './IsoCamera'
import { InteractHint, ItemPopups } from './WorldHints'
import { Lighting } from './Lighting'
import { Scatter, TreesAndRocks } from './Nature'
import { InWorldPanel } from './Panels'
import { Piles } from './Piles'
import { Residents } from './Residents'
import { Visitors } from './Visitors'

export const ZOOM_MIN = 7 // most zoomed-in view height (world units)
export const ZOOM_MAX = 30 // most zoomed-out

/** Drives the fixed-tick runner from the render loop and pumps sim events. */
function SimDriver() {
  const session = useSession()
  const three = useThree()
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { cozyThree: three, cozyFade: fadeStats })
  }, [three])
  useFrame((_, delta) => {
    session.alpha = session.runner.advance(Math.min(delta, 0.25) * 1000)
    session.pumpEvents()
  }, -100)
  return null
}

/**
 * Follow the interpolated avatar, or the build-mode pan focus, gliding between them; zoom with the
 * mouse wheel between fixed limits (camera spec).
 */
function useFollowCamera(target: React.RefObject<THREE.Vector3>, viewHeight: React.RefObject<number>) {
  const session = useSession()
  const gl = useThree((s) => s.gl)
  const zoomGoal = useRef(viewHeight.current)
  const gliding = useRef(false)
  useEffect(() => {
    const el = gl.domElement
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomGoal.current = THREE.MathUtils.clamp(zoomGoal.current * Math.exp(e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [gl])
  useFrame((_, dt) => {
    viewHeight.current += (zoomGoal.current - viewHeight.current) * Math.min(1, dt * 10)
    session.view.viewHeight = viewHeight.current
    const t = target.current
    const pan = session.view.pan
    if (pan) {
      t.set(pan.x, 0, pan.z)
      gliding.current = true
    } else {
      const p = session.state().players[session.playerId]
      const goal = session.view.avatar ?? (p ? { x: p.x, z: p.z } : null)
      if (goal) {
        if (gliding.current) {
          // Glide back to the player after build mode, then lock on.
          t.x += (goal.x - t.x) * Math.min(1, dt * 6)
          t.z += (goal.z - t.z) * Math.min(1, dt * 6)
          if (Math.hypot(goal.x - t.x, goal.z - t.z) < 0.05) gliding.current = false
        } else t.set(goal.x, 0, goal.z)
      }
    }
    session.view.target = { x: t.x, z: t.z }
  })
}

export function GameScene() {
  const session = useSession()
  const s = session.state()
  const target = useRef(new THREE.Vector3(s.map.spawnX + 0.5, 0, s.map.spawnZ + 0.5))
  const debugVh = Number(new URLSearchParams(window.location.search).get('vh'))
  const viewHeight = useRef(debugVh ? Math.min(Math.max(debugVh, 1), 200) : 14)
  useFollowCamera(target, viewHeight)
  return (
    <>
      <SimDriver />
      <IsoCamera target={target} viewHeight={viewHeight} />
      <Lighting target={target} viewHeight={viewHeight} />
      <Suspense fallback={null}>
        <Ground />
        <OwnedBoundary />
        <TreesAndRocks />
        <Scatter />
        <Floors />
        <Piles />
        <Buildings />
        <Blueprints />
        <BuildTools />
        <Players />
        <Residents />
        <Visitors />
        <TrackTint />
        <InteractHighlight />
        <InteractHint />
        <ItemPopups />
        <InWorldPanel />
      </Suspense>
      <TrackedArrow />
      <PlayerArrows />
      <Effects />
    </>
  )
}
