import { describe, expect, it } from "vitest";
import { weekRange } from "../../pilot/scorecard";
import { buildGroupJourney, JOURNEY_WEEKS } from "../journey";
import { projectForViewer, visibleTimeline, type CareViewer, type ProjectedEvidence } from "../privacy";
import type { CheckinEvidence, Evidence, PrayerEvidence } from "../types";
import { NOW, answers, checkin, prayer } from "./fixtures";

const DAY_MS = 86_400_000;
const leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" };
const pastor: CareViewer = { role: "pastor", userId: "user-pastor", groupId: "group-demo" };
const CURRENT_WEEK_START = "2026-12-13T16:00:00.000Z";
const CURRENT_WEEK_END = "2026-12-20T16:00:00.000Z";
const WEEK_KEYS = ["avgComposite", "checkins", "prayersAnswered", "prayersPosted", "weekEnd", "weekStart"];

function row(e: Evidence): ProjectedEvidence {
  const projected = projectForViewer(leader, e);
  if (!projected) throw new Error(`fixture ${e.id} is not leader-visible`);
  return projected;
}

function checkinAt(id: string, occurredAt: string, opts: Parameters<typeof checkin>[2] = {}): ProjectedEvidence {
  const e: CheckinEvidence = {
    ...checkin(id, 0, {
      author: { role: "member", displayName: null, shareWithLeader: true, shareWithPastor: false },
      ...opts,
    }),
    occurredAt,
    createdAt: occurredAt,
  };
  return row(e);
}

function prayerAt(id: string, occurredAt: string, opts: Parameters<typeof prayer>[2] = {}): ProjectedEvidence {
  const e: PrayerEvidence = { ...prayer(id, 0, opts), occurredAt, createdAt: occurredAt };
  return row(e);
}

