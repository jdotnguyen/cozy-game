// What E will do on the thing in reach, in words: drives the hint card above the target.
// Read-only over sim state; mirrors the interact handlers in src/sim/features/*.
import { recipeOf, recipeProblem } from '../sim/features/recipes'
import { BUILDINGS } from '../sim/buildings'
import { remainingNeeds } from '../sim/features/building'
import { itemToSell, priceOf } from '../sim/features/economy'
import { findInteractTarget } from '../sim/features/interact'
import { ROLE_NAMES } from '../sim/features/workers'
import { roleOf } from '../sim/features/workplaces'
import { countItem } from '../sim/inventory'
import { ITEMS, TUNING } from '../sim/tuning'
import type { Entity, GameState, ItemKind, Player } from '../sim/types'
import { workplaceInfo, type WorkplaceInfo } from './workplaceInfo'

export interface HintAction {
  key: string
  text: string
}

export interface Hint {
  title: string
  /** What this thing is for, in one line. */
  blurb?: string
  actions: HintAction[]
  /** Current state, e.g. "Sawing: 4 logs left". */
  status?: string
  /** Business card for workplaces (workplaces spec). */
  workplace?: WorkplaceInfo
}

const MANAGE: HintAction = { key: 'F', text: 'Manage' }

const plural = (n: number, item: ItemKind) => `${n} ${ITEMS[item].name.toLowerCase()}${n === 1 ? '' : 's'}`

export function hintFor(s: GameState, p: Player, target: Entity | null): Hint | null {
  if (!target) {
    const active = p.backpack[p.activeSlot]
    if (active?.item === 'sapling') return { title: 'Sapling', actions: [{ key: 'E', text: 'Plant it in front of you' }] }
    return null
  }
  switch (target.kind) {
    case 'visitor':
      return {
        title: 'Visitor',
        actions: [],
        status: target.wants.length ? `Looking for ${target.wants.map((i) => ITEMS[i].name.toLowerCase()).join(' and ')}` : 'Sightseeing',
      }
    case 'tree':
      return { title: 'Tree', actions: [{ key: 'E', text: 'Chop' }], status: `${target.hp} more chop${target.hp === 1 ? '' : 's'} · drops ${TUNING.logsPerTree} logs` }
    case 'rock': {
      const left = TUNING.hitsPerStone - (target.hits % TUNING.hitsPerStone)
      return { title: 'Rock', actions: [{ key: 'E', text: 'Mine for stone' }], status: `${left} more hit${left === 1 ? '' : 's'} for a stone` }
    }
    case 'pile':
      return { title: plural(target.qty, target.item), actions: [{ key: 'E', text: 'Pick up' }] }
    case 'resident': {
      const w = target.workplaceId ? s.entities[target.workplaceId] : undefined
      const role = w?.kind === 'building' ? roleOf(w) : null
      return { title: target.name, blurb: role ? ROLE_NAMES[role] : 'Looking for work', actions: [{ key: 'E', text: 'Say hello' }] }
    }
    case 'blueprint': {
      const name = BUILDINGS[target.type].name
      if (target.constructing >= 0) return { title: `${name} (being built)`, actions: [], status: 'Almost there…' }
      const needs = Object.entries(remainingNeeds(target)) as [ItemKind, number][]
      const list = needs.map(([item, n]) => plural(n, item)).join(', ')
      const canGive = needs.some(([item]) => countItem(p.backpack, item) > 0)
      return {
        title: `${name} (blueprint)`,
        blurb: 'Bring materials and it builds itself',
        actions: canGive ? [{ key: 'E', text: 'Deliver materials' }] : [],
        status: `Needs ${list}`,
      }
    }
    case 'building': {
      const h = buildingHint(s, p, target)
      const workplace = workplaceInfo(s, target.id)
      if (!workplace) return h
      const base = h ?? { title: workplace.name, actions: [] }
      return { ...base, workplace, actions: [...base.actions, MANAGE] }
    }
  }
}

