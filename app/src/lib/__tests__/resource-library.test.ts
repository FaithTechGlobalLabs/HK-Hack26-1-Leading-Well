import os from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoDb, DemoRepo, resetDemoDb } from "@/lib/data/demo";
import { SupabaseRepo } from "@/lib/data/supabase";
import type { AppUser, CatalogResource, Repo } from "@/lib/data/types";
import type { CatalogEntry } from "@/lib/engine/recommend";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { NEED_TAGS } from "@/lib/taxonomy";
import { AccessError, getLeaderResourceLibrary } from "@/lib/services";
import {
  buildFormationShelves,
  buildLeaderResourceLibrary,
  FORMATION_SHELVES,
  MIN_SHELF_ITEMS,
  SHELF_DISPLAY_LIMIT,
} from "@/lib/resource-library";

const CHURCH = "church-demo";
const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: CHURCH,
  display_name: "Leader Demo",
  locale: "en",
};
const pastor: AppUser = { ...leader, id: "user-pastor", email: "pastor@example.org", role: "pastor" };

function makeResource(id: string, tags: string[], overrides: Partial<CatalogResource> = {}): CatalogResource {
  return {
    id,
    external_id: id,
    church_id: null,
    source: "bibleproject",
    title: `Title ${id}`,
    title_zh: null,
    description: `Description ${id}`,
    description_zh: null,
    url: `https://example.org/study/${id}`,
    language: ["en"],
    units: 2,
    minutes_per_unit: 15,
    depth: 1,
    format: "video",
    has_guide: false,
    access: "free",
    tags: tags.map((tag) => ({ tag, relevance: 0.8 })),
    tag_status: "ai",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("FORMATION_SHELVES pure selector", () => {
  it("maps only existing need tags and keeps fixed shelf order", () => {
    const keys = FORMATION_SHELVES.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const shelf of FORMATION_SHELVES) {
      for (const tag of shelf.tags) expect(NEED_TAGS).toContain(tag);
    }
  });

  it("returns only allowed church-scoped items and prunes shelves with fewer than 3 allowed matches", () => {
    const resources = [
      makeResource("c", ["prayer"]),
      makeResource("b", ["prayer", "community"]),
      makeResource("a", ["prayer", "community"]),
      makeResource("other-church", ["prayer", "community"], { church_id: "church-other" }),
      makeResource("blocked", ["prayer", "community"]),
      makeResource("no-entry", ["prayer"]),
    ];
    const catalog: CatalogEntry[] = [
      { resource_id: "c", status: "allowed", priority: 0.5, notes: "SECRET PASTOR NOTE" },
      { resource_id: "b", status: "allowed", priority: 0.5, notes: null },
      { resource_id: "a", status: "allowed", priority: 0.5, notes: null },
      { resource_id: "other-church", status: "allowed", priority: 0.5, notes: null },
      { resource_id: "blocked", status: "blocked", priority: 0.5, notes: null },
    ];
    const lib = buildLeaderResourceLibrary(CHURCH, resources, catalog);
    expect(lib.shelves.map((s) => s.key)).toEqual(["prayer"]);
    const prayerShelf = lib.shelves[0];
    expect(prayerShelf.totalMatches).toBe(3);
    expect(prayerShelf.items.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(prayerShelf.items[0].tags).toEqual(["prayer"]);
    expect(JSON.stringify(lib)).not.toContain("SECRET PASTOR NOTE");
    expect(JSON.stringify(lib)).not.toContain("priority");
    expect(JSON.stringify(lib)).not.toContain("other-church");
    expect(JSON.stringify(lib)).not.toContain("no-entry");

    // community shelf has only 2 allowed matches: omitted from curated, reachable through browse/filter
    expect(lib.shelves.map((s) => s.key)).not.toContain("community");
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog, { shelf: "community" }).browse.map((c) => c.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("sorts shelf items by matched tag count desc, then title asc, then id asc and caps display at 6", () => {
    const resources = [
      makeResource("r1", ["community"], { title: "Alpha" }),
      makeResource("r2", ["community", "relationships"], { title: "Zulu" }),
      makeResource("r3", ["community", "relationships"], { title: "Alpha" }),
      ...["r4", "r5", "r6", "r7", "r8"].map((id, i) =>
        makeResource(id, ["community"], { title: `Middle ${i}`, url: `https://cdn.test/${id}` }),
      ),
    ];
    const catalog = resources.map((r) => ({ resource_id: r.id, status: "allowed" as const }));
    const shelf = buildFormationShelves(resources, catalog, CHURCH).find((s) => s.key === "community")!;
    expect(shelf.totalMatches).toBe(8);
    expect(shelf.items).toHaveLength(SHELF_DISPLAY_LIMIT);
    expect(shelf.items.slice(0, 2).map((c) => c.id)).toEqual(["r3", "r2"]);
    expect(shelf.items.map((c) => c.id)).toEqual(["r3", "r2", "r1", "r4", "r5", "r6"]);
    for (const card of shelf.items) {
      expect(card.url).toBe(resources.find((r) => r.id === card.id)!.url);
    }
  });

  it("breaks title ties by id deterministically", () => {
    const resources = [
      makeResource("id-b", ["prayer"], { title: "Same title" }),
      makeResource("id-a", ["prayer"], { title: "Same title" }),
      makeResource("id-c", ["prayer"], { title: "Same title" }),
    ];
    const catalog = resources.map((r) => ({ resource_id: r.id, status: "allowed" as const }));
    const shelf = buildFormationShelves(resources, catalog, CHURCH).find((s) => s.key === "prayer")!;
    expect(shelf.items.map((c) => c.id)).toEqual(["id-a", "id-b", "id-c"]);
  });

  it("keeps thin theme items reachable through browse and search when only 2 are allowed", () => {
    const resources = [
      makeResource("g1", ["gospels"]),
      makeResource("g2", ["gospels"]),
      makeResource("g3", ["gospels"]),
      makeResource("g4", ["gospels"]),
    ];
    const catalog: CatalogEntry[] = [
      { resource_id: "g1", status: "allowed", priority: 0.5 },
      { resource_id: "g2", status: "allowed", priority: 0.5 },
      { resource_id: "g3", status: "blocked", priority: 0.5 },
      { resource_id: "g4", status: "blocked", priority: 0.5 },
    ];
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog).shelves.map((s) => s.key)).not.toContain("gospels");
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog, { browse: "1" }).browse.map((c) => c.id)).toEqual(["g1", "g2"]);
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog, { shelf: "gospels" }).browse.map((c) => c.id)).toEqual([
      "g1",
      "g2",
    ]);
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog, { q: "g1" }).browse.map((c) => c.id)).toEqual(["g1"]);
    expect(buildLeaderResourceLibrary(CHURCH, resources, catalog, { shelf: "not-a-shelf" }).browse).toEqual([]);
  });

  it("is deterministic across input order and AI env settings with zero vector or LLM calls", async () => {
    const db = buildDemoDb();
    const vectorRank = vi.fn();
    const repo = {
      getStaffConsent: vi.fn().mockResolvedValue(true),
      listResources: vi.fn().mockResolvedValue([...db.resources].reverse()),
      listCatalog: vi.fn().mockResolvedValue(db.catalog),
      vectorRank,
    } as unknown as Repo;

    vi.stubEnv("MOCK_AI", "1");
    vi.stubEnv("OPENAI_API_KEY", "");
    const mockOut = await getLeaderResourceLibrary(leader, {}, repo);
    vi.stubEnv("MOCK_AI", "0");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-key");
    const aiEnvOut = await getLeaderResourceLibrary(leader, {}, repo);
    expect(aiEnvOut).toEqual(mockOut);
    expect(vectorRank).not.toHaveBeenCalled();
  });
});

