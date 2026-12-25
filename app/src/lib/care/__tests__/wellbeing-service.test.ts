import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDemoDb, DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser, Repo } from "../../data/types";
import { AccessError } from "../../services";
import { getPastorCareOverview } from "../service";
import type { SupportRequestEvidence } from "../types";
import {
  CBI_PERSONAL_ITEMS,
  WELLBEING_CONSENT_VERSION,
  type CbiItemId,
  type WellbeingAnswer,
  type WellbeingAssessment,
} from "../wellbeing";
import {
  getFounderWellbeingReport,
  getLeaderWellbeing,
  getPastorWellbeingView,
  giveWellbeingConsent,
  requestLeaderSupport,
  submitWellbeingAssessment,
  WellbeingConsentRequiredError,
  WellbeingUnavailableError,
  WellbeingValidationError,
  withdrawWellbeingConsent,
} from "../wellbeing-service";
import { DAY, answers, checkin } from "./fixtures";

let tempDir: string;
let tempFile: string;
let demo: DemoRepo;

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

const leader2: AppUser = {
  id: "user-leader-2",
  email: "leader2@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "May Chan",
  locale: "en",
};

const pastor: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: "church-demo",
  display_name: "Pastor Demo",
  locale: "en",
};

function cbi(value: WellbeingAnswer): Record<CbiItemId, WellbeingAnswer> {
  return Object.fromEntries(CBI_PERSONAL_ITEMS.map((item) => [item.id, value])) as Record<
    CbiItemId,
    WellbeingAnswer
  >;
}

function storedAssessment(
  id: string,
  leaderId: string,
  opts: { score: number; submittedAt?: string; shareWithPastor?: boolean; groupId?: string } = { score: 50 },
): WellbeingAssessment {
  return {
    id,
    churchId: "church-demo",
    groupId: opts.groupId ?? "group-demo",
    leaderId,
    answers: cbi(50),
    score: opts.score,
    submittedAt: opts.submittedAt ?? new Date().toISOString(),
    shareWithPastor: opts.shareWithPastor ?? false,
    consentVersion: WELLBEING_CONSENT_VERSION,
  };
}

async function appendMemberCheckin(
  id: string,
  opts: Parameters<typeof checkin>[2],
): Promise<void> {
  const { id: _id, createdAt: _createdAt, ...item } = checkin(id, 1, opts);
  await demo.care!.appendEvidence([item]);
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "wellbeing-"));
  tempFile = path.join(tempDir, "demo-db.json");
  vi.stubEnv("DEMO_DATA_FILE", tempFile);
  resetDemoDb();
  demo = new DemoRepo();
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("demo wellbeing seed", () => {
  it("seeds two prior assessments for user-leader with the older private and the newer shared", () => {
    const db = buildDemoDb();
    expect(db.version).toBe(8);
    expect(db.wellbeingAssessments).toHaveLength(2);
    const [older, newer] = db.wellbeingAssessments;
    expect(older).toMatchObject({
      leaderId: "user-leader",
      groupId: "group-demo",
      churchId: "church-demo",
      shareWithPastor: false,
      consentVersion: WELLBEING_CONSENT_VERSION,
    });
    expect(newer).toMatchObject({
      leaderId: "user-leader",
      groupId: "group-demo",
      churchId: "church-demo",
      shareWithPastor: true,
      consentVersion: WELLBEING_CONSENT_VERSION,
    });
    expect(Date.parse(newer.submittedAt) - Date.parse(older.submittedAt)).toBeGreaterThanOrEqual(29 * DAY);
    expect(db.wellbeingConsents).toEqual([
      expect.objectContaining({
        leaderId: "user-leader",
        churchId: "church-demo",
        consentVersion: WELLBEING_CONSENT_VERSION,
        withdrawnAt: null,
      }),
    ]);
    // Existing seeded identities are unchanged.
    expect(db.users.map((u) => u.id)).toEqual(["user-pastor", "user-leader", "user-leader-2"]);
    expect(db.groups.map((g) => g.id)).toEqual(["group-demo", "group-demo-2"]);
    expect(db.churches.map((c) => c.id)).toEqual(["church-demo"]);
  });

  it("exposes the demo repo as its own wellbeing store", () => {
    expect(demo.wellbeing).toBe(demo);
  });

  it("rejects wellbeing services when the repo has no wellbeing store", async () => {
    const unavailable = { kind: "demo" } as unknown as Repo;
    await expect(getLeaderWellbeing(leader, unavailable)).rejects.toBeInstanceOf(WellbeingUnavailableError);
    await expect(giveWellbeingConsent(leader, unavailable)).rejects.toBeInstanceOf(WellbeingUnavailableError);
    await expect(getFounderWellbeingReport(unavailable)).rejects.toBeInstanceOf(WellbeingUnavailableError);
  });
});

