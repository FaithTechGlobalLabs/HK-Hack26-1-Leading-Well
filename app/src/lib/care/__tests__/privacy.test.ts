import { describe, expect, it } from "vitest";
import { analyzeCare } from "../engine";
import { projectForViewer, visibleAnalysisEvidence, visiblePrayerBoard, visibleTimeline, type CareViewer } from "../privacy";
import { NOW, attendance, careNote, checkin, event, followUp, leaderCheckin, prayer, supportRequest } from "./fixtures";

const leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" };
const otherLeader: CareViewer = { role: "leader", userId: "user-other", groupId: "group-other" };
const pastor: CareViewer = { role: "pastor", userId: "user-pastor", groupId: "group-demo" };
const member: CareViewer = { role: "member", groupId: "group-demo" };

describe("privacy projection", () => {
  it("hides anonymous non-shared check-ins from leader and pastor", () => {
    const e = checkin("anon", 1, { note: "private" });
    expect(projectForViewer(leader, e)).toBeNull();
    expect(projectForViewer(pastor, e)).toBeNull();
    expect(projectForViewer(member, e)).toBeNull();
  });

  it("shows shared member check-ins to the group leader but not pastor unless also shared", () => {
    const e = checkin("shared", 1, {
      note: "Shared note",
      author: { role: "member", displayName: "Ka Yan", shareWithLeader: true, shareWithPastor: false },
    });
    const leaderView = projectForViewer(leader, e);
    expect(leaderView).toMatchObject({ displayName: "Ka Yan", body: "Shared note", redacted: false });
    expect(projectForViewer(pastor, e)).toBeNull();
    expect(projectForViewer(otherLeader, e)).toBeNull();
  });

  it("redacts anonymous crisis check-ins but shows safety flags", () => {
    const e = checkin("crisis", 1, { crisis: true, wantsContact: true, note: "do not show this" });
    for (const viewer of [leader, pastor]) {
      const p = projectForViewer(viewer, e);
      expect(p).not.toBeNull();
      expect(p?.redacted).toBe(true);
      expect(p?.body).toBeNull();
      expect(p?.displayName).toBeNull();
      if (p?.evidence.kind === "checkin") {
        expect(p.evidence.note).toBeNull();
        expect(p.evidence.themes).toEqual({});
        expect(p.evidence.wantsContact).toBe(false);
        expect(p.evidence.author).toEqual({ role: "member", displayName: null, shareWithLeader: false, shareWithPastor: false });
      }
    }
    expect(projectForViewer(member, e)).toBeNull();
  });

  it("keeps anonymous check-ins in aggregates even when hidden from timelines", () => {
    const evidence = [checkin("anon", 1), checkin("anon2", 2), checkin("anon3", 3)];
    expect(visibleTimeline(leader, evidence)).toEqual([]);
    expect(analyzeCare(evidence, { now: NOW, scope: "leader" }).stats.checkins).toBe(3);
  });

  it("shows a leader check-in only to its author, and to pastor only when shared", () => {
    const notShared = leaderCheckin("l1", 2, "user-leader", { shareWithPastor: false });
    expect(projectForViewer(leader, notShared)?.redacted).toBe(false);
    expect(projectForViewer(otherLeader, notShared)).toBeNull();
    expect(projectForViewer(pastor, notShared)).toBeNull();

    const shared = leaderCheckin("l2", 2, "user-leader", { shareWithPastor: true });
    expect(projectForViewer(pastor, shared)?.redacted).toBe(false);
  });

  it("applies prayer visibility and pastor sharing rules", () => {
    const groupAnonymous = prayer("p1", 1, { visibility: "group", shareWithPastor: false });
    expect(projectForViewer(leader, groupAnonymous)?.redacted).toBe(false);
    expect(projectForViewer(member, groupAnonymous)?.body).toBe(groupAnonymous.body);
    expect(projectForViewer(pastor, groupAnonymous)).toBeNull();

    const shared = prayer("p2", 1, { visibility: "group", shareWithPastor: true, author: { role: "member", displayName: "Ben" } });
    expect(projectForViewer(pastor, shared)).toMatchObject({ displayName: "Ben", redacted: false });

    const leadersOnly = prayer("p3", 1, { visibility: "leaders", shareWithPastor: false });
    expect(projectForViewer(member, leadersOnly)).toBeNull();
    expect(projectForViewer(leader, leadersOnly)?.redacted).toBe(false);

    const crisis = prayer("p4", 1, { visibility: "group", crisis: true, body: "urgent" });
    expect(projectForViewer(member, crisis)).toBeNull();
    expect(projectForViewer(leader, crisis)?.redacted).toBe(false);
    const crisisPastor = projectForViewer(pastor, crisis);
    expect(crisisPastor?.redacted).toBe(true);
    expect(crisisPastor?.body).toBeNull();
    if (crisisPastor?.evidence.kind === "prayer") {
      expect(crisisPastor.evidence.body).toBe("");
      expect(crisisPastor.evidence.themes).toEqual({});
    }
  });

  it("applies sharing rules to care notes and follow-ups", () => {
    const privateNote = careNote("n1", 1, { shareWithPastor: false, subject: "Ben" });
    expect(projectForViewer(leader, privateNote)?.displayName).toBe("Ben");
    expect(projectForViewer(pastor, privateNote)).toBeNull();

    const sharedNote = careNote("n2", 1, { shareWithPastor: true, subject: "Ben" });
    expect(projectForViewer(pastor, sharedNote)?.redacted).toBe(false);

    const privateFollowUp = followUp("f1", 5, { shareWithPastor: false });
    expect(projectForViewer(leader, privateFollowUp)?.redacted).toBe(false);
    expect(projectForViewer(pastor, privateFollowUp)).toBeNull();

    const sharedFollowUp = followUp("f2", 5, { shareWithPastor: true });
    expect(projectForViewer(pastor, sharedFollowUp)?.redacted).toBe(false);
  });

  it("shows support requests to leaders and pastors", () => {
    const s = supportRequest("s1", 1);
    expect(projectForViewer(leader, s)?.redacted).toBe(false);
    expect(projectForViewer(pastor, s)?.body).toBe("I need support.");
    expect(projectForViewer(member, s)).toBeNull();
  });

  it("scopes events and attendance to the group for leaders and all for pastors", () => {
    const groupEvent = event("e1", 1, "group-demo");
    const churchEvent = event("e2", 1, null);
    expect(projectForViewer(leader, groupEvent)?.redacted).toBe(false);
    expect(projectForViewer(leader, churchEvent)).toBeNull();
    expect(projectForViewer(pastor, churchEvent)?.redacted).toBe(false);

    const otherGroup = attendance("a1", 1, { groupId: "group-other" });
    expect(projectForViewer(leader, otherGroup)).toBeNull();
    expect(projectForViewer(pastor, otherGroup)).toBeNull();
  });

  it("sorts timelines newest first and drops hidden rows", () => {
    const evidence = [
      checkin("anon", 1),
      careNote("n1", 5, { shareWithPastor: true }),
      prayer("p1", 2, { shareWithPastor: true }),
    ];
    const timeline = visibleTimeline(pastor, evidence);
    expect(timeline.map((p) => p.evidence.id)).toEqual(["p1", "n1"]);
  });

  it("strips prayer severity and aggregate markers from member projections", () => {
    const view = projectForViewer(member, prayer("p-sev", 1, { severity: "concern", body: "Please pray" }));
    expect(view).not.toBeNull();
    expect("severity" in (view?.evidence ?? {})).toBe(false);
    expect("aggregateOnly" in (view?.evidence ?? {})).toBe(false);
    expect(JSON.stringify(view)).not.toContain("concern");

    expect(projectForViewer(member, prayer("p-watch", 1, { severity: "watch" }))).not.toBeNull();
    expect(projectForViewer(member, prayer("p-crisis-tier", 1, { severity: "crisis" }))).toBeNull();
  });

  it("keeps unshared non-crisis prayers out of pastor display projections but aggregates them for analysis", () => {
    const concern = prayer("secret-concern", 1, {
      severity: "concern",
      body: "Secret body",
      themes: { grief: 2 },
      author: { role: "member", displayName: "Secret Name" },
      status: "answered",
      shareWithPastor: false,
    });
    const watch = prayer("secret-watch", 2, { severity: "watch", body: "Watch body", shareWithPastor: false });
    const none = prayer("secret-none", 3, { body: "None body", shareWithPastor: false });
    const shared = prayer("shared", 2, { severity: "concern", shareWithPastor: true, body: "Shared body" });
    const all = [concern, watch, none, shared];

    expect(projectForViewer(pastor, concern)).toBeNull();
    expect(visibleTimeline(pastor, all).map((p) => p.evidence.id)).toEqual(["shared"]);
    expect(visiblePrayerBoard(pastor, all).map((p) => p.evidence.id)).toEqual(["shared"]);

    const analysis = visibleAnalysisEvidence(pastor, all);
    const placeholders = analysis.filter((p) => p.evidence.kind === "prayer" && p.evidence.aggregateOnly);
    expect(placeholders).toHaveLength(2);
    for (const p of placeholders) {
      expect(p.displayName).toBeNull();
      expect(p.body).toBeNull();
      const e = p.evidence;
      if (e.kind !== "prayer") throw new Error("expected prayer placeholder");
      expect(e.id.startsWith("aggregate:")).toBe(true);
      expect(e.id).not.toContain("secret");
      expect(e.body).toBe("");
      expect(e.themes).toEqual({});
      expect(e.author).toEqual({ role: "member", displayName: null });
      expect(e.shareWithPastor).toBe(false);
      expect(e.crisis).toBe(false);
      expect(e.visibility).toBe("leaders");
      expect(["watch", "concern"]).toContain(e.severity);
    }
    const concernPlaceholder = placeholders.find(
      (p) => p.evidence.kind === "prayer" && p.evidence.severity === "concern",
    );
    expect(concernPlaceholder?.evidence).toMatchObject({
      status: "answered",
      occurredAt: concern.occurredAt,
      answeredAt: concern.answeredAt,
    });

    const serialized = JSON.stringify(placeholders);
    for (const secret of ["Secret body", "Secret Name", "Watch body", "grief", "secret-concern", "secret-watch"]) {
      expect(serialized).not.toContain(secret);
    }
    const isAggregate = (p: { evidence: { kind: string; aggregateOnly?: boolean } }) =>
      p.evidence.kind === "prayer" && p.evidence.aggregateOnly === true;
    expect(visibleAnalysisEvidence(member, all).some(isAggregate)).toBe(false);
    expect(visibleAnalysisEvidence(leader, all).some(isAggregate)).toBe(false);
  });

  it("never displays aggregate-only placeholders in timelines or boards", () => {
    const raw = prayer("p1", 1, { severity: "concern", shareWithPastor: true });
    const placeholder = {
      ...raw,
      id: "aggregate:abc",
      aggregateOnly: true,
      shareWithPastor: true,
      body: "",
      themes: {},
      author: { role: "member" as const, displayName: null },
    };
    expect(visibleTimeline(pastor, [placeholder])).toEqual([]);
    expect(visiblePrayerBoard(pastor, [placeholder])).toEqual([]);
    expect(visibleAnalysisEvidence(pastor, [placeholder])).toEqual([]);
  });
});