function buildingHint(s: GameState, p: Player, b: Extract<Entity, { kind: 'building' }>): Hint | null {
  const name = BUILDINGS[b.type].name
  switch (b.type) {
    case 'sawmill': {
      const logs = countItem(p.backpack, 'log')
      const room = TUNING.sawmillInputCap - b.logsIn
      const load = Math.min(logs, room)
      const parts: string[] = []
      if (load > 0) parts.push(`Load ${plural(load, 'log')}`)
      if (b.planksOut > 0) parts.push(`collect ${plural(b.planksOut, 'plank')}`)
      const text = parts.length ? parts.join(' and ').replace(/^./, (c) => c.toUpperCase()) : 'See what’s inside'
      const status = b.logsIn > 0
        ? `Sawing: ${plural(b.logsIn, 'log')} queued${b.planksOut ? ` · ${b.planksOut} planks ready` : ''}`
        : b.planksOut > 0 ? `${plural(b.planksOut, 'plank')} ready` : logs > 0 && room === 0 ? 'Full of logs' : 'Idle: bring logs'
      return { title: name, blurb: `Turns each log into ${TUNING.planksPerLog} planks (plus sawdust)`, actions: [{ key: 'E', text }], status }
    }
    case 'carpentryBench':
      return {
        title: name, blurb: 'Turns planks into benches, birdhouses and fences',
        actions: [{ key: 'E', text: 'Choose what to craft' }],
        status: b.craft ? `Making a ${ITEMS[b.craft.item].name.toLowerCase()}…` : undefined,
      }
    case 'foresterHut': {
      const saplings = countItem(p.backpack, 'sapling')
      const logs = countItem(b.out, 'log')
      return {
        title: name, blurb: 'Foresters fell and replant trees nearby',
        actions: saplings ? [{ key: 'E', text: `Hand in ${plural(saplings, 'sapling')}` }] : logs ? [{ key: 'E', text: `Take ${plural(logs, 'log')}` }] : [],
      }
    }
    case 'courierPost':
      return { title: name, blurb: 'Couriers carry goods wherever the town needs them', actions: [], status: `${s.deliveries.length} deliver${s.deliveries.length === 1 ? 'y' : 'ies'} queued` }
    case 'marketStall': {
      const item = itemToSell(p)
      if (!item) return { title: name, blurb: 'Sells goods for coins straight away', actions: [{ key: '1–8', text: 'Pick something to sell' }] }
      const qty = countItem(p.backpack, item)
      return {
        title: name, blurb: 'Sells goods for coins straight away',
        actions: [
          { key: 'E', text: `Sell ${plural(qty, item)} for ${qty * (priceOf(item) ?? 0)} coins` },
          { key: '1–8', text: 'Pick a different stack' },
        ],
      }
    }
    case 'crate':
    case 'storageShed':
    case 'warehouse': {
      const active = p.backpack[p.activeSlot]
      const item = active?.item ?? (p.carried && countItem(p.backpack, p.carried) > 0 ? p.carried : null)
      return {
        title: name, blurb: 'Keeps items safe; workers fetch from it too',
        actions: item
          ? [{ key: 'E', text: `Store ${plural(countItem(p.backpack, item), item)}` }, { key: '1–8', text: 'Pick a different stack' }]
          : [{ key: 'E', text: 'Open storage' }],
      }
    }
    case 'requestBoard':
      return {
        title: name, blurb: 'Townsfolk ask for crafted goods and pay a bonus',
        actions: [{ key: 'E', text: 'See requests' }],
        status: `${b.requests.length} open request${b.requests.length === 1 ? '' : 's'}`,
      }
    default: {
      const recipe = recipeOf(b)
      if (!BUILDINGS[b.type].recipes) return null
      return {
        title: name,
        blurb: recipe ? `Making ${recipe.name.toLowerCase()}` : 'Choose what it makes in Manage',
        actions: [],
        status: recipeProblem(s, b) ?? undefined,
      }
    }
  }
}

/** Differences between two holdings snapshots (item or "coins" -> amount), as [key, delta], non-zero only. */
export function holdingChanges(before: Map<string, number>, after: Map<string, number>): [string, number][] {
  const keys = new Set([...before.keys(), ...after.keys()])
  const out: [string, number][] = []
  for (const k of keys) {
    const d = (after.get(k) ?? 0) - (before.get(k) ?? 0)
    if (d !== 0) out.push([k, d])
  }
  return out
}

/** The hint for the local player right now (null in build modes or with nothing to say). */
export function currentHint(s: GameState, playerId: string): { targetId: string | null; hint: Hint } | null {
  const p = s.players[playerId]
  if (!p) return null
  const target = findInteractTarget(s, p)
  const hint = hintFor(s, p, target)
  return hint ? { targetId: target?.id ?? null, hint } : null
}