describe("getLeaderWellbeing", () => {
  it("returns the seeded consent, due state, own assessments and a hidden two-wave trend", async () => {
    const data = await getLeaderWellbeing(leader, demo);
    expect(data.consent).toEqual({
      active: true,
      version: WELLBEING_CONSENT_VERSION,
      acceptedAt: expect.any(String),
      withdrawnAt: null,
    });
    expect(data.due).toBe(true);
    expect(data.assessments).toHaveLength(2);
    expect(data.assessments.map((a) => a.score)).toEqual([75, 50]);
    expect(data.latest?.score).toBe(50);
    expect(data.trend.visible).toBe(false);
    expect(data.trend.points.map((p) => p.score)).toEqual([75, 50]);
    expect(data.items).toBe(CBI_PERSONAL_ITEMS);
    expect(data.citation).toContain("Borritz M et al. 2006");
    expect(data.consentVersion).toBe(WELLBEING_CONSENT_VERSION);
    expect(data.cadenceDays).toBe(30);
  });

  it("shows a three-wave trend after one new submission and applies the monthly cadence", async () => {
    const submittedAt = new Date().toISOString();
    await submitWellbeingAssessment(leader, { answers: cbi(25) }, demo, submittedAt);

    const afterDay = new Date(Date.parse(submittedAt) + DAY).toISOString();
    const notDue = await getLeaderWellbeing(leader, demo, afterDay);
    expect(notDue.assessments).toHaveLength(3);
    expect(notDue.trend.visible).toBe(true);
    expect(notDue.trend.points.map((p) => p.score)).toEqual([75, 50, 25]);
    expect(notDue.due).toBe(false);

    const afterMonth = new Date(Date.parse(submittedAt) + 30 * DAY).toISOString();
    expect((await getLeaderWellbeing(leader, demo, afterMonth)).due).toBe(true);
  });

  it("is leader-only", async () => {
    await expect(getLeaderWellbeing(pastor, demo)).rejects.toBeInstanceOf(AccessError);
  });
});

