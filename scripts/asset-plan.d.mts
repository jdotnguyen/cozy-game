// Types for asset-plan.mjs (the scripts are plain JavaScript; the tests are TypeScript).

export interface PackSource {
  title: string
  url: string
  folder: string
  glbDir: string
}

export interface ModelPlan {
  /** [source file, destination relative to public/assets] */
  copies: [string, string][]
  /** Sorted model names per pack id. */
  models: Record<string, string[]>
}

export interface MusicSource {
  folder: string
  files: string[]
}

export interface ProjectAudio {
  sfx: string[]
  music: boolean
}

export const PACKS: Record<string, PackSource>
export function glbImageUris(file: string): string[]
export function planModels(srcRoot: string, packs?: Record<string, PackSource>): ModelPlan
export function renderCatalog(models: Record<string, string[]>, packs?: Record<string, PackSource>): string
export function renderModelCredits(models: Record<string, string[]>, packs?: Record<string, PackSource>): string[]
export function missingMusic(srcRoot: string, music: MusicSource): string[]
export function projectAudio(outRoot: string, audioPacks: Record<string, { title: string }>, music: MusicSource): ProjectAudio
export function renderCredits(models: Record<string, string[]>, audio: ProjectAudio, packs?: Record<string, PackSource>): string