describe("getLeaderResourceLibrary service guards", () => {
  it("rejects non-staff roles before reading catalog", async () => {
    const listResources = vi.fn();
    const repo = { getStaffConsent: vi.fn().mockResolvedValue(true), listResources } as unknown as Repo;
    const member = { ...leader, role: "member" } as unknown as AppUser;
    await expect(getLeaderResourceLibrary(member, {}, repo)).rejects.toBeInstanceOf(AccessError);
    expect(listResources).not.toHaveBeenCalled();
  });

  it("rejects staff without current pilot consent before reading catalog", async () => {
    const listResources = vi.fn();
    const getStaffConsent = vi.fn().mockResolvedValue(false);
    const repo = { getStaffConsent, listResources } as unknown as Repo;
    await expect(getLeaderResourceLibrary(leader, {}, repo)).rejects.toBeInstanceOf(AccessError);
    expect(getStaffConsent).toHaveBeenCalledWith(leader, PILOT_CONSENT_VERSION);
    expect(listResources).not.toHaveBeenCalled();
  });
});

function toSupabaseResourceRow(r: CatalogResource) {
  const { tags, tag_sources, embedding: _embedding, ...rest } = r as CatalogResource & { embedding?: number[] | null };
  return {
    ...rest,
    resource_tags: [...tags]
      .reverse()
      .map((t) => ({ tag_key: t.tag, relevance: t.relevance, source: tag_sources?.[t.tag] ?? "ai" })),
  };
}

