/** WCAG contrast helpers for the design tokens; used by the tokens test and the dev showcase. */

export const BUTTON_ROLES = ['neutral', 'go', 'danger', 'reward', 'info'] as const
export type ButtonRoleName = (typeof BUTTON_ROLES)[number]

/** Custom properties declared in the first `:root` block of a stylesheet, as name -> raw value. */
export function parseTokens(css: string): Record<string, string> {
  const root = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
  const out: Record<string, string> = {}
  for (const [, name, value] of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) if (name && value) out[name] = value.trim()
  return out
}

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16)
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

/** Contrast ratio between two #rrggbb colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Each button role's label-on-face contrast; a missing colour counts as contrast 1. */
export function roleContrasts(tokens: Record<string, string>): { role: ButtonRoleName; ratio: number }[] {
  return BUTTON_ROLES.map((role) => {
    const label = tokens[`--${role}-label`]
    const face = tokens[`--${role}-face`]
    return { role, ratio: label && face ? contrastRatio(label, face) : 1 }
  })
}
