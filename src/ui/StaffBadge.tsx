import { usePortrait } from '../render/portraits'

/** A resident's portrait and name (falls back to their initial while the portrait is made). */
export function StaffBadge({ name, character, small = false }: { name: string; character: string; small?: boolean }) {
  const src = usePortrait(character)
  return (
    <span className={`staff-badge ${small ? 'small' : ''}`} title={name}>
      {src ? <img src={src} alt="" /> : <span className="initial">{name.slice(0, 1)}</span>}
      {!small && <span className="name">{name}</span>}
    </span>
  )
}
