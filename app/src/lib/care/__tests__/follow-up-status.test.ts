import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { DemoRepo, resetDemoDb } from "../../data/demo";
import type { AppUser } from "../../data/types";
import { setFollowUpStatus } from "../service";
import type { FollowUpEvidence } from "../types";

const tempFile = path.join(os.tmpdir(), `care-lifecycle-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;

const leader: AppUser = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader",
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en",
};

async function followUpById(demo: DemoRepo, id: string): Promise<FollowUpEvidence> {
  const evidence = await demo.listChurchEvidence("church-demo");
  const item = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === id);
  if (!item) throw new Error(`follow-up ${id} not found`);
  return { ...item, statusHistory: (item.statusHistory ?? []).map((entry) => ({ ...entry })) };
}

describe("setFollowUpStatus", () => {
  let demo: DemoRepo;

  beforeEach(() => {
    resetDemoDb();
    demo = new DemoRepo();
  });

  it("moves a seeded follow-up open -> contacted -> done -> open with a persisted trail", async () => {
    expect(await setFollowUpStatus("ev-followup-1", "contacted", leader, demo)).toEqual({ groupId: "group-demo" });
    const contacted = await followUpById(demo, "ev-followup-1");
    expect(contacted.status).toBe("contacted");
    expect(contacted.completedAt).toBeNull();
    expect(Number.isNaN(Date.parse(contacted.contactedAt ?? ""))).toBe(false);
    expect(contacted.statusHistory).toHaveLength(1);
    expect(contacted.statusHistory[0]).toMatchObject({
      status: "contacted",
      byId: "user-leader",
      byName: "Leader Demo",
      byRole: "leader",
    });
    expect(Number.isNaN(Date.parse(contacted.statusHistory[0].at))).toBe(false);

    expect(await setFollowUpStatus("ev-followup-1", "done", leader, demo)).toEqual({ groupId: "group-demo" });
    const done = await followUpById(demo, "ev-followup-1");
    expect(done.status).toBe("done");
    expect(done.contactedAt).toBe(contacted.contactedAt);
    expect(done.completedAt).not.toBeNull();
    expect(Number.isNaN(Date.parse(done.completedAt ?? ""))).toBe(false);
    expect(done.statusHistory.map((entry) => entry.status)).toEqual(["contacted", "done"]);

    expect(await setFollowUpStatus("ev-followup-1", "open", leader, demo)).toEqual({ groupId: "group-demo" });
    const reopened = await followUpById(demo, "ev-followup-1");
    expect(reopened.status).toBe("open");
    expect(reopened.contactedAt).toBeNull();
    expect(reopened.completedAt).toBeNull();
    expect(reopened.statusHistory.map((entry) => entry.status)).toEqual(["contacted", "done", "open"]);
    expect(reopened.statusHistory.slice(0, 2)).toEqual(done.statusHistory);
  });
});
