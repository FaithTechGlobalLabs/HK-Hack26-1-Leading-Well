import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser, Repo } from "../../data/types";
import en from "../../../../messages/en.json";
import zh from "../../../../messages/zh-Hant.json";
import { buildWeeklyDigest } from "../digest";
import { visibleTimeline } from "../privacy";
import { createCareNote, createFollowUp } from "../service";
import { defaultCareRecordTitle, outreachScriptKey } from "../text";
import type { CareAnalysis, CareLocale, Evidence, FollowUpEvidence, NewEvidence, Signal } from "../types";
import { followUp } from "./fixtures";

const tempFile = path.join(os.tmpdir(), `care-defaults-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

const SIGNALS: Signal["code"][] = [
  "crisis",
  "support_request",
  "prayer_concern",
  "contact_request",
  "prayer_watch",
  "low_trend",
  "leader_capacity",
  "attendance_drop",
  "overdue_follow_ups",
];

function resolveKey(tree: Record<string, unknown>, key: string): unknown {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (!acc || typeof acc !== "object") return undefined;
    return (acc as Record<string, unknown>)[part];
  }, tree);
}

describe("zero-typing care defaults", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  async function storedFollowUps(): Promise<FollowUpEvidence[]> {
    return (await demo.listGroupEvidence("group-demo")).filter(
      (e): e is FollowUpEvidence => e.kind === "follow_up" && !e.id.startsWith("ev-"),
    );
  }

  async function storedCareNotes(): Promise<Evidence[]> {
    return (await demo.listGroupEvidence("group-demo")).filter(
      (e) => e.kind === "care_note" && !e.id.startsWith("ev-"),
    );
  }

  it("defaults omitted follow-up title and dueAt without copying the subject into the title", async () => {
    const res = await createFollowUp("group-demo", leader, { subject: "Member X" }, "leader", demo);
    expect(res).toEqual({ ok: true });
    const rows = await storedFollowUps();
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row.title.length).toBeGreaterThanOrEqual(1);
    expect(row.title.length).toBeLessThanOrEqual(120);
    expect(row.title).not.toContain("Member X");
    expect(row.subject).toBe("Member X");
    expect(Math.abs(Date.parse(row.dueAt) - Date.parse(row.createdAt) - 48 * 3_600_000)).toBeLessThanOrEqual(2000);
    expect(row.status).toBe("open");
    expect(row.contactedAt).toBeNull();
    expect(row.completedAt).toBeNull();
    expect(row.statusHistory).toEqual([]);
    expect(row.shareWithPastor).toBe(false);
  });

  it("accepts a completely empty follow-up payload and stores null subject", async () => {
    const res = await createFollowUp("group-demo", leader, {}, "leader", demo);
    expect(res).toEqual({ ok: true });
    const rows = await storedFollowUps();
    expect(rows).toHaveLength(1);
    expect(rows[0].subject).toBeNull();
    expect(rows[0].title.length).toBeGreaterThanOrEqual(1);
  });

  it("treats empty strings as defaults, rejects whitespace titles and unparseable due dates, and honors opts overrides", async () => {
    const empty = await createFollowUp("group-demo", leader, { title: "", dueAt: "" }, "leader", demo);
    expect(empty).toEqual({ ok: true });
    expect((await storedFollowUps())).toHaveLength(1);

    const before = (await storedFollowUps()).length;
    expect(await createFollowUp("group-demo", leader, { title: "   " }, "leader", demo)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(await createFollowUp("group-demo", leader, { dueAt: "not-a-date" }, "leader", demo)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect((await storedFollowUps())).toHaveLength(before);

    const override = await createFollowUp("group-demo", leader, {}, "leader", demo, {
      defaultTitle: "Weekly check-in",
      defaultDueAt: "2027-01-01T00:00:00.000Z",
    });
    expect(override).toEqual({ ok: true });
    const rows = await storedFollowUps();
    const latest = rows.find((r) => r.title === "Weekly check-in");
    expect(latest?.dueAt).toBe("2027-01-01T00:00:00.000Z");

    expect(await createFollowUp("group-demo", leader, { dueAt: "2026-12-31" }, "leader", demo)).toEqual({ ok: true });
    const dated = await storedFollowUps();
    expect(dated.some((r) => r.dueAt === "2026-12-31T00:00:00.000Z")).toBe(true);
  });

  it("defaults care note title, stores empty body, scrubs phone digits, and rejects whitespace titles", async () => {
    const res = await createCareNote("group-demo", leader, { body: "Call back re 9123 4567" }, "leader", demo);
    expect(res).toEqual({ ok: true });
    const notes = await storedCareNotes();
    expect(notes).toHaveLength(1);
    const note = notes[0];
    expect(note.kind).toBe("care_note");
    if (note.kind !== "care_note") return;
    expect(note.title.length).toBeGreaterThanOrEqual(1);
    expect(note.title.length).toBeLessThanOrEqual(120);
    expect(note.body).not.toContain("9123 4567");
    expect(note.body.length).toBeGreaterThan(0);

    const emptyBody = await createCareNote("group-demo", leader, {}, "leader", demo);
    expect(emptyBody).toEqual({ ok: true });
    const afterEmpty = await storedCareNotes();
    const emptyNote = afterEmpty.find((n) => n.id !== note.id && n.kind === "care_note");
    expect(emptyNote?.kind === "care_note" ? emptyNote.body : undefined).toBe("");

    const count = afterEmpty.length;
    expect(await createCareNote("group-demo", leader, { title: "   ", body: "ok" }, "leader", demo)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(await storedCareNotes()).toHaveLength(count);

    const override = await createCareNote("group-demo", leader, { title: "", body: "" }, "leader", demo, {
      defaultTitle: "Weekly note",
    });
    expect(override).toEqual({ ok: true });
    const withOverride = await storedCareNotes();
    expect(withOverride.some((n) => n.kind === "care_note" && n.title === "Weekly note")).toBe(true);
  });

  it("idempotently skips duplicate guided follow-ups with the same deterministic dedupeKey", async () => {
    const opts = {
      defaultTitle: "Weekly follow-up",
      dedupeKey: "weekly-guided-follow-up:group-demo:signal:crisis:2026-12-28T00:00:00.000Z",
    };
    expect(await createFollowUp("group-demo", leader, {}, "leader", demo, opts)).toEqual({ ok: true });
    expect(await createFollowUp("group-demo", leader, {}, "leader", demo, opts)).toEqual({ ok: true });
    const rows = await storedFollowUps();
    expect(rows.filter((r) => r.dedupeKey === opts.dedupeKey)).toHaveLength(1);
  });

  it("treats only 23505 unique violations on deterministic keys as success and rethrows other errors", async () => {
    const withCare = (appendEvidence: (items: NewEvidence[]) => Promise<{ inserted: number; skipped: number }>): Repo =>
      Object.assign(Object.create(demo), { care: { ...demo.care!, appendEvidence } }) as Repo;

    const duplicate = Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505" });
    const duplicateRepo = withCare(async () => {
      throw duplicate;
    });
    expect(
      await createFollowUp("group-demo", leader, {}, "leader", duplicateRepo, {
        dedupeKey: "weekly-guided-follow-up:group-demo:signal:crisis:wk",
      }),
    ).toEqual({ ok: true });

    const deniedRepo = withCare(async () => {
      throw new Error("permission denied");
    });
    await expect(
      createFollowUp("group-demo", leader, {}, "leader", deniedRepo, {
        dedupeKey: "weekly-guided-follow-up:group-demo:signal:crisis:wk2",
      }),
    ).rejects.toThrow("permission denied");

    await expect(createFollowUp("group-demo", leader, {}, "leader", duplicateRepo)).rejects.toThrow();
  });

  it("derives locale-aware default record titles within the 120 character bound", () => {
    const now = "2026-12-30T09:30:00.000Z";
    for (const kind of ["care_note", "follow_up"] as const) {
      for (const locale of ["en", "zh-Hant"] as const satisfies readonly CareLocale[]) {
        const title = defaultCareRecordTitle(kind, locale, now);
        expect(title.length).toBeGreaterThanOrEqual(1);
        expect(title.length).toBeLessThanOrEqual(120);
        expect(title).not.toMatch(/[\u2013\u2014]/);
        expect(defaultCareRecordTitle(kind, locale, now)).toBe(title);
      }
    }
    expect(defaultCareRecordTitle("care_note", "en", now)).toContain("2026");
    expect(defaultCareRecordTitle("care_note", "en", now)).not.toBe(defaultCareRecordTitle("follow_up", "en", now));
  });

  it("maps every weekly item kind and signal code to a non-empty dash-free catalog script", () => {
    const keys = new Set([
      outreachScriptKey({ kind: "follow_up" }),
      outreachScriptKey({ kind: "support_request" }),
      ...SIGNALS.map((code) => outreachScriptKey({ kind: "signal", code })),
    ]);
    expect(keys.size).toBe(11);
    for (const key of keys) {
      for (const catalog of [en, zh]) {
        const value = resolveKey(catalog.leader as Record<string, unknown>, key);
        expect(typeof value, key).toBe("string");
        expect((value as string).trim().length, key).toBeGreaterThan(0);
        expect(value as string, key).not.toMatch(/[\u2013\u2014]/);
      }
    }
    const crisis = resolveKey(en.leader as Record<string, unknown>, outreachScriptKey({ kind: "signal", code: "crisis" }));
    expect(crisis).toContain("999");
    expect(crisis).toContain("2389 2222");
    expect(crisis).toContain("pastor");
    const followUpScript = resolveKey(en.leader as Record<string, unknown>, outreachScriptKey({ kind: "follow_up" }));
    expect(followUpScript).not.toContain("Ben");
  });

  it("populates outreachConfirmedAt on weekly follow-up items and still excludes done rows", () => {
    const now = "2026-12-18T12:00:00.000Z";
    const viewer = { role: "leader" as const, userId: leader.id, groupId: "group-demo" };
    const confirmedAt = "2026-12-17T06:00:00.000Z";
    const confirmed: FollowUpEvidence = {
      ...followUp("f-guided", 1),
      dueAt: "2026-12-17T00:00:00.000Z",
      subject: "Ben",
      outreachConfirmedAt: confirmedAt,
    };
    const unconfirmed: FollowUpEvidence = {
      ...followUp("f-open", 1),
      dueAt: "2026-12-17T00:00:00.000Z",
      subject: null,
    };
    const done: FollowUpEvidence = {
      ...followUp("f-done", 1),
      dueAt: "2026-12-17T00:00:00.000Z",
      status: "done",
      completedAt: "2026-12-17T01:00:00.000Z",
    };
    const analysis: CareAnalysis = {
      generatedAt: now,
      windowDays: 28,
      severity: "ok",
      signals: [],
      themes: [],
      suggestions: [],
      stats: {
        checkins: 0,
        lowCheckins: 0,
        avgComposite: null,
        openFollowUps: 0,
        overdueFollowUps: 0,
        openPrayers: 0,
        sharedPrayers: 0,
        latestAttendanceRate: null,
        hubRecords: 0,
        crisisFlags: 0,
        watchPrayers: 0,
        concernPrayers: 0,
        crisisPrayers: 0,
      },
      suppressed: false,
      summary: { en: "Summary.", zh: "摘要。" },
    };
    const digest = buildWeeklyDigest(
      "group-demo",
      visibleTimeline(viewer, [confirmed, unconfirmed, done]),
      analysis,
      now,
    );
    const items = digest.items.filter((i) => i.kind === "follow_up");
    expect(items).toHaveLength(2);
    expect(items.find((i) => i.kind === "follow_up" && i.id === "f-guided")).toMatchObject({
      outreachConfirmedAt: confirmedAt,
    });
    expect(items.find((i) => i.kind === "follow_up" && i.id === "f-open")).toMatchObject({
      outreachConfirmedAt: null,
    });
    expect(items.some((i) => i.kind === "follow_up" && i.id === "f-done")).toBe(false);
  });
});