describe("wellbeing consent", () => {
  it("blocks submission until consent is given, blocks again after withdrawal, and allows re-consent", async () => {
    const before = await getLeaderWellbeing(leader2, demo);
    expect(before.consent.active).toBe(false);
    expect(before.assessments).toEqual([]);
    expect(before.due).toBe(true);

    await expect(submitWellbeingAssessment(leader2, { answers: cbi(50) }, demo)).rejects.toBeInstanceOf(
      WellbeingConsentRequiredError,
    );
    expect(await demo.wellbeing!.listLeaderWellbeingAssessments(leader2.id)).toEqual([]);

    const acceptedAt = "2026-12-01T09:00:00.000Z";
    const consent = await giveWellbeingConsent(leader2, demo, acceptedAt);
    expect(consent).toMatchObject({
      leaderId: leader2.id,
      churchId: "church-demo",
      consentVersion: WELLBEING_CONSENT_VERSION,
      acceptedAt,
      withdrawnAt: null,
    });
    expect((await getLeaderWellbeing(leader2, demo)).consent.active).toBe(true);

    const first = await submitWellbeingAssessment(leader2, { answers: cbi(50) }, demo, acceptedAt);
    expect(first.leaderId).toBe(leader2.id);

    const withdrawnAt = "2026-12-10T09:00:00.000Z";
    const withdrawn = await withdrawWellbeingConsent(leader2, demo, withdrawnAt);
    expect(withdrawn).toMatchObject({ withdrawnAt });
    const afterWithdraw = await getLeaderWellbeing(leader2, demo);
    expect(afterWithdraw.consent.active).toBe(false);
    expect(afterWithdraw.consent.withdrawnAt).toBe(withdrawnAt);

    await expect(submitWellbeingAssessment(leader2, { answers: cbi(25) }, demo)).rejects.toBeInstanceOf(
      WellbeingConsentRequiredError,
    );
    expect(await demo.wellbeing!.listLeaderWellbeingAssessments(leader2.id)).toHaveLength(1);

    // Repeating withdrawal keeps the original timestamp.
    const repeated = await withdrawWellbeingConsent(leader2, demo, "2026-12-12T09:00:00.000Z");
    expect(repeated?.withdrawnAt).toBe(withdrawnAt);

    const reconsented = await giveWellbeingConsent(leader2, demo, "2026-12-15T09:00:00.000Z");
    expect(reconsented.withdrawnAt).toBeNull();
    expect((await getLeaderWellbeing(leader2, demo)).consent.active).toBe(true);
    expect(await submitWellbeingAssessment(leader2, { answers: cbi(75) }, demo, "2026-12-15T10:00:00.000Z")).toMatchObject({
      shareWithPastor: false,
      score: 75,
    });
  });

  it("returns null when withdrawing without a consent and is leader-only", async () => {
    const stranger: AppUser = { ...leader2, id: "user-no-consent" };
    expect(await withdrawWellbeingConsent(stranger, demo)).toBeNull();
    await expect(giveWellbeingConsent(pastor, demo)).rejects.toBeInstanceOf(AccessError);
    await expect(withdrawWellbeingConsent(pastor, demo)).rejects.toBeInstanceOf(AccessError);
  });
});

describe("submitWellbeingAssessment", () => {
  it("scores and saves a submission that is private by default", async () => {
    const submittedAt = "2026-12-24T08:00:00.000Z";
    const saved = await submitWellbeingAssessment(
      leader,
      {
        answers: {
          tired: 100,
          physically_exhausted: 75,
          emotionally_exhausted: 50,
          cant_take_it: 25,
          worn_out: 100,
          weak_illness: 0,
        },
      },
      demo,
      submittedAt,
    );
    expect(saved).toMatchObject({
      churchId: "church-demo",
      groupId: "group-demo",
      leaderId: "user-leader",
      shareWithPastor: false,
      consentVersion: WELLBEING_CONSENT_VERSION,
      submittedAt,
    });
    expect(saved.score).toBeCloseTo(350 / 6, 10);
    expect(saved.answers.worn_out).toBe(100);

    const rows = await demo.wellbeing!.listLeaderWellbeingAssessments(leader.id);
    expect(rows).toHaveLength(3);
    expect(rows.find((a) => a.id === saved.id)).toEqual(saved);
  });

  it("honours an explicit shareWithPastor choice", async () => {
    const saved = await submitWellbeingAssessment(
      leader,
      { answers: cbi(75), shareWithPastor: true },
      demo,
      "2026-12-24T08:00:00.000Z",
    );
    expect(saved.shareWithPastor).toBe(true);
  });

  it("rejects missing or invalid answers without saving", async () => {
    const before = await demo.wellbeing!.listLeaderWellbeingAssessments(leader.id);
    const missing = { ...cbi(50) } as Record<string, unknown>;
    delete missing.weak_illness;
    await expect(
      submitWellbeingAssessment(leader, { answers: missing }, demo),
    ).rejects.toBeInstanceOf(WellbeingValidationError);
    await expect(
      submitWellbeingAssessment(leader, { answers: { ...cbi(50), tired: 30 } }, demo),
    ).rejects.toBeInstanceOf(WellbeingValidationError);
    await expect(
      submitWellbeingAssessment(leader, { answers: { ...cbi(50), tired: "always" } }, demo),
    ).rejects.toBeInstanceOf(WellbeingValidationError);
    await expect(
      submitWellbeingAssessment(leader, { answers: null as unknown as Record<string, unknown> }, demo),
    ).rejects.toBeInstanceOf(WellbeingValidationError);
    expect(await demo.wellbeing!.listLeaderWellbeingAssessments(leader.id)).toHaveLength(before.length);
  });

  it("requires active consent and a leader role", async () => {
    await expect(submitWellbeingAssessment(leader2, { answers: cbi(50) }, demo)).rejects.toBeInstanceOf(
      WellbeingConsentRequiredError,
    );
    await expect(submitWellbeingAssessment(pastor, { answers: cbi(50) }, demo)).rejects.toBeInstanceOf(
      AccessError,
    );
  });
});

