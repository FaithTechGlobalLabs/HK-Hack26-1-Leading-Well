/* eslint-disable @typescript-eslint/no-explicit-any */
import os from "node:os";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeCare } from "../engine";
import { buildGroupJourney } from "../journey";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import { SupabaseCareRepo } from "../../data/supabase";
import { projectForViewer, visiblePrayerBoard, visibleTimeline, type CareViewer } from "../privacy";
import type { FollowUpStatusUpdate } from "../repo";
import type { AppUser, Repo } from "../../data/types";
import type { Evidence, FollowUpEvidence, FollowUpStatus, FollowUpStatusChange, NewEvidence } from "../types";
import { createFollowUp } from "../service";
import {
  attendance,
  careNote,
  checkin,
  event,
  followUp,
  prayer,
  supportRequest,
  leaderCheckin,
} from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-parity-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const leader: AppUser = { id: "user-leader", email: "leader@example.org", role: "leader", church_id: "church-demo", display_name: "Leader Demo", locale: "en" };
const pastor: AppUser = { id: "user-pastor", email: "pastor@example.org", role: "pastor", church_id: "church-demo", display_name: "Pastor Demo", locale: "en" };

const adminState = vi.hoisted(() => ({
  id: "sb-shared-followup",
  row: { payload: { title: "Existing payload title" } as Record<string, unknown> },
  store: {} as Record<string, any>,
  patches: [] as Record<string, unknown>[],
  updateCalls: 0,
  upserted: {} as Record<string, any>,
  upsertCalls: [] as { key: string; onConflict?: string; ignoreDuplicates?: boolean }[],
  rpcHandler: null as null | ((name: string, args: any) => Promise<{ data: any; error: any }> | { data: any; error: any }),
  bindingRows: [] as Record<string, any>[],
  bindingSeq: 0,
}));