describe("group spiritual journey", () => {
  it("builds 12 Hong Kong Monday-to-Monday weekly buckets oldest to newest", () => {
    const journey = buildGroupJourney({ groupId: "group-demo", projected: [], now: NOW });
    expect(journey.weeks).toHaveLength(JOURNEY_WEEKS);
    expect(journey.weeks[0].weekStart).toBe("2026-09-27T16:00:00.000Z");
    expect(journey.weeks[11]).toMatchObject({
      weekStart: CURRENT_WEEK_START,
      weekEnd: CURRENT_WEEK_END,
    });
    for (const week of journey.weeks) {
      expect(weekRange(week.weekStart).weekStart).toBe(week.weekStart);
      expect(Date.parse(week.weekEnd) - Date.parse(week.weekStart)).toBe(7 * DAY_MS);
    }
  });

  it("places activity across the Hong Kong Sunday/Monday boundary in the right week", () => {
    const sundayLate = "2026-12-13T15:59:59.000Z";
    const mondayStart = "2026-12-13T16:00:00.000Z";
    const journey = buildGroupJourney({
      groupId: "group-demo",
      projected: [
        checkinAt("c-sun", sundayLate),
        checkinAt("c-mon", mondayStart),
        checkinAt("c-mon-2", "2026-12-14T02:00:00.000Z"),
        checkinAt("c-mon-3", "2026-12-15T02:00:00.000Z"),
      ],
      now: NOW,
    });
    expect(journey.weeks[11].checkins).toBe(3);
    expect(journey.weeks[11].avgComposite).toBeCloseTo(4);
    expect(journey.weeks[10].checkins).toBe(1);
    expect(journey.weeks[10].avgComposite).toBeNull();
  });

  it("counts posted and answered prayers in their own weeks and respects pulse suppression", () => {
    const postedAt = "2026-11-17T02:00:00.000Z";
    const answeredAt = "2026-12-02T02:00:00.000Z";
    const answeredPrayer: PrayerEvidence = {
      ...prayer("p-answered", 0, { status: "answered", author: { role: "member", displayName: "Ka Yan" }, body: "Thanks" }),
      occurredAt: postedAt,
      createdAt: postedAt,
      answeredAt,
    };
    const journey = buildGroupJourney({
      groupId: "group-demo",
      projected: [
        row(answeredPrayer),
        checkinAt("c1", "2026-12-08T02:00:00.000Z", { answers: answers(5, 5, 5, 5) }),
      ],
      now: NOW,
    });
    const postedWeek = journey.weeks.find((w) => w.weekStart === "2026-11-15T16:00:00.000Z");
    const answerWeek = journey.weeks.find((w) => w.weekStart === "2026-11-29T16:00:00.000Z");
    const pulseWeek = journey.weeks.find((w) => w.weekStart === "2026-12-06T16:00:00.000Z");
    expect(postedWeek).toMatchObject({ prayersPosted: 1, prayersAnswered: 0 });
    expect(answerWeek).toMatchObject({ prayersPosted: 0, prayersAnswered: 1 });
    expect(pulseWeek).toMatchObject({ checkins: 1 });
    expect(pulseWeek?.avgComposite).toBeNull();
    expect(journey.milestones).toEqual([{ id: "p-answered", body: "Thanks", answeredAt }]);
  });

  it("omits member identity from milestones and week shapes", () => {
    const answeredPrayer: PrayerEvidence = {
      ...prayer("named-answered", 0, {
        status: "answered",
        author: { role: "member", displayName: "Ka Yan" },
        body: "Milestone body",
      }),
      occurredAt: "2026-12-14T02:00:00.000Z",
      createdAt: "2026-12-14T02:00:00.000Z",
      answeredAt: "2026-12-16T02:00:00.000Z",
    };
    const journey = buildGroupJourney({ groupId: "group-demo", projected: [row(answeredPrayer)], now: NOW });
    expect(journey.milestones).toHaveLength(1);
    expect(Object.keys(journey.milestones[0]).sort()).toEqual(["answeredAt", "body", "id"]);
    for (const week of journey.weeks) expect(Object.keys(week).sort()).toEqual(WEEK_KEYS);
    expect(JSON.stringify(journey)).not.toContain("Ka Yan");
  });

  it("excludes unshared non-crisis prayers from pastor journeys without aggregate placeholders", () => {
    const raw: Evidence[] = [
      {
        ...prayer("secret-concern", 0, {
          severity: "concern",
          body: "Secret concern body",
          themes: { grief: 2 },
          author: { role: "member", displayName: "Secret Name" },
          shareWithPastor: false,
          status: "answered",
        }),
        occurredAt: "2026-12-15T02:00:00.000Z",
        createdAt: "2026-12-15T02:00:00.000Z",
        answeredAt: "2026-12-16T02:00:00.000Z",
      },
      {
        ...prayer("secret-watch", 0, {
          severity: "watch",
          body: "Secret watch body",
          shareWithPastor: false,
        }),
        occurredAt: "2026-12-15T03:00:00.000Z",
        createdAt: "2026-12-15T03:00:00.000Z",
      },
    ];
    const projected = visibleTimeline(pastor, raw);
    expect(projected).toEqual([]);
    const journey = buildGroupJourney({ groupId: "group-demo", projected, now: NOW });
    expect(journey.weeks[11]).toMatchObject({
      prayersPosted: 0,
      prayersAnswered: 0,
      checkins: 0,
      avgComposite: null,
    });
    expect(journey.hasActivity).toBe(false);
    expect(journey.milestones).toEqual([]);
    const serialized = JSON.stringify(journey);
    for (const secret of ["Secret concern body", "Secret watch body", "Secret Name", "grief", "secret-concern"]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("excludes redacted crisis prayers from milestones while keeping shared anonymous bodies", () => {
    const crisisPrayer: Evidence = {
      ...prayer("crisis-answered", 0, {
        crisis: true,
        body: "Crisis body",
        shareWithPastor: false,
        status: "answered",
        author: { role: "member", displayName: "Hidden" },
      }),
      occurredAt: "2026-12-14T02:00:00.000Z",
      createdAt: "2026-12-14T02:00:00.000Z",
      answeredAt: "2026-12-15T02:00:00.000Z",
    };
    const sharedAnonymous: Evidence = {
      ...prayer("anon-answered", 0, {
        body: "Thankful",
        shareWithPastor: true,
        status: "answered",
        author: { role: "member", displayName: null },
      }),
      occurredAt: "2026-12-12T02:00:00.000Z",
      createdAt: "2026-12-12T02:00:00.000Z",
      answeredAt: "2026-12-16T02:00:00.000Z",
    };
    const visible = visibleTimeline(pastor, [crisisPrayer, sharedAnonymous]);
    const journey = buildGroupJourney({ groupId: "group-demo", projected: visible, now: NOW });
    expect(journey.milestones).toEqual([
      { id: "anon-answered", body: "Thankful", answeredAt: "2026-12-16T02:00:00.000Z" },
    ]);
    expect(JSON.stringify(journey.milestones)).not.toContain("Crisis body");
  });

  it("is deterministic and exposes no score, ranking, reaction or severity-tier fields", () => {
    const projected = [
      checkinAt("c1", "2026-12-15T02:00:00.000Z"),
      prayerAt("p1", "2026-12-15T03:00:00.000Z", { severity: "watch" }),
    ];
    const first = buildGroupJourney({ groupId: "group-demo", projected, now: NOW });
    const second = buildGroupJourney({ groupId: "group-demo", projected, now: NOW });
    expect(first).toEqual(second);
    expect(Object.keys(first).sort()).toEqual(["hasActivity", "milestones", "weeks"]);
    expect(Object.keys(first.weeks[0]).sort()).toEqual(WEEK_KEYS);
    expect(JSON.stringify(first)).not.toMatch(/"(score|rank|ranking|prayerReactions|watchPrayers|concernPrayers|crisisPrayers)"\s*:/);
  });

  it("returns an empty journey for a group with no evidence in the window", () => {
    const otherGroup = { ...prayer("other", 0, { groupId: "group-other" }), occurredAt: "2026-12-15T00:00:00.000Z" };
    const other = projectForViewer({ role: "leader", userId: "user-leader", groupId: "group-other" }, otherGroup);
    const journey = buildGroupJourney({
      groupId: "group-demo",
      projected: [checkinAt("old", "2026-01-01T00:00:00.000Z"), other].filter(
        (p): p is ProjectedEvidence => p !== null,
      ),
      now: NOW,
    });
    expect(journey.hasActivity).toBe(false);
    expect(journey.milestones).toEqual([]);
    expect(journey.weeks.every((w) => w.checkins === 0 && w.prayersPosted === 0 && w.prayersAnswered === 0)).toBe(true);
  });
});
