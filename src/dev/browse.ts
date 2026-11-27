// Search, filter and paging for the dev asset browser.
import { CATALOG, type CatalogId, type PackId } from '../assets/catalog.generated'

export const PAGE_SIZE = 48

export interface Entry {
  id: CatalogId
  pack: PackId
  name: string
}

export const PACK_IDS = Object.keys(CATALOG) as PackId[]

export const ENTRIES: readonly Entry[] = PACK_IDS.flatMap((pack) =>
  CATALOG[pack].map((name) => ({ id: `${pack}/${name}` as CatalogId, pack, name })),
)

/** Models whose name contains the query (ignoring case and surrounding spaces), within one pack or all. */
export function filterEntries(entries: readonly Entry[], query: string, pack: PackId | 'all'): Entry[] {
  const q = query.trim().toLowerCase()
  return entries.filter((e) => (pack === 'all' || e.pack === pack) && e.name.toLowerCase().includes(q))
}

/** One page of a list. The page number is clamped to what exists; an empty list has one page. */
export function pageOf<T>(items: readonly T[], page: number, size = PAGE_SIZE): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const at = Math.min(Math.max(0, page), pages - 1)
  return { items: items.slice(at * size, (at + 1) * size), page: at, pages }
}
