import type { ReactNode } from 'react'

export function TitleScreen({ onNew, onJoin, onCredits, children }: { onNew: () => void; onJoin: () => void; onCredits: () => void; children?: ReactNode }) {
  return (
    <div className="screen title">
      <div className="card title-card">
        <h1 className="logo">Cozy Does It</h1>
        <p className="tagline">Chop, build, and teach your town to run itself.</p>
        <div className="col">
          <button type="button" data-role="go" data-size="lg" onClick={onNew}>
            New town
          </button>
          {children}
          <button type="button" data-role="info" onClick={onJoin}>
            Join a friend
          </button>
          <button type="button" data-role="ghost" onClick={onCredits}>
            Credits
          </button>
        </div>
      </div>
    </div>
  )
}
