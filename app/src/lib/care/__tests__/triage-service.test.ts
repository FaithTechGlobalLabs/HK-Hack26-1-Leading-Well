import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CareRepo } from "../repo";
import { getPastorCareOverview } from "../service";
import type { AppUser, Church, Group, Repo } from "../../data/types";
import type { Evidence } from "../types";
import {
  DAY,
  NOW,
  answers,
  checkin,
  daysAgo,
  event,
  followUp,
  supportRequest,
} from "./fixtures";

const church: Church = {
  id: "church-demo",
  name: "Grace Community Church (test)",
  locale: "en",
  invite_code: "TEST-INVITE",
};

const groups: Group[] = [
  {
    id: "group-a",
    church_id: church.id,
    leader_id: "leader-a",
    name: "Alpha Group",
    locale: "en",
    has_rightnow_access: true,
    created_at: NOW,
  },
  {
    id: "group-b",
    church_id: church.id,
    leader_id: "leader-b",
    name: "Beta Group",
    locale: "en",
    has_rightnow_access: true,
    created_at: NOW,
  },
];

const pastor: AppUser = {
  id: "user-pastor",
  email: "pastor@example.org",
  role: "pastor",
  church_id: church.id,
  display_name: "Pastor Demo",
  locale: "en",
};

function dueInDays(days: number): string {
  return new Date(Date.parse(NOW) + days * DAY).toISOString();
}

describe("getPastorCareOverview", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(NOW));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads church evidence once, never per group, and builds the attention queue from analyses and projected items", async () => {
    const evidence: Evidence[] = [
      checkin("crisis-a", 1, {
        groupId: "group-a",
        crisis: true,
        note: "SECRET CHECKIN NOTE",
        themes: { grief: 2 },
      }),
      {
        ...followUp("f-a-1", 1, { groupId: "group-a", dueDaysAgo: 3, shareWithPastor: true }),
        title: "Check in with Ben",
      },
      {
        ...followUp("f-a-private", 1, { groupId: "group-a", dueDaysAgo: 9, shareWithPastor: false }),
        title: "PRIVATE FOLLOW-UP",
      },
      { ...followUp("f-a-done", 1, { groupId: "group-a", status: "done", dueDaysAgo: 1, shareWithPastor: true }), title: "Done follow-up" },
      { ...supportRequest("s-a-1", 1, "open"), groupId: "group-a", leaderName: "Leader A", message: "SECRET SUPPORT MESSAGE" },
      checkin("healthy-b", 2, {
        groupId: "group-b",
        author: { role: "member", displayName: "Bea", shareWithLeader: true, shareWithPastor: true },
        answers: answers(4, 4, 4, 4),
      }),
      { ...followUp("f-b-1", 1, { groupId: "group-b", shareWithPastor: true }), title: "Welcome call", dueAt: dueInDays(2) },
      { ...supportRequest("s-b-resolved", 2, "resolved"), groupId: "group-b", leaderName: "Leader B" },
      event("ev-church-wide", 2, null),
    ];

    const listGroupEvidence = vi.fn(async (_groupId: string): Promise<Evidence[]> => {
      throw new Error("listGroupEvidence must not be called");
    });
    const listChurchEvidence = vi.fn(async (_churchId: string): Promise<Evidence[]> => evidence);
    const care = {
      listGroupEvidence,
      listChurchEvidence,
      listConnectorRuns: vi.fn(async () => []),
    } as unknown as CareRepo;
    const repo = {
      kind: "demo",
      care,
      getChurch: vi.fn(async () => church),
      listGroups: vi.fn(async () => groups),
    } as unknown as Repo;

    const data = await getPastorCareOverview(pastor, repo);

    expect(listGroupEvidence).not.toHaveBeenCalled();
    expect(listChurchEvidence).toHaveBeenCalledTimes(1);
    expect(listChurchEvidence).toHaveBeenCalledWith(church.id);
    expect(data.church).toBe(church);
    expect(data.hub).toEqual({ linkedRecords: evidence.length, connectorRuns: 0 });
    expect(data.groups.map((g) => g.group.id)).toEqual(["group-a", "group-b"]);
    expect(data.groups.map((g) => g.analysis.severity)).toEqual(["crisis", "ok"]);

    const groupA = data.groups.find((g) => g.group.id === "group-a")!;
    expect(groupA.leaderName).toBe("Leader A");
    expect(groupA.supportRequests).toHaveLength(1);
    expect(groupA.supportRequests[0].body).toBe("SECRET SUPPORT MESSAGE");
    const groupB = data.groups.find((g) => g.group.id === "group-b")!;
    expect(groupB.supportRequests).toHaveLength(0);

    expect(data.attentionQueue.map((item) => item.id)).toEqual([
      "group:group-a",
      "leader_support:s-a-1",
      "follow_up:f-a-1",
      "group:group-b",
      "follow_up:f-b-1",
    ]);
    expect(data.attentionQueue.map((item) => item.kind)).toEqual([
      "group",
      "leader_support",
      "follow_up",
      "group",
      "follow_up",
    ]);

    const severityByGroup = new Map(data.groups.map((g) => [g.group.id, g.analysis.severity]));
    for (const item of data.attentionQueue) {
      expect(item.severity).toBe(severityByGroup.get(item.groupId));
    }
    expect({ code: data.attentionQueue[0].reasonCode, params: data.attentionQueue[0].reasonParams }).toEqual({
      code: "crisis_flags",
      params: { count: 1 },
    });
    expect({ code: data.attentionQueue[3].reasonCode, params: data.attentionQueue[3].reasonParams }).toEqual({
      code: "steady",
      params: {},
    });

    const followUpA = data.attentionQueue.find((item) => item.kind === "follow_up" && item.followUp.id === "f-a-1");
    expect(followUpA?.reasonCode).toBe("follow_up_overdue");
    expect(followUpA?.reasonParams).toEqual({ days: 3 });
    expect(followUpA?.severity).toBe("crisis");

    const followUpB = data.attentionQueue.find((item) => item.kind === "follow_up" && item.followUp.id === "f-b-1");
    expect(followUpB?.reasonCode).toBe("follow_up_due_soon");
    expect(followUpB?.reasonParams).toEqual({ days: 2 });
    expect(followUpB?.severity).toBe("ok");

    const supportItem = data.attentionQueue.find((item) => item.kind === "leader_support");
    expect(supportItem).toMatchObject({
      kind: "leader_support",
      groupId: "group-a",
      groupName: "Alpha Group",
      severity: "crisis",
      supportRequest: { id: "s-a-1", leaderName: "Leader A", occurredAt: daysAgo(1) },
    });

    const json = JSON.stringify(data.attentionQueue);
    for (const secret of [
      "SECRET CHECKIN NOTE",
      "PRIVATE FOLLOW-UP",
      "SECRET SUPPORT MESSAGE",
      "grief",
      "f-a-private",
      "f-a-done",
      "s-b-resolved",
      "ev-church-wide",
    ]) {
      expect(json).not.toContain(secret);
    }
  });
});