describe("requestLeaderSupport", () => {
  it("creates an open support request with a null message that surfaces in the attention queue", async () => {
    const result = await requestLeaderSupport("group-demo", leader, demo);
    expect(result).toEqual({ ok: true });

    const evidence = await demo.listGroupEvidence("group-demo");
    const requests = evidence.filter(
      (e): e is SupportRequestEvidence => e.kind === "support_request" && e.leaderId === leader.id,
    );
    const created = requests.find((r) => r.message === null);
    expect(created).toBeDefined();
    expect(created).toMatchObject({
      kind: "support_request",
      groupId: "group-demo",
      leaderId: "user-leader",
      leaderName: "Leader Demo",
      message: null,
      status: "open",
      resolvedAt: null,
    });

    const overview = await getPastorCareOverview(pastor, demo);
    const item = overview.attentionQueue.find(
      (entry) => entry.kind === "leader_support" && entry.supportRequest.id === created!.id,
    );
    expect(item).toMatchObject({
      kind: "leader_support",
      groupId: "group-demo",
      groupName: "Tuesday Night Care Group",
      reasonCode: "leader_support_requested",
      supportRequest: {
        id: created!.id,
        leaderName: "Leader Demo",
        occurredAt: created!.occurredAt,
      },
    });
    if (item?.kind === "leader_support") {
      expect(Object.keys(item.supportRequest).sort()).toEqual(["id", "leaderName", "occurredAt"]);
    }
    const groupItem = overview.attentionQueue.find((entry) => entry.kind === "group" && entry.groupId === "group-demo");
    expect(groupItem?.kind === "group" && groupItem.stats.openSupportRequests).toBe(2);
  });

  it("only allows the group's own leader to request support", async () => {
    await expect(requestLeaderSupport("group-demo", leader2, demo)).rejects.toBeInstanceOf(AccessError);
    await expect(requestLeaderSupport("group-demo", pastor, demo)).rejects.toBeInstanceOf(AccessError);
  });
});

