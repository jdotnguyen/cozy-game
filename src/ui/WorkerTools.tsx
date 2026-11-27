import { useSession, useUi } from '../game/hooks'
import { setMode } from '../game/modes'

/** HUD controls for painting a worker's area or picking a courier route. */
export function WorkerTools() {
  const session = useSession()
  const mode = useUi((u) => u.mode)
  if (mode.kind === 'area') {
    return (
      <div className="hint" style={{ pointerEvents: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
        Drag to paint the work area
        <button type="button" onClick={() => { session.view.areaDraft = []; session.setUi({}) }}>Clear</button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            session.send({ type: 'setWorkArea', residentId: mode.residentId, tiles: session.view.areaDraft })
            setMode(session, { kind: 'play' })
            session.setUi({ panel: mode.residentId })
          }}
        >
          Done
        </button>
        <button type="button" className="ghost" onClick={() => setMode(session, { kind: 'play' })}>Cancel</button>
      </div>
    )
  }
  if (mode.kind === 'route') {
    return (
      <div className="hint" style={{ pointerEvents: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
        {mode.from ? 'Now click where to deliver' : 'Click where to pick up (sawmill, crate or shed)'}
        <button type="button" className="ghost" onClick={() => setMode(session, { kind: 'play' })}>Cancel</button>
      </div>
    )
  }
  return null
}
