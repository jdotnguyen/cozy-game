import { EffectComposer, N8AO } from '@react-three/postprocessing'
import { usePrefs } from '../game/settings'

/** Light half-resolution ambient occlusion only; no outlines or heavy effects (art-and-audio spec). */
export function Effects() {
  const prefs = usePrefs()
  if (!prefs.ambientOcclusion) return null
  return (
    <EffectComposer multisampling={0}>
      <N8AO halfRes quality="performance" aoRadius={1.2} distanceFalloff={0.6} intensity={1.6} color="#2d2418" />
    </EffectComposer>
  )
}