vi.mock("../../supabase/admin", () => {
  function bindingQuery() {
    const filters: Array<(r: Record<string, any>) => boolean> = [];
    let mode: "select" | "update" | "insert" = "select";
    let patch: Record<string, any> = {};
    let rowIn: Record<string, any> = {};
    let returnIds = false;
    const exec = () => {
      if (mode === "insert") {
        adminState.bindingRows.push({
          id: `wb-${++adminState.bindingSeq}`,
          created_at: "2026-12-31T00:00:00.000Z",
          ...rowIn,
        });
        return { data: null, error: null };
      }
      const rows = adminState.bindingRows.filter((r) => filters.every((f) => f(r)));
      if (mode === "update") {
        for (const r of rows) Object.assign(r, patch);
        return { data: returnIds ? rows.map((r) => ({ id: r.id })) : null, error: null };
      }
      return { data: rows.map((r) => ({ ...r })), error: null };
    };
    const q: Record<string, any> = {
      select: (cols?: string) => {
        if (mode === "update" && cols === "id") returnIds = true;
        return q;
      },
      update: (p: Record<string, any>) => { mode = "update"; patch = p; return q; },
      insert: (r: Record<string, any>) => { mode = "insert"; rowIn = r; return q; },
      eq: (col: string, val: unknown) => { filters.push((r) => r[col] === val); return q; },
      is: (col: string, val: unknown) => { filters.push((r) => (r[col] ?? null) === val); return q; },
      maybeSingle: async () => {
        const res = exec();
        const arr = Array.isArray(res.data) ? res.data : [];
        if (arr.length > 1) return { data: null, error: { message: "more than one row" } };
        return { data: arr[0] ?? null, error: null };
      },
      then: (onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) =>
        Promise.resolve().then(() => exec()).then(onF, onR),
    };
    return q;
  }
  return {
  createSupabaseServiceClient: () => ({
    rpc: async (name: string, args: any) =>
      adminState.rpcHandler ? adminState.rpcHandler(name, args) : { data: null, error: null },
    from: (table: string) => {
      if (table === "whatsapp_leader_bindings") return bindingQuery();
      if (table !== "care_evidence") throw new Error(`unexpected table: ${table}`);
      const rowFor = (id: string) => {
        if (adminState.store[id]) {
          const s = adminState.store[id];
          return { kind: s.kind, prayed_count: s.prayed_count ?? 0, payload: { ...(s.payload ?? {}) } };
        }
        if (adminState.id === id) {
          return { kind: "follow_up", prayed_count: 0, payload: { ...adminState.row.payload } };
        }
        return null;
      };
      return {
        select: () => ({
          eq: (column: string, id: string) => ({
            maybeSingle: async () => ({
              data: column === "id" ? rowFor(id) : null,
              error: null,
            }),
          }),
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async (column: string, id: string) => {
            adminState.updateCalls++;
            adminState.patches.push(patch);
            if (column === "id") {
              if (adminState.store[id]) {
                const target = adminState.store[id];
                if (patch.payload && typeof patch.payload === "object") {
                  target.payload = { ...(patch.payload as Record<string, unknown>) };
                }
                if (typeof patch.prayed_count === "number") target.prayed_count = patch.prayed_count;
              }
              if (adminState.id === id && patch.payload && typeof patch.payload === "object") {
                adminState.row.payload = { ...(patch.payload as Record<string, unknown>) };
              }
            }
            return { data: null, error: null };
          },
        }),
        upsert: (rows: any[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
          const inserted: { id: string }[] = [];
          for (const row of rows) {
            const key = `${row.church_id}:${row.dedupe_key}`;
            adminState.upsertCalls.push({ key, onConflict: opts?.onConflict, ignoreDuplicates: opts?.ignoreDuplicates });
            if (!(key in adminState.upserted)) {
              adminState.upserted[key] = row;
              inserted.push({ id: `sb-${row.dedupe_key}` });
            }
          }
          return { select: async () => ({ data: inserted, error: null }) };
        },
      };
    },
  }),
  };
});

function fixtures(): Evidence[] {
  return [
    checkin("shared-checkin", 1, {
      author: { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: true },
      note: "Shared note",
    }),
    checkin("crisis-checkin", 1, { crisis: true, wantsContact: true, note: "secret note" }),
    leaderCheckin("leader-checkin", 1, "user-leader", { shareWithPastor: true }),
    prayer("group-prayer", 1, { body: "Please pray for my family." }),
    prayer("crisis-prayer", 1, { body: "secret crisis prayer", crisis: true }),
    prayer("pastor-prayer", 1, {
      body: "Shared with pastor",
      shareWithPastor: true,
      author: { role: "member", displayName: "Ben" },
      severity: "concern",
    }),
    prayer("leaders-prayer", 1, { body: "Leaders only", visibility: "leaders" }),
    prayer("watch-prayer", 2, {
      body: "Watch secret body",
      themes: { rest: 1 },
      author: { role: "member", displayName: "Watch Person" },
      severity: "watch",
    }),
    prayer("concern-prayer", 3, {
      body: "Concern secret body",
      themes: { grief: 2 },
      author: { role: "member", displayName: "Concern Person" },
      severity: "concern",
      status: "answered",
      prayedCount: 2,
    }),
    careNote("shared-note", 1, { shareWithPastor: true, subject: "Ben", body: "Shared note body" }),
    careNote("private-note", 1, { shareWithPastor: false, body: "Private note body" }),
    supportRequest("support", 1),
    followUp("private-followup", 1, { shareWithPastor: false }),
    followUp("shared-followup", 1, { shareWithPastor: true }),
    event("event", 1),
    attendance("attendance", 1),
  ];
}

function payload(e: Evidence): Record<string, unknown> {
  const { id: _i, dedupeKey: _d, churchId: _c, kind: _k, occurredAt: _o, createdAt: _t, source: _s, groupId: _g, ...rest } = e as any;
  return rest;
}

function sqlRow(e: Evidence, viewer: CareViewer, redactCheckin: boolean, redactPrayer: boolean) {
  let p = payload(e);
  if (redactCheckin && e.kind === "checkin") {
    p = {
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false },
      answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
      note: null,
      themes: {},
      wantsContact: false,
      crisis: e.crisis,
    };
  }
  if (redactPrayer && e.kind === "prayer") {
    p = {
      author: { role: "member", displayName: null },
      body: "",
      themes: {},
      visibility: "leaders",
      shareWithPastor: false,
      status: e.status,
      answeredAt: e.answeredAt,
      prayedCount: e.prayedCount,
      crisis: true,
    };
  }
  void viewer;
  const authorRole = e.kind === "checkin" || e.kind === "prayer" ? e.author.role : e.kind === "event" || e.kind === "attendance" ? null : "leader";
  let sharePastor = false;
  if (e.kind === "checkin") sharePastor = e.author.shareWithPastor;
  else if (e.kind === "prayer" || e.kind === "care_note" || e.kind === "follow_up") sharePastor = e.shareWithPastor;
  return {
    id: `sb-${e.dedupeKey}`,
    dedupe_key: e.dedupeKey,
    church_id: e.churchId,
    group_id: e.groupId,
    kind: e.kind,
    occurred_at: e.occurredAt,
    created_at: e.createdAt,
    source: e.source,
    payload: p,
    author_role: authorRole,
    crisis: e.kind === "checkin" || e.kind === "prayer" ? e.crisis : false,
    visibility: e.kind === "prayer" ? e.visibility : null,
    share_with_leader: e.kind === "checkin" && e.author.role === "member" ? e.author.shareWithLeader : false,
    share_with_pastor: sharePastor,
    status: e.kind === "prayer" || e.kind === "follow_up" || e.kind === "support_request" ? e.status : null,
    completed_at: e.kind === "follow_up" ? e.completedAt : null,
    resolved_at: e.kind === "support_request" ? e.resolvedAt : null,
    prayed_count: e.kind === "prayer" ? e.prayedCount : 0,
  };
}

function leaderRows(all: Evidence[]) {
  return all
    .filter((e) => {
      if (e.kind === "checkin" && e.author.role === "member" && !e.author.shareWithLeader) {
        return e.crisis || e.wantsContact;
      }
      return true;
    })
    .map((e) => sqlRow(e, { role: "leader", userId: leader.id, groupId: "group-demo" }, e.kind === "checkin" && e.author.role === "member" && !e.author.shareWithLeader, false));
}