describe("getPastorWellbeingView", () => {
  it("returns only shared results for the group, never private ones or item answers", async () => {
    const view = await getPastorWellbeingView(pastor, demo, "group-demo");
    expect(view.group.id).toBe("group-demo");
    expect(view.church?.name).toBe("Grace Community Church (demo)");

    expect(view.sharedAssessments).toHaveLength(1);
    expect(view.sharedAssessments[0]).toMatchObject({ score: 50, sharedBy: "leader" });
    expect(Object.keys(view.sharedAssessments[0])).toEqual(["score", "submittedAt", "sharedBy"]);
    expect(view.sharedAssessments[0].submittedAt).not.toBe(
      (await demo.wellbeing!.listLeaderWellbeingAssessments(leader.id))[0].submittedAt,
    );
    const serialized = JSON.stringify(view.sharedAssessments);
    expect(serialized).not.toContain("user-leader");
    expect(serialized).not.toContain("Leader Demo");
    expect(serialized).not.toContain("answers");
    for (const item of CBI_PERSONAL_ITEMS) expect(serialized).not.toContain(item.text);

    expect(view.churchAggregate).toEqual({ suppressed: true, respondents: 1 });
    expect(view.growth).toEqual({
      suppressed: true,
      checkins: 2,
      dimensions: null,
      themes: [],
    });
  });

  it("aggregates all church assessments anonymously at the floor while showing only shared results individually", async () => {
    for (let i = 0; i < 5; i++) {
      await demo.wellbeing!.saveWellbeingAssessment(
        storedAssessment(`private-${i}`, `private-leader-${i}`, { score: 100 - i * 10, shareWithPastor: false }),
      );
    }
    let view = await getPastorWellbeingView(pastor, demo, "group-demo");
    expect(view.sharedAssessments).toHaveLength(1);
    // Seeded user-leader latest 50 plus five private leaders 100..60: 450 / 6 = 75.
    expect(view.churchAggregate).toEqual({ suppressed: false, respondents: 6, averageScore: 75 });

    for (let i = 0; i < 4; i++) {
      await demo.wellbeing!.saveWellbeingAssessment(
        storedAssessment(`shared-${i}`, `shared-leader-${i}`, {
          score: [100, 100, 100, 50][i],
          shareWithPastor: true,
          groupId: "group-demo-2",
          submittedAt: new Date(Date.now() + (i + 1) * 1000).toISOString(),
        }),
      );
    }
    view = await getPastorWellbeingView(pastor, demo, "group-demo");
    expect(view.sharedAssessments).toHaveLength(1);
    // 10 distinct leaders, total 800.
    expect(view.churchAggregate).toEqual({ suppressed: false, respondents: 10, averageScore: 80 });

    const otherGroup = await getPastorWellbeingView(pastor, demo, "group-demo-2");
    expect(otherGroup.sharedAssessments).toHaveLength(4);
    expect(otherGroup.sharedAssessments.map((a) => a.score)).toEqual([100, 100, 100, 50]);
  });

  it("builds growth from projected member check-ins only", async () => {
    await appendMemberCheckin("g-new-1", {
      author: { role: "member", displayName: "Ada", shareWithLeader: true, shareWithPastor: true },
      answers: answers(5, 4, 3, 4),
      themes: { hope: 2 },
    });
    await appendMemberCheckin("g-new-2", {
      author: { role: "member", displayName: "Bo", shareWithLeader: true, shareWithPastor: true },
      answers: answers(2, 2, 3, 2),
      themes: { anxiety: 1 },
    });
    await appendMemberCheckin("g-new-3", {
      author: { role: "member", displayName: null, shareWithLeader: false, shareWithPastor: true },
      answers: answers(5, 3, 5, 3),
      themes: { hope: 1, rest: 1 },
    });
    // Not shared with the pastor: hidden from projection.
    await appendMemberCheckin("g-private", {
      author: { role: "member", displayName: "Cy", shareWithLeader: true, shareWithPastor: false },
      answers: answers(1, 1, 1, 1),
      themes: { doubt: 5 },
    });
    // Crisis check-in stays a redacted flag, not growth data.
    await appendMemberCheckin("g-crisis", {
      crisis: true,
      wantsContact: true,
      answers: answers(1, 1, 1, 1),
      themes: { grief: 5 },
    });
    // Leader check-ins are not member growth data even when shared.
    await appendMemberCheckin("g-leader", {
      author: { role: "leader", userId: "user-leader", displayName: "Leader Demo", shareWithPastor: true },
      answers: answers(5, 5, 5, 5),
      themes: { rest: 5 },
    });

    const view = await getPastorWellbeingView(pastor, demo, "group-demo");
    expect(view.growth).toEqual({
      suppressed: false,
      checkins: 5,
      dimensions: { walk: 3.8, prayer: 3.2, fellowship: 3.8, peace: 3.2 },
      themes: [
        { tag: "hope", count: 3 },
        { tag: "anxiety", count: 2 },
        { tag: "rest", count: 1 },
        { tag: "work_purpose", count: 1 },
      ],
    });
  });

  it("is pastor-only and scoped to the pastor's church", async () => {
    await expect(getPastorWellbeingView(leader, demo, "group-demo")).rejects.toBeInstanceOf(AccessError);
    await expect(getPastorWellbeingView(pastor, demo, "missing-group")).rejects.toBeInstanceOf(AccessError);
    const otherPastor: AppUser = { ...pastor, id: "user-other-pastor", church_id: "church-other" };
    await expect(getPastorWellbeingView(otherPastor, demo, "group-demo")).rejects.toBeInstanceOf(AccessError);
  });
});

