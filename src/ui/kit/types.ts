/**
 * Typed values for the primitives' data attributes (ui-style spec; design decision 2).
 * Buttons are plain <button>s; these keep `data-role`, `data-size` and `data-sfx` spelled right.
 */

/** Button colour roles. Omit for a neutral paper button. `ghost` has no face or lip. */
export type ButtonRole = 'go' | 'danger' | 'reward' | 'info' | 'ghost'
/** Button heights: sm 36px, normal 44px (omit), lg 56px. */
export type ButtonSize = 'sm' | 'lg'
/** Interface sound a button plays when clicked; without one, its role picks (go: confirm, danger: back) or it plays the plain click. */
export type ButtonSfx = 'confirm' | 'back' | 'toggle' | 'open' | 'close'

export interface ButtonLook {
  role?: ButtonRole
  size?: ButtonSize
  sfx?: ButtonSfx
}

/** The data attributes for a button's look and sound, to spread onto a <button>. */
export function btn({ role, size, sfx }: ButtonLook = {}): { 'data-role'?: ButtonRole; 'data-size'?: ButtonSize; 'data-sfx'?: ButtonSfx } {
  return {
    ...(role ? { 'data-role': role } : {}),
    ...(size ? { 'data-size': size } : {}),
    ...(sfx ? { 'data-sfx': sfx } : {}),
  }
}