function pastorRows(all: Evidence[]) {
  return all
    .filter((e) => {
      if (e.kind === "event" || e.kind === "attendance" || e.kind === "support_request") return true;
      if (e.kind === "checkin") return e.author.role === "leader" || (e.author.role === "member" && (e.author.shareWithPastor || e.crisis));
      if (e.kind === "prayer") return e.shareWithPastor || e.crisis;
      if (e.kind === "care_note" || e.kind === "follow_up") return e.shareWithPastor;
      return true;
    })
    .map((e) =>
      sqlRow(
        e,
        { role: "pastor", userId: pastor.id, groupId: "group-demo" },
        e.kind === "checkin" && e.author.role === "member" && !e.author.shareWithPastor && e.crisis,
        e.kind === "prayer" && !e.shareWithPastor && e.crisis,
      ),
    );
}

function mockClient(rows: any[]) {
  const result = (data: any) => {
    const obj: any = {
      select: () => obj,
      eq: () => obj,
      order: () => obj,
      limit: () => obj,
      in: () => obj,
      neq: () => obj,
      maybeSingle: () => result(Array.isArray(data) ? data[0] ?? null : data),
      then: (resolve: any, reject: any) => Promise.resolve({ data, error: null }).then(resolve, reject),
    };
    return obj;
  };
  return {
    rpc: async (name: string, args: any) => {
      if (name === "evidence_for_leader") return { data: rows.filter((r) => r.group_id === args.p_group_id), error: null };
      if (name === "evidence_for_pastor") return { data: rows.filter((r) => r.church_id === args.p_church_id), error: null };
      return { data: null, error: null };
    },
    from: (table: string) => {
      if (table === "groups") return result([{ id: "group-demo" }]);
      return result([]);
    },
  };
}

function normalize(viewer: CareViewer, evidence: Evidence[], wanted: Set<string>) {
  return evidence
    .map((e) => projectForViewer(viewer, e))
    .filter((p): p is NonNullable<typeof p> => !!p && wanted.has(p.evidence.dedupeKey))
    .map((p) => {
      const { id: _id, createdAt: _createdAt, ...rest } = p.evidence as any;
      return { ...p, evidence: rest };
    })
    .sort((a, b) => a.evidence.dedupeKey.localeCompare(b.evidence.dedupeKey));
}

