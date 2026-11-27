// Public entry point of the simulation. Importing it registers every feature's commands and systems.
import './features/movement'
import './features/land'
import './features/interact'
import './features/items'
import './features/trees'

export * from './sim'
export * from './newgame'
export * from './types'
export { TUNING, ITEMS, TICK_HZ, secs } from './tuning'
