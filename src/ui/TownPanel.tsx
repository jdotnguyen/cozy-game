import { jsonEqual, useSession, useSimSelector, useUi } from '../game/hooks'
import { BAR_NAMES, hasAbility, levelName, levelProgress, tierOf, tierProgress } from '../sim/features/progression'
import { BARS } from '../sim/types'
import { BAR_ICONS, levelBadgeText, nextRewardLabel, tierScoreText } from './progressLabels'

/** The level badge in the top bar: rank, level and a thin progress bar; click toggles the Town panel. */
export function LevelBadge() {
  const session = useSession()
  const info = useSimSelector((s) => ({ level: s.progress.level, stars: s.progress.stars, frac: levelProgress(s) }), jsonEqual)
  return (
    <button type="button" className="level-badge" title="Town level (T)" onClick={() => session.setUi({ townOpen: !session.ui.townOpen })}>
      <span>{levelBadgeText(info.level, levelName(info.level), info.stars)}</span>
      <span className="meter" aria-hidden="true"><span style={{ width: `${Math.round(info.frac * 100)}%` }} /></span>
    </button>
  )
}

/** The six bars with their tiers and what comes next (town-progression spec). Never pauses play. */
export function TownPanel() {
  const session = useSession()
  const open = useUi((u) => u.townOpen)
  const data = useSimSelector(
    (s) => ({
      level: s.progress.level,
      stars: s.progress.stars,
      travel: hasAbility(s, 'quickTravel'),
      visitorsToday: s.visitors.today,
      visitorsServed: s.visitors.servedToday,
      bars: BARS.map((bar) => ({ bar, best: s.progress.best[bar] })),
    }),
    jsonEqual,
  )
  if (!open) return null
  return (
    <aside className="side-panel town" aria-label="Town">
      <h3>
        🏘️ {levelName(data.level)} · Lv {data.level}
        <button type="button" className="ghost" aria-label="Close town panel" onClick={() => session.setUi({ townOpen: false })} style={{ padding: '0 8px' }}>
          ×
        </button>
      </h3>
      {data.stars > 0 && <div className="muted">{'★'.repeat(Math.min(data.stars, 10))} {data.stars} {data.stars === 1 ? 'star' : 'stars'}</div>}
      <div className="muted">Visitors today: {data.visitorsToday}, {data.visitorsServed} served</div>
      {data.bars.map(({ bar, best }) => {
        const next = nextRewardLabel(bar, best)
        return (
          <div key={bar} className="bar-row">
            <div className="bar-head">
              <span>{BAR_ICONS[bar]} {BAR_NAMES[bar]}</span>
              <span className="tier">Tier {tierOf(best)}</span>
            </div>
            <div className="meter"><span style={{ width: `${Math.round(tierProgress(best) * 100)}%` }} /></div>
            <div className="muted">{tierScoreText(best)}{next ? ` · Next: ${next}` : ''}</div>
          </div>
        )
      })}
      {data.travel && (
        <button type="button" className="primary" onClick={() => session.send({ type: 'travelToSquare' })}>
          Go to the square (H)
        </button>
      )}
    </aside>
  )
}