describe("SupabaseCareRepo parity with DemoRepo", () => {
  let demoEvidence: Evidence[] = [];
  const all = fixtures();
  const wanted = new Set(all.map((f) => f.dedupeKey));

  beforeAll(async () => {
    resetDemoDb();
    const demo = new DemoRepo();
    await demo.appendEvidence(all as NewEvidence[]);
    demoEvidence = (await demo.listGroupEvidence("group-demo")).filter((e) => wanted.has(e.dedupeKey));
  });

  it("matches leader projections including redacted anonymous crisis rows", async () => {
    const supabase = new SupabaseCareRepo(async () => mockClient(leaderRows(all)) as any, async () => leader);
    const supabaseEvidence = await supabase.listGroupEvidence("group-demo");
    const viewer: CareViewer = { role: "leader", userId: leader.id, groupId: "group-demo" };
    expect(normalize(viewer, supabaseEvidence, wanted)).toEqual(normalize(viewer, demoEvidence, wanted));
    expect(normalize(viewer, supabaseEvidence, wanted).find((p) => p.evidence.dedupeKey === "test:crisis-checkin")?.redacted).toBe(true);
  });

  it("matches pastor projections including redacted crisis prayer", async () => {
    const supabase = new SupabaseCareRepo(async () => mockClient(pastorRows(all)) as any, async () => pastor);
    const supabaseEvidence = await supabase.listChurchEvidence("church-demo");
    const viewer: CareViewer = { role: "pastor", userId: pastor.id, groupId: "group-demo" };
    expect(normalize(viewer, supabaseEvidence, wanted)).toEqual(normalize(viewer, demoEvidence, wanted));
    expect(normalize(viewer, supabaseEvidence, wanted).find((p) => p.evidence.dedupeKey === "test:crisis-prayer")?.redacted).toBe(true);
  });

  it("maps prayer severity from payload JSONB and omits unshared non-crisis prayers matching demo analysis", async () => {
    const supabase = new SupabaseCareRepo(async () => mockClient(pastorRows(all)) as any, async () => pastor);
    const supabaseEvidence = await supabase.listChurchEvidence("church-demo");

    expect(supabaseEvidence.some((e) => e.dedupeKey === "test:concern-prayer")).toBe(false);
    expect(supabaseEvidence.some((e) => e.dedupeKey === "test:watch-prayer")).toBe(false);
    const serializedAll = JSON.stringify(supabaseEvidence);
    for (const secret of ["Concern secret body", "Concern Person", "Watch secret body", "Watch Person"]) {
      expect(serializedAll).not.toContain(secret);
    }

    const shared = supabaseEvidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:pastor-prayer");
    expect(shared).toMatchObject({ severity: "concern", body: "Shared with pastor" });
    expect("aggregateOnly" in (shared ?? {})).toBe(false);

    const viewer: CareViewer = { role: "pastor", userId: pastor.id, groupId: "group-demo" };
    const shape = (analysis: ReturnType<typeof analyzeCare>) => ({
      ...analysis,
      generatedAt: "normalized",
      signals: analysis.signals.map(({ evidenceIds, ...rest }) => ({ ...rest, evidenceCount: evidenceIds.length })),
    });
    const demoVisible = visibleTimeline(viewer, demoEvidence).map((p) => p.evidence);
    const supaVisible = visibleTimeline(viewer, supabaseEvidence).map((p) => p.evidence);
    const demoAnalysis = shape(analyzeCare(demoVisible, { now: "2026-12-18T12:00:00.000Z", scope: "pastor" }));
    const supaAnalysis = shape(analyzeCare(supaVisible, { now: "2026-12-18T12:00:00.000Z", scope: "pastor" }));
    expect(supaAnalysis).toEqual(demoAnalysis);
    expect(supaAnalysis.signals.find((s) => s.code === "prayer_concern")).toMatchObject({ count: 1, evidenceCount: 1 });
    expect(supaAnalysis.signals.some((s) => s.code === ("prayer_watch" as never))).toBe(false);
    expect(visiblePrayerBoard(viewer, supabaseEvidence).map((p) => p.body)).toEqual(
      visiblePrayerBoard(viewer, demoEvidence).map((p) => p.body),
    );

    const demoJourney = buildGroupJourney({
      groupId: "group-demo",
      projected: visibleTimeline({ role: "leader", userId: leader.id, groupId: "group-demo" }, demoEvidence),
      now: "2026-12-18T12:00:00.000Z",
    });
    const leaderSupabase = new SupabaseCareRepo(async () => mockClient(leaderRows(all)) as any, async () => leader);
    const supaJourney = buildGroupJourney({
      groupId: "group-demo",
      projected: visibleTimeline({ role: "leader", userId: leader.id, groupId: "group-demo" }, await leaderSupabase.listGroupEvidence("group-demo")),
      now: "2026-12-18T12:00:00.000Z",
    });
    expect(supaJourney.weeks).toEqual(demoJourney.weeks);
    expect(supaJourney.milestones.map(({ body, answeredAt }) => ({ body, answeredAt }))).toEqual(
      demoJourney.milestones.map(({ body, answeredAt }) => ({ body, answeredAt })),
    );
    expect(supaJourney.hasActivity).toBe(demoJourney.hasActivity);
  });

  it("falls back to legacy row.severity while preferring payload.severity and never writing top-level severity", async () => {
    const sharedWatch = prayer("legacy-watch", 1, {
      severity: "watch",
      shareWithPastor: true,
      body: "Shared watch prayer",
    });
    const row: any = sqlRow(sharedWatch, { role: "pastor", userId: pastor.id, groupId: "group-demo" }, false, false);
    delete row.payload.severity;
    row.severity = "watch";
    const supabase = new SupabaseCareRepo(async () => mockClient([row]) as any, async () => pastor);
    const mapped = await supabase.listGroupEvidence("group-demo");
    expect(mapped.find((e) => e.dedupeKey === "test:legacy-watch")).toMatchObject({ severity: "watch" });

    row.payload.severity = "concern";
    const mappedBoth = await supabase.listGroupEvidence("group-demo");
    expect(mappedBoth.find((e) => e.dedupeKey === "test:legacy-watch")).toMatchObject({ severity: "concern" });

    const fresh = prayer("fresh-upsert", 1, { severity: "concern", body: "Fresh prayer" });
    await supabase.appendEvidence([fresh as NewEvidence]);
    const upsertRow = Object.values(adminState.upserted).find((r: any) => r.dedupe_key === fresh.dedupeKey) as any;
    expect(upsertRow).toBeDefined();
    expect("severity" in upsertRow).toBe(false);
    expect(upsertRow.payload.severity).toBe("concern");
  });

  it("increments aggregate prayer support identically across runtimes and persists RPC prayer severity", async () => {
    resetDemoDb();
    const demo = new DemoRepo();
    const probe: NewEvidence = {
      dedupeKey: "test:engagement-parity",
      churchId: "church-demo",
      groupId: "group-demo",
      occurredAt: "2026-12-18T11:00:00.000Z",
      source: { kind: "native", channel: "prayer" },
      kind: "prayer",
      body: "Engagement parity prayer",
      themes: {},
      author: { role: "member", displayName: null },
      visibility: "group",
      shareWithPastor: false,
      status: "open",
      answeredAt: null,
      prayedCount: 0,
      crisis: false,
      severity: "concern",
      consentVersion: null,
    };
    await demo.appendEvidence([probe]);
    const stored = (await demo.listGroupEvidence("group-demo")).find(
      (e): e is Evidence => e.kind === "prayer" && e.dedupeKey === "test:engagement-parity",
    );
    if (!stored) throw new Error("missing support probe");

    expect(await demo.incrementPrayerSupport(stored.id)).toBe(1);
    expect(await demo.incrementPrayerSupport(stored.id)).toBe(2);
    await expect(demo.incrementPrayerSupport("missing-prayer")).rejects.toThrow("Prayer not found");

    adminState.store = {
      "sb-support-prayer": { kind: "prayer", prayed_count: 0, payload: { prayedCount: 0, severity: "concern" } },
      "sb-support-checkin": { kind: "checkin", prayed_count: 0, payload: {} },
    };
    try {
      const supabase = new SupabaseCareRepo(async () => mockClient([]) as any, async () => leader);
      expect(await supabase.incrementPrayerSupport("sb-support-prayer")).toBe(1);
      expect(await supabase.incrementPrayerSupport("sb-support-prayer")).toBe(2);
      await expect(supabase.incrementPrayerSupport("sb-support-checkin")).rejects.toThrow("Prayer not found");
      await expect(supabase.incrementPrayerSupport("missing-prayer")).rejects.toThrow("Prayer not found");

      adminState.rpcHandler = async (name, args) => {
        if (name === "submit_care_prayer") {
          const id = "sb-rpc-prayer-severity";
          const p = args.p_payload;
          adminState.store[id] = {
            kind: "prayer",
            prayed_count: 0,
            payload: { body: p.body, prayedCount: 0, themes: p.themes, author: p.author },
          };
          return { data: id, error: null };
        }
        return { data: null, error: null };
      };
      const result = await supabase.appendEvidence([probe], { token: "demo-care" });
      expect(result).toEqual({ inserted: 1, skipped: 0 });
      expect(adminState.store["sb-rpc-prayer-severity"].payload.severity).toBe("concern");
      expect(adminState.store["sb-rpc-prayer-severity"].payload.body).toBe("Engagement parity prayer");
    } finally {
      adminState.rpcHandler = null;
      adminState.store = {};
    }
  });


  it("normalizes legacy follow-up rows missing contactedAt and statusHistory", async () => {
    const legacy = followUp("legacy-followup", 4, { shareWithPastor: true });
    const row = sqlRow(legacy, { role: "leader", userId: leader.id, groupId: "group-demo" }, false, false);
    delete row.payload.contactedAt;
    delete row.payload.statusHistory;

    const supabase = new SupabaseCareRepo(async () => mockClient([row]) as any, async () => leader);
    const evidence = await supabase.listGroupEvidence("group-demo");
    const returned = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up");
    expect(returned).toBeDefined();
    if (!returned) return;
    expect(returned.contactedAt).toBeNull();
    expect(returned.statusHistory).toEqual([]);

    const viewer: CareViewer = { role: "leader", userId: leader.id, groupId: "group-demo" };
    const demoDefault = followUp("legacy-followup", 4, { shareWithPastor: true });
    const normalizeProjection = (p: ReturnType<typeof projectForViewer>) => {
      if (!p) return p;
      const e = p.evidence as any;
      return {
        ...p,
        evidence: { ...e, id: "normalized", createdAt: "normalized", consentVersion: e.consentVersion ?? null },
      };
    };
    const projected = normalizeProjection(projectForViewer(viewer, returned));
    expect(projected).toEqual(normalizeProjection(projectForViewer(viewer, demoDefault)));
    expect(projected?.evidence).toMatchObject({
      dedupeKey: "test:legacy-followup",
      title: legacy.title,
      status: legacy.status,
      dueAt: legacy.dueAt,
    });
  });

  it("patches narrow row columns and payload fields and matches DemoRepo", async () => {
    adminState.patches.length = 0;
    adminState.row.payload = { title: "Existing payload title" };

    const t1 = "2026-12-20T01:00:00.000Z";
    const t2 = "2026-12-20T02:00:00.000Z";
    const t3 = "2026-12-20T03:00:00.000Z";
    const entry = (status: FollowUpStatus, at: string): FollowUpStatusChange => ({
      status,
      byId: leader.id,
      byName: "Leader Demo",
      byRole: "leader",
      at,
    });
    const history1 = [entry("contacted", t1)];
    const history2 = [...history1, entry("done", t2)];
    const history3 = [...history2, entry("open", t3)];
    const updates: FollowUpStatusUpdate[] = [
      { status: "contacted", contactedAt: t1, completedAt: null, statusHistory: history1 },
      { status: "done", contactedAt: t1, completedAt: t2, statusHistory: history2 },
      { status: "open", contactedAt: null, completedAt: null, statusHistory: history3 },
    ];

    const supabase = new SupabaseCareRepo(async () => mockClient([]) as any, async () => leader);
    for (const update of updates) await supabase.updateFollowUp(adminState.id, update);

    expect(adminState.patches).toHaveLength(3);
    for (const patch of adminState.patches) {
      expect(patch).toHaveProperty("status");
      expect(patch).toHaveProperty("completed_at");
      expect(patch).not.toHaveProperty("contacted_at");
      expect(Object.keys(patch).sort()).toEqual(["completed_at", "payload", "status"]);
    }
    expect(adminState.patches[0]).toMatchObject({ status: "contacted", completed_at: null });
    expect(adminState.patches[1]).toMatchObject({ status: "done", completed_at: t2 });
    expect(adminState.patches[2]).toMatchObject({ status: "open", completed_at: null });

    const finalPayload = adminState.patches[2].payload as Record<string, unknown>;
    expect(finalPayload).toEqual({
      title: "Existing payload title",
      status: "open",
      contactedAt: null,
      completedAt: null,
      statusHistory: history3,
    });
    expect(adminState.row.payload).toEqual(finalPayload);

    const demo = new DemoRepo();
    await demo.appendEvidence([followUp("write-parity-followup", 2, { shareWithPastor: true })]);
    const appended = (await demo.listChurchEvidence("church-demo")).find(
      (e): e is FollowUpEvidence => e.kind === "follow_up" && e.dedupeKey === "test:write-parity-followup",
    );
    expect(appended).toBeDefined();
    if (!appended) return;
    for (const update of updates) await demo.updateFollowUp(appended.id, update);
    const stored = (await demo.listChurchEvidence("church-demo")).find(
      (e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === appended.id,
    );
    expect(stored).toBeDefined();
    if (!stored) return;
    expect({
      status: stored.status,
      contactedAt: stored.contactedAt,
      completedAt: stored.completedAt,
      statusHistory: stored.statusHistory,
    }).toEqual({
      status: finalPayload.status,
      contactedAt: finalPayload.contactedAt,
      completedAt: finalPayload.completedAt,
      statusHistory: finalPayload.statusHistory,
    });
  });

  describe("updateOutreachConfirmation", () => {
    const t1 = "2026-12-20T01:00:00.000Z";
    const t2 = "2026-12-20T02:00:00.000Z";

    function resetOutreachStore() {
      adminState.store = {};
      adminState.patches.length = 0;
      adminState.updateCalls = 0;
    }

    it("merges payload only, keeps first timestamp with zero second updates, and reads back on both list paths", async () => {
      resetOutreachStore();
      const fuRow = sqlRow(followUp("outreach-fu", 1), { role: "leader", userId: leader.id, groupId: "group-demo" }, false, false);
      fuRow.id = "sb-outreach-fu";
      const ciRow = sqlRow(
        checkin("outreach-ci", 1, {
          wantsContact: true,
          author: { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: false },
        }),
        { role: "leader", userId: leader.id, groupId: "group-demo" },
        false,
        false,
      );
      ciRow.id = "sb-outreach-ci";
      adminState.store[fuRow.id] = fuRow;
      adminState.store[ciRow.id] = ciRow;
      const rows = [fuRow, ciRow];
      const supabase = new SupabaseCareRepo(async () => mockClient(rows) as any, async () => leader);

      expect(await supabase.updateOutreachConfirmation(fuRow.id, t1)).toBe(t1);
      expect(adminState.patches).toHaveLength(1);
      expect(Object.keys(adminState.patches[0])).toEqual(["payload"]);
      expect(adminState.patches[0]).not.toHaveProperty("status");
      expect(adminState.patches[0]).not.toHaveProperty("completed_at");
      expect(fuRow.status).toBe("open");
      expect(fuRow.completed_at).toBeNull();
      expect(fuRow.payload.title).toBeTruthy();
      const originalTitle = fuRow.payload.title;
      expect(fuRow.payload.status).toBe("open");
      expect(fuRow.payload.title).toBe(originalTitle);
      const callsAfterFirst = adminState.updateCalls;
      expect(await supabase.updateOutreachConfirmation(fuRow.id, t2)).toBe(t1);
      expect(adminState.updateCalls).toBe(callsAfterFirst);
      expect(adminState.patches).toHaveLength(1);
      expect(fuRow.payload.outreachConfirmedAt).toBe(t1);

      expect(await supabase.updateOutreachConfirmation(ciRow.id, t1)).toBe(t1);
      for (const list of [
        await supabase.listGroupEvidence("group-demo"),
        await supabase.listChurchEvidence("church-demo"),
      ]) {
        const fu = list.find((e) => e.id === fuRow.id);
        const ci = list.find((e) => e.id === ciRow.id);
        expect(fu && "outreachConfirmedAt" in fu ? fu.outreachConfirmedAt : undefined).toBe(t1);
        expect(ci && "outreachConfirmedAt" in ci ? ci.outreachConfirmedAt : undefined).toBe(t1);
        expect(fu && fu.kind === "follow_up" ? fu.status : undefined).toBe("open");
        expect(fu && fu.kind === "follow_up" ? fu.completedAt : undefined).toBeNull();
      }

      const patchesBeforeMissing = adminState.patches.length;
      await expect(supabase.updateOutreachConfirmation("sb-missing-outreach", t1)).rejects.toThrow();
      expect(adminState.patches).toHaveLength(patchesBeforeMissing);
    });

    it("produces identical projected outreachConfirmedAt sequences on DemoRepo and mocked SupabaseCareRepo", async () => {
      resetOutreachStore();
      resetDemoDb();
      const demo = new DemoRepo();
      await demo.appendEvidence([
        checkin("parity-oc-ci", 1, {
          wantsContact: true,
          author: { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: false },
        }) as NewEvidence,
        followUp("parity-oc-fu", 1, { shareWithPastor: false }) as NewEvidence,
      ]);
      const demoRows = (await demo.listGroupEvidence("group-demo")).filter((e) =>
        e.dedupeKey === "test:parity-oc-ci" || e.dedupeKey === "test:parity-oc-fu",
      );
      expect(demoRows).toHaveLength(2);

      const sbRows = demoRows.map((e) => {
        const row = sqlRow(e, { role: "leader", userId: leader.id, groupId: "group-demo" }, false, false);
        row.id = e.id;
        adminState.store[row.id] = row;
        return row;
      });
      const supabase = new SupabaseCareRepo(async () => mockClient(sbRows) as any, async () => leader);
      const ciId = demoRows.find((e) => e.dedupeKey === "test:parity-oc-ci")!.id;
      const fuId = demoRows.find((e) => e.dedupeKey === "test:parity-oc-fu")!.id;

      const demoSeq = [
        await demo.updateOutreachConfirmation(ciId, t1),
        await demo.updateOutreachConfirmation(ciId, t2),
        await demo.updateOutreachConfirmation(fuId, t2),
      ];
      const sbSeq = [
        await supabase.updateOutreachConfirmation(ciId, t1),
        await supabase.updateOutreachConfirmation(ciId, t2),
        await supabase.updateOutreachConfirmation(fuId, t2),
      ];
      expect(sbSeq).toEqual(demoSeq);
      expect(demoSeq).toEqual([t1, t1, t2]);
      expect(adminState.patches).toHaveLength(2);
      for (const patch of adminState.patches) expect(Object.keys(patch)).toEqual(["payload"]);

      const demoGroup = await demo.listGroupEvidence("group-demo");
      const sbGroup = await supabase.listGroupEvidence("group-demo");
      const demoChurch = await demo.listChurchEvidence("church-demo");
      const sbChurch = await supabase.listChurchEvidence("church-demo");
      const viewer: CareViewer = { role: "leader", userId: leader.id, groupId: "group-demo" };
      const onlyPair = new Set(["test:parity-oc-ci", "test:parity-oc-fu"]);
      expect(normalize(viewer, sbGroup, onlyPair)).toEqual(normalize(viewer, demoGroup, onlyPair));
      expect(normalize(viewer, sbChurch, onlyPair)).toEqual(normalize(viewer, demoChurch, onlyPair));

      const patchesBeforeMissing = adminState.patches.length;
      await expect(demo.updateOutreachConfirmation("missing-demo-outreach", t1)).rejects.toThrow();
      expect(adminState.patches).toHaveLength(patchesBeforeMissing);
    });
  });

  it("creates at most one follow-up per guided dedupeKey on DemoRepo and mocked SupabaseCareRepo", async () => {
    adminState.upserted = {};
    adminState.upsertCalls = [];
    resetDemoDb();
    const dedupeKey = "weekly-guided-follow-up:group-demo:signal:crisis:2026-12-28T00:00:00.000Z";
    const demo = new DemoRepo();
    const supabase = new SupabaseCareRepo(async () => mockClient([]) as any, async () => leader);
    const supabaseRepo = Object.assign(Object.create(demo), { care: supabase }) as Repo;

    expect(await createFollowUp("group-demo", leader, {}, "leader", demo, { dedupeKey })).toEqual({ ok: true });
    expect(await createFollowUp("group-demo", leader, {}, "leader", demo, { dedupeKey })).toEqual({ ok: true });
    const demoRows = (await demo.listGroupEvidence("group-demo")).filter(
      (e) => e.kind === "follow_up" && e.dedupeKey === dedupeKey,
    );
    expect(demoRows).toHaveLength(1);

    expect(await createFollowUp("group-demo", leader, {}, "leader", supabaseRepo, { dedupeKey })).toEqual({
      ok: true,
    });
    expect(await createFollowUp("group-demo", leader, {}, "leader", supabaseRepo, { dedupeKey })).toEqual({
      ok: true,
    });
    expect(Object.keys(adminState.upserted)).toEqual([`church-demo:${dedupeKey}`]);
    expect(adminState.upsertCalls).toEqual([
      { key: `church-demo:${dedupeKey}`, onConflict: "church_id,dedupe_key", ignoreDuplicates: true },
      { key: `church-demo:${dedupeKey}`, onConflict: "church_id,dedupe_key", ignoreDuplicates: true },
    ]);
    const sbRow = adminState.upserted[`church-demo:${dedupeKey}`];
    expect(sbRow.kind).toBe("follow_up");
    expect(sbRow.status).toBe("open");
    expect(typeof sbRow.payload.title).toBe("string");
    expect(sbRow.payload.title.length).toBeGreaterThan(0);
    expect(sbRow.payload.title).not.toContain("Ben");
  });
});

describe("WhatsApp binding repo parity (DemoRepo vs mocked service-role SupabaseCareRepo)", () => {
  const phoneA = "+85291112222";
  const phoneB = "+85293334444";
  const t0 = "2026-12-31T00:00:00.000Z";
  const t5 = "2026-12-31T00:05:00.000Z";
  const t10 = "2026-12-31T00:10:00.000Z";

  const shape = (b: import("../types").WhatsAppLeaderBinding | null) =>
    b
      ? {
          userId: b.userId,
          churchId: b.churchId,
          phoneE164: b.phoneE164,
          verifiedAt: b.verifiedAt,
          revokedAt: b.revokedAt,
          pendingCode: b.pendingCode,
          pendingExpiresAt: b.pendingExpiresAt,
        }
      : null;

  beforeEach(() => {
    resetDemoDb();
    adminState.bindingRows = [];
    adminState.bindingSeq = 0;
  });

  it("runs pending, expiry, one-time consume, phone switch, phone collision and revoke identically on both repos via service role only", async () => {
    const demo = new DemoRepo();
    // Cookie-bound client throws: binding methods must only use the service-role admin client.
    const sb = new SupabaseCareRepo(async () => { throw new Error("cookie client must not be used"); }, async () => null);

    for (const repo of [demo.care, sb]) {
      expect(await repo.getActiveWhatsAppBindingByPhone(phoneA)).toBeNull();
      expect(await repo.getWhatsAppBindingStateForUser("user-leader", t0)).toEqual({ active: null, pending: null });

      await repo.savePendingWhatsAppCode({ userId: "user-leader", churchId: "church-demo", code: "CODE1111", expiresAt: t10, now: t0 });
      await repo.savePendingWhatsAppCode({ userId: "user-leader", churchId: "church-demo", code: "CODE2222", expiresAt: t10, now: t0 });
      // Issuing a newer pending code invalidates the previous one.
      expect(await repo.completeWhatsAppLink({ code: "CODE1111", phoneE164: phoneA, now: t5 })).toBe(false);
      // Expiry boundary (now === expiresAt) is expired.
      expect(await repo.completeWhatsAppLink({ code: "CODE2222", phoneE164: phoneA, now: t10 })).toBe(false);

      expect(await repo.completeWhatsAppLink({ code: "CODE2222", phoneE164: phoneA, now: t5 })).toBe(true);
      // One-time: replaying the consumed code on another phone fails and changes nothing.
      expect(await repo.completeWhatsAppLink({ code: "CODE2222", phoneE164: phoneB, now: t5 })).toBe(false);
      expect(await repo.getActiveWhatsAppBindingByPhone(phoneB)).toBeNull();
      expect(await repo.getWhatsAppBindingStateForUser("user-leader", t5)).toMatchObject({
        active: { phoneE164: phoneA },
        pending: null,
      });

      // Second pending code while an active binding exists keeps the active row visible until link completes.
      await repo.savePendingWhatsAppCode({ userId: "user-leader", churchId: "church-demo", code: "CODE3333", expiresAt: t10, now: t5 });
      expect(await repo.getWhatsAppBindingStateForUser("user-leader", t5)).toMatchObject({
        active: { phoneE164: phoneA },
        pending: { code: "CODE3333" },
      });
      expect(await repo.completeWhatsAppLink({ code: "CODE3333", phoneE164: phoneB, now: t5 })).toBe(true);
      expect(await repo.getActiveWhatsAppBindingByPhone(phoneA)).toBeNull();
      expect((await repo.getActiveWhatsAppBindingByPhone(phoneB))?.userId).toBe("user-leader");

      // Another user claiming phoneB revokes user-leader's active row for phoneB.
      await repo.savePendingWhatsAppCode({ userId: "user-leader-2", churchId: "church-demo", code: "CODE4444", expiresAt: t10, now: t5 });
      expect(await repo.completeWhatsAppLink({ code: "CODE4444", phoneE164: phoneB, now: t5 })).toBe(true);
      expect((await repo.getActiveWhatsAppBindingByPhone(phoneB))?.userId).toBe("user-leader-2");
      expect((await repo.getWhatsAppBindingStateForUser("user-leader", t5)).active).toBeNull();

      await repo.revokeWhatsAppBindingsForUser("user-leader-2", "2026-12-31T00:06:00.000Z");
      expect(await repo.getActiveWhatsAppBindingByPhone(phoneB)).toBeNull();
      expect(await repo.completeWhatsAppLink({ code: "CODE4444", phoneE164: phoneB, now: t5 })).toBe(false);
    }

    const dState = await demo.care.getWhatsAppBindingStateForUser("user-leader-2", t10);
    expect(dState.active).toBeNull();
    expect(dState.pending).toBeNull();
    expect(shape(await demo.care.getActiveWhatsAppBindingByPhone(phoneA))).toEqual(shape(await sb.getActiveWhatsAppBindingByPhone(phoneA)));
    expect(await demo.care.getActiveWhatsAppBindingByPhone(phoneB)).toEqual(await sb.getActiveWhatsAppBindingByPhone(phoneB));
    expect(adminState.bindingRows.filter((r) => r.revoked_at === null && r.phone_e164 !== null)).toHaveLength(0);
  });
});
