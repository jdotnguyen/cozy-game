// Human-readable seeds ("MAPLE-42"), hashed to a number inside the sim (design.md, Decision 10).
const WORDS = [
  'MAPLE', 'BIRCH', 'CEDAR', 'WILLOW', 'ACORN', 'CLOVER', 'FERN', 'HAZEL', 'MOSS', 'PEBBLE',
  'MEADOW', 'BROOK', 'POPPY', 'THISTLE', 'HONEY', 'SPROUT', 'ROWAN', 'ASPEN', 'TULIP', 'JUNIPER',
]

export function randomSeed(): string {
  const w = WORDS[Math.floor(Math.random() * WORDS.length)]
  return `${w}-${Math.floor(Math.random() * 100)}`
}

export function normalizeSeed(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '-').slice(0, 32)
}
