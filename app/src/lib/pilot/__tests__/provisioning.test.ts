import { describe, expect, it } from "vitest";
import {
  buildPlan,
  careTokenFor,
  parsePilotConfig,
  parseProvisionArgs,
  type PilotChurchSpec,
} from "../provisioning";

const specs: PilotChurchSpec[] = [
  {
    pilotKey: "kln-pilot-2026",
    name: "Kowloon Church",
    locale: "zh-Hant",
    pastorEmail: "pastor1@example.org",
    groups: [{ name: "Tuesday Men", leaderEmails: ["leader1@example.org"] }],
  },
  {
    pilotKey: "hk-pilot-2026",
    name: "Hong Kong Church",
    locale: "en",
    pastorEmail: "pastor2@example.org",
    groups: [{ name: "Friday Women", leaderEmails: ["leader2@example.org"] }],
  },
  {
    pilotKey: "nt-pilot-2026",
    name: "New Territories Church",
    locale: "en",
    pastorEmail: "pastor3@example.org",
    groups: [{ name: "Sunday Young Adults", leaderEmails: ["leader3@example.org"] }],
  },
];

describe("pilot provisioning plan", () => {
  it("parses a 3-church config and builds a dry-run plan", () => {
    const parsed = parsePilotConfig({ churches: specs });
    expect(parsed.errors).toEqual([]);
    expect(parsed.specs).toHaveLength(3);
    const plan = buildPlan(parsed.specs, {}, "https://pilot.example.org");
    expect(plan.errors).toEqual([]);
    expect(plan.totals).toMatchObject({ churches: 3, pastors: 3, groups: 3, leaders: 3, careLinks: 3 });
    expect(plan.churches[0].groups[0].careUrl).toBe(`https://pilot.example.org/care/${plan.churches[0].groups[0].careToken}`);
    expect(plan.churches[0].groups[0].careToken).toMatch(/^care-[A-Za-z0-9_-]{20,}$/);
    const first = careTokenFor();
    const second = careTokenFor();
    expect(first).not.toBe(second);
    expect(first.length).toBeLessThanOrEqual(64);
  });

  it("rejects duplicate leader emails across churches and names the email", () => {
    const bad = specs.map((s, i) => (i === 1 ? { ...s, groups: [{ name: "Group", leaderEmails: ["leader1@example.org"] }] } : s));
    const errors = buildPlan(bad).errors;
    expect(errors.some((e) => e.includes("leader1@example.org") && e.includes("across churches"))).toBe(true);
  });

  it("stays idempotent by pilot key when existing ids are supplied", () => {
    const first = buildPlan(specs, {}, "https://pilot.example.org");
    const token = first.churches[0].groups[0].careToken;
    const second = buildPlan(
      specs,
      {
        "kln-pilot-2026": {
          churchId: "church-1",
          inviteCode: "INV-1",
          pastorUserId: "user-p1",
          groupIds: { "Tuesday Men": "group-1" },
          careTokens: { "Tuesday Men": token },
          userIds: { "leader1@example.org": "user-l1" },
        },
      },
      "https://pilot.example.org",
    );
    expect(second.churches[0].reusesExisting).toBe(true);
    expect(second.churches[0].churchId).toBe("church-1");
    expect(second.churches[0].inviteCode).toBe("INV-1");
    expect(second.churches[0].groups[0].groupId).toBe("group-1");
    expect(second.churches[0].groups[0].careToken).toBe(token);
    expect(second.churches[1].reusesExisting).toBe(false);
  });

  it("parses CLI flags including repeated --group and --dry-run", () => {
    const args = parseProvisionArgs([
      "--dry-run",
      "--pilot-key", "kln-pilot-2026",
      "--name", "Kowloon Church",
      "--locale", "zh-Hant",
      "--pastor-email", "pastor@example.org",
      "--group", "Tuesday Men:leader1@example.org,leader2@example.org",
    ]);
    expect(args.dryRun).toBe(true);
    expect(args.errors).toEqual([]);
    expect(args.specs[0].groups[0].leaderEmails).toEqual(["leader1@example.org", "leader2@example.org"]);
  });
});
