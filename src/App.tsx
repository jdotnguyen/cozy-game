import { LineupScene } from './render/LineupScene'

const scene = new URLSearchParams(window.location.search).get('scene')

export function App() {
  if (import.meta.env.DEV && scene === 'lineup') return <LineupScene />
  return <LineupScene />
}
