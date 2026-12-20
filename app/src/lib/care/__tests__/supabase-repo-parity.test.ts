/* eslint-disable @typescript-eslint/no-explicit-any */
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import { SupabaseCareRepo } from "../../data/supabase";
import { projectForViewer, type CareViewer } from "../privacy";
import type { FollowUpStatusUpdate } from "../repo";
import type { AppUser } from "../../data/types";
import type { Evidence, FollowUpEvidence, FollowUpStatus, FollowUpStatusChange, NewEvidence } from "../types";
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
  patches: [] as Record<string, unknown>[],
}));

vi.mock("../../supabase/admin", () => ({
  createSupabaseServiceClient: () => ({
    from: (table: string) => {
      if (table !== "care_evidence") throw new Error(`unexpected table: ${table}`);
      return {
        select: () => ({
          eq: (column: string, id: string) => ({
            maybeSingle: async () => ({
              data: column === "id" && adminState.id === id ? { payload: { ...adminState.row.payload } } : null,
              error: null,
            }),
          }),
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async (column: string, id: string) => {
            adminState.patches.push(patch);
            if (column === "id" && adminState.id === id && patch.payload && typeof patch.payload === "object") {
              adminState.row.payload = { ...(patch.payload as Record<string, unknown>) };
            }
            return { data: null, error: null };
          },
        }),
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
    prayer("pastor-prayer", 1, { body: "Shared with pastor", shareWithPastor: true, author: { role: "member", displayName: "Ben" } }),
    prayer("leaders-prayer", 1, { body: "Leaders only", visibility: "leaders" }),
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
      if (e.kind === "prayer") return (e.author.role === "leader" && e.shareWithPastor) || (e.author.role === "member" && (e.shareWithPastor || e.crisis));
      if (e.kind === "care_note" || e.kind === "follow_up") return e.shareWithPastor;
      return true;
    })
    .map((e) => sqlRow(e, { role: "pastor", userId: pastor.id, groupId: "group-demo" }, e.kind === "checkin" && e.author.role === "member" && !e.author.shareWithPastor && e.crisis, e.kind === "prayer" && e.author.role === "member" && !e.shareWithPastor && e.crisis));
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
});