describe("getFounderWellbeingReport", () => {
  it("shows named churches with counts and floored aggregates only, plus a de-identified partner CSV", async () => {
    const report = await getFounderWellbeingReport(demo);
    expect(report.churches).toHaveLength(1);
    expect(report.churches[0]).toMatchObject({
      churchId: "church-demo",
      churchName: "Grace Community Church (demo)",
      consentingLeaders: 1,
      assessments: 2,
      leaderAggregate: { suppressed: true, respondents: 1 },
    });
    expect(report.churches[0].growth).toEqual({
      suppressed: false,
      checkins: 12,
      dimensions: { walk: 3.8, prayer: 3.8, fellowship: 3.9, peace: 3.7 },
      themes: [
        { tag: "loneliness", count: 3 },
        { tag: "hope", count: 2 },
        { tag: "prayer", count: 2 },
        { tag: "anxiety", count: 1 },
        { tag: "work_purpose", count: 1 },
      ],
    });

    const churchJson = JSON.stringify(report.churches);
    for (const secret of [
      "user-leader",
      "user-leader-2",
      "Leader Demo",
      "May Chan",
      "leader@example.org",
      "leader2@example.org",
      "wellbeing-demo-1",
      "wellbeing-demo-2",
    ]) {
      expect(churchJson).not.toContain(secret);
    }

    expect(report.partnerCsv.trimEnd().split("\n")).toEqual([
      "metric,value,respondents,suppressed",
      "leaders_consented,1,1,false",
      "wellbeing_assessments,2,1,false",
      "leader_wellbeing_average,,1,true",
      "growth_checkins,12,12,false",
      "growth_walk,3.8,12,false",
      "growth_prayer,3.8,12,false",
      "growth_fellowship,3.9,12,false",
      "growth_peace,3.7,12,false",
    ]);
    for (const secret of [
      "Grace Community Church",
      "church-demo",
      "Leader Demo",
      "May Chan",
      "example.org",
      "@",
      "user-leader",
    ]) {
      expect(report.partnerCsv).not.toContain(secret);
    }
  });

  it("counts active consents only and includes private assessments in the founder aggregate", async () => {
    await giveWellbeingConsent(leader2, demo);
    await withdrawWellbeingConsent(leader2, demo);
    expect((await getFounderWellbeingReport(demo)).churches[0].consentingLeaders).toBe(1);

    await giveWellbeingConsent(leader2, demo);
    expect((await getFounderWellbeingReport(demo)).churches[0].consentingLeaders).toBe(2);

    // Four private assessments bring the church to five distinct leaders; both the
    // founder and the pastor see the same de-identified floor-5 aggregate, while the
    // pastor's individual shared list stays shared-only.
    const scored: [string, number][] = [
      ["user-leader-2", 100],
      ["leader-x3", 75],
      ["leader-x4", 50],
      ["leader-x5", 25],
    ];
    for (let i = 0; i < scored.length; i++) {
      await demo.wellbeing!.saveWellbeingAssessment(
        storedAssessment(`founder-${i}`, scored[i][0], {
          score: scored[i][1],
          shareWithPastor: false,
          submittedAt: new Date(Date.now() + (i + 1) * 1000).toISOString(),
        }),
      );
    }

    const report = await getFounderWellbeingReport(demo);
    expect(report.churches[0].assessments).toBe(6);
    expect(report.churches[0].leaderAggregate).toEqual({ suppressed: false, respondents: 5, averageScore: 60 });
    expect(report.partnerCsv).toContain("leader_wellbeing_average,60,5,false\n");
    expect(JSON.stringify(report.churches)).not.toContain("leader-x3");

    const pastorView = await getPastorWellbeingView(pastor, demo, "group-demo");
    expect(pastorView.churchAggregate).toEqual({ suppressed: false, respondents: 5, averageScore: 60 });
    expect(pastorView.sharedAssessments).toHaveLength(1);
  });
});
