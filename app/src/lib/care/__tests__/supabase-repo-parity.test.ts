/* eslint-disable @typescript-eslint/no-explicit-any */
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { analyzeCare } from "../engine";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import { SupabaseCareRepo } from "../../data/supabase";
import { projectForViewer, visibleAnalysisEvidence, type CareViewer } from "../privacy";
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
}));

vi.mock("../../supabase/admin", () => ({
  createSupabaseServiceClient: () => ({
    rpc: async (name: string, args: any) =>
      adminState.rpcHandler ? adminState.rpcHandler(name, args) : { data: null, error: null },
    from: (table: string) => {
      if (table !== "care_evidence") throw new Error(`unexpected table: ${table}`);
      return {
        select: () => ({
          eq: (column: string, id: string) => ({
            maybeSingle: async () => ({
              data:
                column === "id"
                  ? adminState.store[id]
                    ? { payload: { ...adminState.store[id].payload } }
                    : adminState.id === id
                      ? { payload: { ...adminState.row.payload } }
                      : null
                  : null,
              error: null,
            }),
          }),
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async (column: string, id: string) => {
            adminState.updateCalls++;
            adminState.patches.push(patch);
            if (column === "id" && patch.payload && typeof patch.payload === "object") {
              if (adminState.store[id]) {
                adminState.store[id].payload = { ...(patch.payload as Record<string, unknown>) };
              }
              if (adminState.id === id) {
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
}));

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
      severity: e.severity ?? null,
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
    severity: e.kind === "prayer" ? e.severity ?? null : null,
  };
}

function aggregatePastorRow(e: Evidence) {
  if (e.kind !== "prayer") throw new Error("expected prayer");
  const row = sqlRow(e, { role: "pastor", userId: pastor.id, groupId: "group-demo" }, false, false);
  row.payload = {
    author: { role: "member", displayName: null },
    body: "",
    themes: {},
    visibility: "leaders",
    shareWithPastor: false,
    status: e.status,
    answeredAt: e.answeredAt,
    prayedCount: e.prayedCount,
    crisis: false,
    severity: e.severity,
    aggregateOnly: true,
  };
  return row;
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
      if (e.kind === "prayer") {
        if (e.shareWithPastor || e.crisis) return true;
        return e.severity === "watch" || e.severity === "concern";
      }
      if (e.kind === "care_note" || e.kind === "follow_up") return e.shareWithPastor;
      return true;
    })
    .map((e) => {
      if (e.kind === "prayer" && !e.shareWithPastor && !e.crisis && (e.severity === "watch" || e.severity === "concern")) {
        return aggregatePastorRow(e);
      }
      return sqlRow(
        e,
        { role: "pastor", userId: pastor.id, groupId: "group-demo" },
        e.kind === "checkin" && e.author.role === "member" && !e.author.shareWithPastor && e.crisis,
        e.kind === "prayer" && !e.shareWithPastor && e.crisis,
      );
    });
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

  it("maps prayer severity and returns contentless aggregate-only placeholders matching demo analysis", async () => {
    const supabase = new SupabaseCareRepo(async () => mockClient(pastorRows(all)) as any, async () => pastor);
    const supabaseEvidence = await supabase.listChurchEvidence("church-demo");

    const concern = supabaseEvidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:concern-prayer");
    expect(concern).toMatchObject({
      severity: "concern",
      aggregateOnly: true,
      body: "",
      themes: {},
      crisis: false,
      status: "answered",
      prayedCount: 2,
    });
    if (concern?.kind === "prayer") expect(concern.author).toEqual({ role: "member", displayName: null });
    const watch = supabaseEvidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:watch-prayer");
    expect(watch).toMatchObject({ severity: "watch", aggregateOnly: true, body: "", themes: {} });

    const shared = supabaseEvidence.find((e) => e.kind === "prayer" && e.dedupeKey === "test:pastor-prayer");
    expect(shared).toMatchObject({ severity: "concern", body: "Shared with pastor" });
    expect(shared?.kind === "prayer" && shared.aggregateOnly).toBeFalsy();

    const serialized = JSON.stringify(supabaseEvidence.filter((e) => e.kind === "prayer" && e.aggregateOnly));
    for (const secret of [
      "Concern secret body",
      "Concern Person",
      "Watch secret body",
      "Watch Person",
      "grief",
      "rest",
    ]) {
      expect(serialized).not.toContain(secret);
    }

    const viewer: CareViewer = { role: "pastor", userId: pastor.id, groupId: "group-demo" };
    const shape = (analysis: ReturnType<typeof analyzeCare>) => ({
      ...analysis,
      signals: analysis.signals.map(({ evidenceIds, ...rest }) => ({ ...rest, evidenceCount: evidenceIds.length })),
    });
    const demoAnalysis = shape(
      analyzeCare(
        visibleAnalysisEvidence(viewer, demoEvidence).map((p) => p.evidence),
        { now: "2026-12-18T12:00:00.000Z", scope: "pastor" },
      ),
    );
    const supaAnalysis = shape(
      analyzeCare(
        visibleAnalysisEvidence(viewer, supabaseEvidence).map((p) => p.evidence),
        { now: "2026-12-18T12:00:00.000Z", scope: "pastor" },
      ),
    );
    expect(supaAnalysis).toEqual(demoAnalysis);
    expect(supaAnalysis.signals.find((s) => s.code === "prayer_concern")).toMatchObject({ count: 2, evidenceCount: 1 });
    expect(supaAnalysis.signals.find((s) => s.code === "prayer_watch")).toMatchObject({ count: 1, evidenceCount: 0 });
  });

  it("matches engagement toggles, seen counts and reaction events across runtimes", async () => {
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
    if (!stored) throw new Error("missing engagement probe");
    const id = stored.id;

    const state = {
      prayers: new Map<
        string,
        { groupId: string; visibility: "group" | "leaders"; crisis: boolean; severity?: string; count: number }
      >([[id, { groupId: "group-demo", visibility: "group", crisis: false, severity: "concern", count: 0 }]]),
      reactions: new Set<string>(),
      views: new Set<string>(),
      events: [] as { evidenceId: string; createdAt: string }[],
      createdAt: "2026-12-18T12:00:00.000Z",
    };
    const toggle = (prayerId: string, actorRef: string) => {
      const prayer = state.prayers.get(prayerId);
      if (!prayer) return { ok: false };
      const key = `${prayerId}|${actorRef}`;
      if (state.reactions.has(key)) {
        state.reactions.delete(key);
        state.events = state.events.filter((e) => e.evidenceId !== prayerId);
        prayer.count = Math.max(0, prayer.count - 1);
        return { ok: true, reacted: false, count: prayer.count };
      }
      state.reactions.add(key);
      state.events.push({ evidenceId: prayerId, createdAt: state.createdAt });
      prayer.count += 1;
      return { ok: true, reacted: true, count: prayer.count };
    };
    const engagementRows = (actorRef: string | null) =>
      [...state.prayers.entries()].map(([pid, prayer]) => ({
        evidence_id: pid,
        prayed_count: prayer.count,
        reacted: actorRef != null && state.reactions.has(`${pid}|${actorRef}`),
        seen_count: [...state.views].filter((v) => v.startsWith(`${pid}|`)).length,
      }));
    const rpc = (name: string, args: any) => {
      if (name === "toggle_member_prayer_reaction") {
        const prayer = state.prayers.get(args.p_prayer_id);
        if (
          !prayer ||
          prayer.groupId !== "group-demo" ||
          prayer.visibility !== "group" ||
          prayer.crisis ||
          prayer.severity === "crisis" ||
          !String(args.p_actor_ref).startsWith("m:")
        ) {
          return { data: null, error: { message: "ineligible" } };
        }
        return { data: toggle(args.p_prayer_id, args.p_actor_ref), error: null };
      }
      if (name === "record_member_prayer_views") {
        let recorded = 0;
        for (const pid of (args.p_prayer_ids ?? []) as string[]) {
          const prayer = state.prayers.get(pid);
          if (
            !prayer ||
            prayer.groupId !== "group-demo" ||
            prayer.visibility !== "group" ||
            prayer.crisis ||
            prayer.severity === "crisis"
          ) {
            continue;
          }
          const key = `${pid}|${args.p_actor_ref}`;
          if (state.views.has(key)) continue;
          state.views.add(key);
          recorded++;
        }
        return { data: recorded, error: null };
      }
      if (name === "get_member_prayer_engagement") {
        return { data: engagementRows(args.p_actor_ref), error: null };
      }
      if (name === "toggle_leader_prayer_reaction") {
        const prayer = state.prayers.get(args.p_prayer_id);
        if (!prayer || prayer.crisis || prayer.severity === "crisis") {
          return { data: null, error: { message: "ineligible" } };
        }
        return { data: toggle(args.p_prayer_id, args.p_actor_ref), error: null };
      }
      if (name === "get_leader_prayer_engagement") {
        return { data: engagementRows(args.p_actor_ref), error: null };
      }
      if (name === "group_reaction_events") {
        return {
          data: state.events.map((e) => ({
            group_id: state.prayers.get(e.evidenceId)?.groupId ?? "group-demo",
            occurred_at: e.createdAt,
          })),
          error: null,
        };
      }
      return { data: null, error: null };
    };
    adminState.rpcHandler = (name, args) => rpc(name, args);
    try {
      const cookieClient = async () =>
        ({
          rpc: async (name: string, args: any) => rpc(name, args),
          from: () => ({
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
          }),
        }) as any;
      const supabase = new SupabaseCareRepo(cookieClient, async () => leader);

      const beforeEvents = (await demo.listReactionEvents({ groupId: "group-demo" })).length;
      const memberRef = `m:${"c".repeat(32)}`;
      const leaderRef = `u:${leader.id}`;

      const demoOn = await demo.togglePrayerReaction(id, memberRef, { token: "demo-care" });
      const supaOn = await supabase.togglePrayerReaction(id, memberRef, { token: "demo-care" });
      expect(supaOn).toEqual(demoOn);
      expect(demoOn).toEqual({ ok: true, reacted: true, count: 1 });

      expect(await demo.recordPrayerViews([id], memberRef, { token: "demo-care" })).toBe(1);
      expect(await supabase.recordPrayerViews([id], memberRef, { token: "demo-care" })).toBe(1);
      expect(await demo.recordPrayerViews([id], memberRef, { token: "demo-care" })).toBe(0);
      expect(await supabase.recordPrayerViews([id], memberRef, { token: "demo-care" })).toBe(0);

      const demoEng = await demo.getPrayerEngagement([id], memberRef, { token: "demo-care" });
      expect(await supabase.getPrayerEngagement([id], memberRef, { token: "demo-care" })).toEqual(demoEng);
      expect(demoEng[id]).toEqual({ count: 1, reacted: true, seenCount: 1 });

      expect((await demo.listReactionEvents({ groupId: "group-demo" })).length).toBe(beforeEvents + 1);
      expect(await supabase.listReactionEvents({ groupId: "group-demo" })).toEqual([
        { groupId: "group-demo", occurredAt: state.createdAt },
      ]);

      const demoLeader = await demo.togglePrayerReaction(id, leaderRef);
      const supaLeader = await supabase.togglePrayerReaction(id, leaderRef);
      expect(supaLeader).toEqual(demoLeader);
      expect(demoLeader).toEqual({ ok: true, reacted: true, count: 2 });
      const demoLeaderEng = await demo.getPrayerEngagement([id], leaderRef, { groupId: "group-demo" });
      expect(await supabase.getPrayerEngagement([id], leaderRef, { groupId: "group-demo" })).toEqual(demoLeaderEng);
      expect(demoLeaderEng[id]).toEqual({ count: 2, reacted: true, seenCount: 1 });

      const demoOff = await demo.togglePrayerReaction(id, memberRef, { token: "demo-care" });
      const supaOff = await supabase.togglePrayerReaction(id, memberRef, { token: "demo-care" });
      expect(supaOff).toEqual(demoOff);
      expect(demoOff).toEqual({ ok: true, reacted: false, count: 1 });

      expect(await demo.togglePrayerReaction("missing", memberRef, { token: "demo-care" })).toEqual({ ok: false });
      expect(await supabase.togglePrayerReaction("missing", memberRef, { token: "demo-care" })).toEqual({ ok: false });
    } finally {
      adminState.rpcHandler = null;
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
