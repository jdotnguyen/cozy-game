// Keyboard input -> commands. WASD (and arrows) move relative to the screen, E interacts
// (repeating while held), B toggles build mode, F manages the workplace in reach, J toggles the jobs
// board, T the Town panel, H travels to the square, C copies a building, 1-8 select a backpack slot,
// X drops the active stack.
import { useEffect } from 'react'
import type { Session } from './session'

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
}

export interface KeyHandlers {
  onBuild(): void
  onRotate(): void
  onEscape(): void
  onNotebook(): void
  onManage(): void
  onJobs(): void
  /** T: the Town panel. */
  onTown(): void
  /** H: quick travel to the Town Square. */
  onTravel(): void
  /** C: copy the building faced or hovered. */
  onCopy(): void
}

export function useKeyboard(session: Session, h: KeyHandlers): void {
  useEffect(() => {
    const held = new Set<string>()
    let lastX = 0
    let lastY = 0
    let eTimer: number | null = null

    const sendMove = () => {
      let x = 0
      let y = 0
      if (!session.ui.paused) for (const k of held) {
        const m = MOVE[k]
        if (m) { x += m[0]; y += m[1] }
      }
      x = Math.max(-1, Math.min(1, x))
      y = Math.max(-1, Math.min(1, y))
      if (session.ui.mode.kind !== 'play') {
        // In build mode WASD pans the camera instead of walking.
        session.view.panInput = { x, y }
        x = 0
        y = 0
      }
      if (x !== lastX || y !== lastY) {
        lastX = x
        lastY = y
        session.send({ type: 'setMoveInput', x, y })
      }
    }

    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }

    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      if (e.code === 'Escape') { h.onEscape(); return }
      if (session.ui.paused) return
      if (e.ctrlKey || e.metaKey || e.altKey) return // browser shortcuts (Ctrl+C, Cmd+H) are not game keys
      if (MOVE[e.code]) {
        held.add(e.code)
        sendMove()
        e.preventDefault()
        return
      }
      if (e.repeat) return
      switch (e.code) {
        case 'KeyE':
          session.send({ type: 'interact' })
          if (eTimer === null) eTimer = window.setInterval(() => { if (!session.ui.paused) session.send({ type: 'interact' }) }, 380)
          break
        case 'KeyB':
          h.onBuild()
          break
        case 'KeyR':
          h.onRotate()
          break
        case 'KeyN':
          h.onNotebook()
          break
        case 'KeyF':
          h.onManage()
          break
        case 'KeyJ':
          h.onJobs()
          break
        case 'KeyT':
          h.onTown()
          break
        case 'KeyH':
          h.onTravel()
          break
        case 'KeyC':
          h.onCopy()
          break
        case 'KeyX': {
          const p = session.state().players[session.playerId]
          if (p) session.send({ type: 'dropStack', slot: p.activeSlot })
          break
        }
        default:
          if (/^Digit[1-8]$/.test(e.code)) session.send({ type: 'selectSlot', slot: Number(e.code.slice(5)) - 1 })
      }
    }
    const up = (e: KeyboardEvent) => {
      if (MOVE[e.code]) {
        held.delete(e.code)
        sendMove()
      }
      if (e.code === 'KeyE' && eTimer !== null) {
        clearInterval(eTimer)
        eTimer = null
      }
    }
    const blur = () => {
      held.clear()
      sendMove()
      if (eTimer !== null) clearInterval(eTimer)
      eTimer = null
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      blur()
    }
  }, [session, h])
}
