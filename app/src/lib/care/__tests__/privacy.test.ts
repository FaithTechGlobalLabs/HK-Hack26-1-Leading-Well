import { describe, expect, it } from "vitest";
import { analyzeCare } from "../engine";
import { projectForViewer, visibleTimeline, type CareViewer } from "../privacy";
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
});