function mockSupabaseCatalogClient(resourcesRows: unknown[], catalogRows: unknown[], consented: boolean): SupabaseClient {
  return {
    from(table: string) {
      if (table === "resources") {
        return {
          select: () => ({
            order: () => ({
              range: async (from: number, to: number) => ({ data: resourcesRows.slice(from, to + 1), error: null }),
            }),
          }),
        };
      }
      if (table === "church_catalog") {
        return {
          select: () => ({
            eq: async (_col: string, churchId: string) => ({
              data: (catalogRows as { church_id: string }[]).filter((c) => c.church_id === churchId),
              error: null,
            }),
          }),
        };
      }
      if (table === "pilot_consents") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: consented ? { id: "consent-1" } : null, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`unexpected table: ${table}`);
    },
  } as unknown as SupabaseClient;
}

describe("demo and Supabase catalog read parity", () => {
  it("returns identical shelf view models for DemoRepo and mocked cookie-bound SupabaseRepo", async () => {
    process.env.DEMO_DATA_FILE = path.join(os.tmpdir(), `resource-library-parity-${process.pid}.json`);
    resetDemoDb();
    const demo = new DemoRepo();
    await demo.acceptStaffConsent(leader, PILOT_CONSENT_VERSION);
    await demo.acceptStaffConsent(pastor, PILOT_CONSENT_VERSION);

    const db = buildDemoDb();
    const rows = [...db.resources].reverse().map(toSupabaseResourceRow);
    const extraOther = toSupabaseResourceRow(makeResource("foreign", ["prayer", "community"], { church_id: "church-other" }));
    const supabase = new SupabaseRepo(mockSupabaseCatalogClient([extraOther, ...rows], db.catalog, true));

    for (const filters of [
      {},
      { browse: "1" },
      { shelf: "prayer" },
      { shelf: "community", q: "small" },
      { source: "bibleproject" },
      { q: "sabbath" },
    ]) {
      const fromDemo = await getLeaderResourceLibrary(leader, filters, demo);
      const fromSupabase = await getLeaderResourceLibrary(leader, filters, supabase);
      expect(fromSupabase).toEqual(fromDemo);
      expect(fromSupabase.browse.map((c) => c.id)).not.toContain("foreign");
    }

    expect(await getLeaderResourceLibrary(pastor, { shelf: "gospels" }, supabase)).toEqual(
      await getLeaderResourceLibrary(pastor, { shelf: "gospels" }, demo),
    );
  });
});

describe("seed catalog shelf audit", () => {
  it("every shipped FORMATION_SHELVES theme has at least 3 enabled real seed matches", () => {
    const db = buildDemoDb();
    const resources = db.resources as unknown as CatalogResource[];
    const shelves = buildFormationShelves(resources, db.catalog, db.churches[0].id);
    expect(shelves.map((s) => s.key)).toEqual(FORMATION_SHELVES.map((s) => s.key));
    for (const shelf of shelves) {
      expect(shelf.totalMatches).toBeGreaterThanOrEqual(MIN_SHELF_ITEMS);
      expect(shelf.items.length).toBeGreaterThanOrEqual(MIN_SHELF_ITEMS);
      for (const card of shelf.items) {
        expect(resources.some((r) => r.id === card.id && r.url === card.url)).toBe(true);
      }
    }
  });

  it("blocking on real seeds drops a thin theme out of curated shelves while keeping allowed items in browse", () => {
    const db = buildDemoDb();
    const resources = db.resources as unknown as CatalogResource[];
    const churchId = db.churches[0].id;
    const prayerMatches = resources.filter((r) => r.tags.some((t) => t.tag === "prayer")).map((r) => r.id);
    expect(prayerMatches.length).toBeGreaterThanOrEqual(5);
    const keepAllowed = new Set(prayerMatches.slice(0, 2));
    const catalog = db.catalog.map((c) =>
      prayerMatches.includes(c.resource_id) && !keepAllowed.has(c.resource_id)
        ? { ...c, status: "blocked" as const }
        : c,
    );
    const lib = buildLeaderResourceLibrary(churchId, resources, catalog);
    expect(lib.shelves.map((s) => s.key)).not.toContain("prayer");
    const browseAll = buildLeaderResourceLibrary(churchId, resources, catalog, { browse: "1" });
    for (const id of keepAllowed) expect(browseAll.browse.some((c) => c.id === id)).toBe(true);
    const shelfBrowse = buildLeaderResourceLibrary(churchId, resources, catalog, { shelf: "prayer" });
    expect(shelfBrowse.browse.map((c) => c.id).sort()).toEqual([...keepAllowed].sort());
  });
});
