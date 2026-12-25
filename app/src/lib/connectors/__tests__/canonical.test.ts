import { describe, expect, it } from "vitest";
import {
  countSnapshot,
  groupKey,
  membershipKey,
  normalizeEmail,
  normalizePhone,
  personKey,
  signupKey,
} from "../canonical";
import { diffSnapshot } from "../merge";
import type { SourceGroup, SourceMembership, SourcePerson, SourceSignup, SourceSnapshot } from "../types";

const emptyCounts = { people: 0, groups: 0, memberships: 0, signups: 0 };

const rockPerson: SourcePerson = {
  source: "rock_rms",
  externalId: "rock-p-006",
  fullName: "David Chen",
  email: "david.chen@example.org",
  phone: "+85251234006",
  ministry: "Community Groups",
};

const rockGroup: SourceGroup = {
  source: "rock_rms",
  externalId: "rock-g-001",
  name: "Central Community Group",
  ministry: "Community Groups",
  leaderExternalId: "rock-p-001",
  leaderName: "Sarah Tan",
};

const rockMembership: SourceMembership = {
  source: "rock_rms",
  groupExternalId: "rock-g-001",
  personExternalId: "rock-p-006",
};

const rockSignup: SourceSignup = {
  source: "rock_rms",
  externalId: "rock-form-1",
  formName: "Sign-Up",
  submittedAt: "2026-12-14T09:15:00.000Z",
  personName: "Ada Lovelace",
  email: "ada@example.org",
  ministry: "Worship",
};

function snapshotOf(source: SourceSnapshot["source"], patch: Partial<SourceSnapshot> = {}): SourceSnapshot {
  return { source, people: [], groups: [], memberships: [], signups: [], ...patch };
}

describe("canonical normalisation", () => {
  it("trims and lowercases email and returns null when blank", () => {
    expect(normalizeEmail("  Ada.Lovelace@Example.ORG ")).toBe("ada.lovelace@example.org");
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail("   ")).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail(undefined)).toBeNull();
  });

  it("strips spaces, hyphens and parentheses from phone while keeping a leading plus", () => {
    expect(normalizePhone("+852 (5123) 45-67")).toBe("+85251234567");
    expect(normalizePhone("(852) 5123-4567")).toBe("85251234567");
    expect(normalizePhone("5123 4567")).toBe("51234567");
    expect(normalizePhone("   ")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });

  it("builds dedupe keys scoped to the source", () => {
    expect(personKey("google", "google-p-001")).toBe("google:google-p-001");
    expect(groupKey("rock_rms", "rock-g-001")).toBe("rock_rms:rock-g-001");
    expect(signupKey("typeform", "typeform-001")).toBe("typeform:typeform-001");
    expect(membershipKey("rock_rms", "rock-g-001", "rock-p-006")).toBe("rock_rms:rock-g-001:rock-p-006");
  });

  it("counts records in a snapshot", () => {
    expect(countSnapshot(snapshotOf("rock_rms", { people: [rockPerson], groups: [rockGroup], memberships: [rockMembership], signups: [rockSignup] }))).toEqual({
      people: 1,
      groups: 1,
      memberships: 1,
      signups: 1,
    });
  });
});

describe("snapshot diff and idempotent merge", () => {
  it("marks every record new when the store is empty", () => {
    const incoming = snapshotOf("rock_rms", { people: [rockPerson], groups: [rockGroup], memberships: [rockMembership], signups: [rockSignup] });
    const diff = diffSnapshot({ people: [], groups: [], memberships: [], signups: [] }, incoming);
    expect(diff.incoming).toEqual({ people: 1, groups: 1, memberships: 1, signups: 1 });
    expect(diff.newCounts).toEqual({ people: 1, groups: 1, memberships: 1, signups: 1 });
    expect(diff.duplicateCounts).toEqual(emptyCounts);
    expect(diff.additions).toEqual(incoming);
  });

  it("counts records already in the store as duplicates and adds only new ones", () => {
    const existing = { people: [rockPerson], groups: [rockGroup], memberships: [rockMembership], signups: [] };
    const incoming = snapshotOf("rock_rms", {
      people: [rockPerson, { ...rockPerson, externalId: "rock-p-007", fullName: "Rachel Lim" }],
      groups: [rockGroup],
      memberships: [rockMembership],
      signups: [rockSignup],
    });
    const diff = diffSnapshot(existing, incoming);
    expect(diff.newCounts).toEqual({ people: 1, groups: 0, memberships: 0, signups: 1 });
    expect(diff.duplicateCounts).toEqual({ people: 1, groups: 1, memberships: 1, signups: 0 });
    expect(diff.additions.people.map((p) => p.externalId)).toEqual(["rock-p-007"]);
    expect(diff.additions.groups).toEqual([]);
    expect(diff.additions.memberships).toEqual([]);
    expect(diff.additions.signups).toEqual([rockSignup]);
  });

  it("is idempotent: diffing the same snapshot again adds nothing", () => {
    const incoming = snapshotOf("rock_rms", { people: [rockPerson], groups: [rockGroup], memberships: [rockMembership], signups: [rockSignup] });
    const first = diffSnapshot({ people: [], groups: [], memberships: [], signups: [] }, incoming);
    const after = { people: first.additions.people, groups: first.additions.groups, memberships: first.additions.memberships, signups: first.additions.signups };
    const second = diffSnapshot(after, incoming);
    expect(second.newCounts).toEqual(emptyCounts);
    expect(second.duplicateCounts).toEqual({ people: 1, groups: 1, memberships: 1, signups: 1 });
    expect(second.additions).toEqual(snapshotOf("rock_rms"));
  });

  it("never auto-merges people across sources by name or email", () => {
    const existing = { people: [rockPerson], groups: [], memberships: [], signups: [] };
    const googlePerson: SourcePerson = {
      source: "google",
      externalId: "google-p-013",
      fullName: "David Chen",
      email: "david.chen@example.org",
      phone: "+85251234006",
      ministry: "Community Groups",
    };
    const diff = diffSnapshot(existing, snapshotOf("google", { people: [googlePerson] }));
    expect(diff.newCounts.people).toBe(1);
    expect(diff.duplicateCounts.people).toBe(0);
    expect(diff.additions.people).toEqual([googlePerson]);
  });

  it("treats repeated rows within one snapshot as duplicates and keeps the first", () => {
    const incoming = snapshotOf("rock_rms", {
      people: [rockPerson, { ...rockPerson, fullName: "Duplicate David" }],
    });
    const diff = diffSnapshot({ people: [], groups: [], memberships: [], signups: [] }, incoming);
    expect(diff.newCounts.people).toBe(1);
    expect(diff.duplicateCounts.people).toBe(1);
    expect(diff.additions.people).toEqual([rockPerson]);
  });
});
