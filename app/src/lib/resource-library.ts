import type { CatalogResource } from "./data/types";
import type { ResourceFormat, ResourceSource } from "./engine/recommend";

export const MIN_SHELF_ITEMS = 3;
export const SHELF_DISPLAY_LIMIT = 6;

/** Curated themes mapped to existing catalog need tags (src/lib/taxonomy.ts). */
export const FORMATION_SHELVES = [
  { key: "bibleStory", tags: ["big_story", "ot_narrative"] },
  { key: "gospels", tags: ["gospels"] },
  { key: "prayer", tags: ["prayer"] },
  { key: "restPeace", tags: ["rest", "peace"] },
  { key: "anxiety", tags: ["anxiety"] },
  { key: "community", tags: ["community", "relationships"] },
  { key: "grief", tags: ["grief", "suffering"] },
] as const;

export type FormationShelfKey = (typeof FORMATION_SHELVES)[number]["key"];

export interface LeaderResourceFilters {
  shelf?: string;
  q?: string;
  source?: string;
  /** When "1", the page shows the browse list of all matching enabled items. */
  browse?: string;
}

/** Public card fields only: never catalog notes, priority or embeddings. */
export interface LeaderResourceCard {
  id: string;
  title: string;
  title_zh: string | null;
  description: string;
  description_zh: string | null;
  url: string;
  source: ResourceSource;
  language: string[];
  units: number;
  minutes_per_unit: number;
  format: ResourceFormat;
  access: "free" | "subscription";
  has_guide: boolean;
  tags: string[];
}

export interface LeaderResourceShelf {
  key: string;
  tags: string[];
  totalMatches: number;
  items: LeaderResourceCard[];
}

export interface LeaderResourceLibrary {
  shelves: LeaderResourceShelf[];
  browse: LeaderResourceCard[];
  allowedCount: number;
}

type CatalogStatus = { resource_id: string; status: "allowed" | "blocked" };

const RESOURCE_SOURCES: ResourceSource[] = ["bibleproject", "rightnow", "custom"];
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Global or same-church resources with an explicit allowed church catalog entry. */
export function allowedCatalogResources(
  resources: CatalogResource[],
  catalog: CatalogStatus[],
  churchId: string,
): CatalogResource[] {
  const allowedIds = new Set(catalog.filter((c) => c.status === "allowed").map((c) => c.resource_id));
  return resources.filter((r) => (r.church_id == null || r.church_id === churchId) && allowedIds.has(r.id));
}

function toCard(r: CatalogResource, tags: string[]): LeaderResourceCard {
  return {
    id: r.id,
    title: r.title,
    title_zh: r.title_zh ?? null,
    description: r.description ?? "",
    description_zh: r.description_zh ?? null,
    url: r.url,
    source: r.source,
    language: [...r.language],
    units: r.units,
    minutes_per_unit: r.minutes_per_unit,
    format: r.format,
    access: r.access,
    has_guide: r.has_guide,
    tags,
  };
}

function browseTags(r: CatalogResource): string[] {
  return [...r.tags]
    .sort((a, b) => b.relevance - a.relevance || compareText(a.tag, b.tag))
    .map((t) => t.tag)
    .slice(0, 4);
}

function shelfMatches(allowed: CatalogResource[], shelfTags: readonly string[]): LeaderResourceCard[] {
  return allowed
    .map((r) => {
      const present = new Set(r.tags.map((t) => t.tag));
      const matched = [...new Set(shelfTags)].filter((tag) => present.has(tag));
      return toCard(r, matched);
    })
    .filter((c) => c.tags.length > 0)
    .sort((a, b) => b.tags.length - a.tags.length || compareText(a.title, b.title) || compareText(a.id, b.id));
}

function shelvesFromAllowed(allowed: CatalogResource[]): LeaderResourceShelf[] {
  const shelves: LeaderResourceShelf[] = [];
  for (const shelf of FORMATION_SHELVES) {
    const matches = shelfMatches(allowed, shelf.tags);
    if (matches.length >= MIN_SHELF_ITEMS) {
      shelves.push({
        key: shelf.key,
        tags: [...shelf.tags],
        totalMatches: matches.length,
        items: matches.slice(0, SHELF_DISPLAY_LIMIT),
      });
    }
  }
  return shelves;
}

/** Pure curated shelf selector: allowed-only, min 3 matches, top 6 per shelf, shelf constant order. */
export function buildFormationShelves(
  resources: CatalogResource[],
  catalog: CatalogStatus[],
  churchId: string,
): LeaderResourceShelf[] {
  return shelvesFromAllowed(allowedCatalogResources(resources, catalog, churchId));
}

function matchesQuery(r: CatalogResource, q: string): boolean {
  if (!q) return true;
  const tagText = r.tags.flatMap((t) => [t.tag, t.tag.replace(/_/g, " ")]).join(" ");
  const haystack = `${r.title} ${r.title_zh ?? ""} ${r.description} ${r.description_zh ?? ""} ${tagText}`.toLowerCase();
  return haystack.includes(q);
}

/** Pure read model for the leader library. Deterministic and independent of input row order. */
export function buildLeaderResourceLibrary(
  churchId: string,
  resources: CatalogResource[],
  catalog: CatalogStatus[],
  filters: LeaderResourceFilters = {},
): LeaderResourceLibrary {
  const allowed = allowedCatalogResources(resources, catalog, churchId);
  const q = (filters.q ?? "").trim().toLowerCase();
  const source = RESOURCE_SOURCES.find((s) => s === filters.source);
  const shelfParam = (filters.shelf ?? "").trim();
  const shelfDef = shelfParam ? FORMATION_SHELVES.find((s) => s.key === shelfParam) : undefined;

  const base = allowed.filter((r) => (!source || r.source === source) && matchesQuery(r, q));
  let browse: LeaderResourceCard[];
  if (shelfDef) browse = shelfMatches(base, shelfDef.tags);
  else if (shelfParam) browse = [];
  else browse = base.map((r) => toCard(r, browseTags(r))).sort((a, b) => compareText(a.title, b.title) || compareText(a.id, b.id));

  return { shelves: shelvesFromAllowed(allowed), browse, allowedCount: allowed.length };
}
