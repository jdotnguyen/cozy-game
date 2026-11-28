import type { Sfx } from './sounds'

/** What the click listener reads from a clicked button: its data-sfx, data-role and ARIA role. */
export interface ButtonSoundInfo {
  sfx?: string
  role?: string
  ariaRole?: string | null
}

const BY_KIND: Record<string, Sfx> = {
  confirm: 'uiConfirm',
  back: 'uiBack',
  toggle: 'uiToggle',
  open: 'uiOpen',
  close: 'uiClose',
}

/**
 * The interface sound for a clicked button (art-and-audio Sound): an explicit data-sfx wins, then
 * tabs and switches toggle, then go confirms and danger goes back; anything else is the plain click.
 */
export function uiSoundFor({ sfx, role, ariaRole }: ButtonSoundInfo): Sfx {
  const kind = sfx && Object.hasOwn(BY_KIND, sfx) ? BY_KIND[sfx] : undefined
  if (kind) return kind
  if (ariaRole === 'tab' || ariaRole === 'switch') return 'uiToggle'
  if (role === 'go') return 'uiConfirm'
  if (role === 'danger') return 'uiBack'
  return 'click'
}
