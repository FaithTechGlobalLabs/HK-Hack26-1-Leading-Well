import { describe, expect, it } from "vitest";
import { CONNECTOR_ADAPTERS, getConnectorAdapter } from "../adapters";
import { loadSampleFiles } from "../samples";
import type { SourceSnapshot } from "../types";

function counts(snapshot: SourceSnapshot) {
  return {
    people: snapshot.people.length,
    groups: snapshot.groups.length,
    memberships: snapshot.memberships.length,
    signups: snapshot.signups.length,
  };
}

describe("connector adapters", () => {
  it("registers three adapters with labels, hints and sample files", () => {
    expect(CONNECTOR_ADAPTERS.map((a) => a.id)).toEqual(["google", "typeform", "rock_rms"]);
    for (const adapter of CONNECTOR_ADAPTERS) {
      expect(adapter.labelKey).toBe(`connectors.${adapter.id}.label`);
      expect(adapter.hintKey).toBe(`connectors.${adapter.id}.hint`);
      expect(adapter.files.length).toBeGreaterThan(0);
      expect(getConnectorAdapter(adapter.id)).toBe(adapter);
    }
  });

  it("parses every sample file without warnings or missing records", () => {
    for (const adapter of CONNECTOR_ADAPTERS) {
      const files = loadSampleFiles(adapter.id);
      const { snapshot, warnings } = adapter.parseWithWarnings(files);
      expect(warnings, adapter.id).toEqual([]);
      expect(snapshot.source, adapter.id).toBe(adapter.id);
      expect(adapter.parse(files), adapter.id).toEqual(snapshot);
    }
  });

  it("parses the Google sample: Forms sign-ups plus Sheets roster", () => {
    const adapter = getConnectorAdapter("google");
    const { snapshot, warnings } = adapter.parseWithWarnings(loadSampleFiles("google"));
    expect(warnings).toEqual([]);
    expect(counts(snapshot)).toEqual({ people: 13, groups: 2, memberships: 13, signups: 4 });

    expect(snapshot.groups.find((g) => g.externalId === "google-g-001")).toEqual({
      source: "google",
      externalId: "google-g-001",
      name: "Friday Youth Night",
      ministry: "Youth",
      leaderExternalId: "google-p-001",
      leaderName: "Priya Nair",
    });

    const david = snapshot.people.find((p) => p.externalId === "google-p-013");
    expect(david).toMatchObject({
      source: "google",
      fullName: "David Chen",
      email: "david.chen@example.org",
      phone: "+85251234006",
    });
    expect(snapshot.people.find((p) => p.externalId === "google-p-006")?.phone).toBe("51234018");
    expect(snapshot.people.find((p) => p.externalId === "google-p-008")?.email).toBe("maya.singh@example.org");

    const signup = snapshot.signups[0];
    expect(signup).toMatchObject({
      source: "google",
      externalId: "google-form-001",
      formName: "Newcomers Lunch Sign-Up",
      submittedAt: "2026-12-14T09:15:00.000Z",
      personName: "Olivia Bennett",
      ministry: "Community Groups",
    });
    expect(snapshot.signups.find((s) => s.externalId === "google-form-002")?.email).toBe("marcus.lee@example.org");
  });

  it("parses Typeform sign-ups only", () => {
    const { snapshot, warnings } = getConnectorAdapter("typeform").parseWithWarnings(loadSampleFiles("typeform"));
    expect(warnings).toEqual([]);
    expect(counts(snapshot)).toEqual({ people: 0, groups: 0, memberships: 0, signups: 3 });
    expect(snapshot.signups[1]).toEqual({
      source: "typeform",
      externalId: "typeform-002",
      formName: "Welcome Team Interest",
      submittedAt: "2026-12-20T14:45:00.000Z",
      personName: "Benjamin Wong",
      email: "benjamin.wong@example.org",
      ministry: "Worship",
    });
  });

  it("parses the Rock sample: people, groups and memberships", () => {
    const adapter = getConnectorAdapter("rock_rms");
    const { snapshot, warnings } = adapter.parseWithWarnings(loadSampleFiles("rock_rms"));
    expect(warnings).toEqual([]);
    expect(counts(snapshot)).toEqual({ people: 20, groups: 4, memberships: 20, signups: 0 });
    expect(snapshot.groups).toHaveLength(4);
    expect(snapshot.groups.flatMap((g) => g.ministry ?? "")).toEqual(
      expect.arrayContaining(["Community Groups", "Worship", "Children & Families"]),
    );
    expect(snapshot.memberships).toContainEqual({
      source: "rock_rms",
      groupExternalId: "rock-g-003",
      personExternalId: "rock-p-008",
    });
  });

  it("normalises email and phone and leaves blank contact fields null", () => {
    const files = {
      "rock-people.csv": [
        "person_id,full_name,email,phone,ministry",
        "p-1,Ada Lovelace,  Ada.Lovelace@Example.ORG ,+852 (5123) 4567,Worship",
        "p-2,Ben Chan,,, Youth ",
        "p-3,Cara Diaz,   ,   ,",
      ].join("\n"),
    };
    const { snapshot, warnings } = getConnectorAdapter("rock_rms").parseWithWarnings(files);
    expect(warnings).toEqual([]);
    expect(snapshot.people).toEqual([
      { source: "rock_rms", externalId: "p-1", fullName: "Ada Lovelace", email: "ada.lovelace@example.org", phone: "+85251234567", ministry: "Worship" },
      { source: "rock_rms", externalId: "p-2", fullName: "Ben Chan", email: null, phone: null, ministry: "Youth" },
      { source: "rock_rms", externalId: "p-3", fullName: "Cara Diaz", email: null, phone: null, ministry: null },
    ]);
  });

  it("warns on malformed and duplicate people rows without dropping valid rows", () => {
    const files = {
      "rock-people.csv": [
        "person_id,full_name,email,phone,ministry",
        "p-1,Ada Lovelace,ada@example.org,+852 5123 4567,Worship",
        "p-2,,missing.name@example.org,,Worship",
        "p-3,Third Person,third@example.org,,",
        "p-1,Duplicate Person,dup@example.org,,Worship",
        ",Nameless,,,",
      ].join("\n"),
    };
    const { snapshot, warnings } = getConnectorAdapter("rock_rms").parseWithWarnings(files);
    expect(snapshot.people.map((p) => p.externalId)).toEqual(["p-1", "p-3"]);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toContain("rock-people.csv row 3");
    expect(warnings[0]).toContain("full_name");
    expect(warnings[1]).toContain("rock-people.csv row 5");
    expect(warnings[1]).toContain("duplicate");
    expect(warnings[2]).toContain("rock-people.csv row 6");
    expect(warnings[2]).toContain("person_id");
  });

  it("warns on malformed sign-up rows and rejects invalid timestamps", () => {
    const files = {
      "typeform-signups.csv": [
        "response_id,submitted_at,form_name,full_name,email,ministry",
        "tf-1,2026-12-18T08:20:00.000Z,Form,Ada Lovelace,Ada@Example.org,Youth",
        "tf-2,not-a-date,Form,Ben,ben@example.org,Youth",
        "tf-3,2026-12-19T08:20:00.000Z,Form,,,",
        ",2026-12-19T08:20:00.000Z,Form,No Id,no-id@example.org,Youth",
        "tf-1,2026-12-20T08:20:00.000Z,Form,Duplicate,dup@example.org,Youth",
      ].join("\n"),
    };
    const { snapshot, warnings } = getConnectorAdapter("typeform").parseWithWarnings(files);
    expect(snapshot.signups).toHaveLength(1);
    expect(snapshot.signups[0]).toMatchObject({ externalId: "tf-1", email: "ada@example.org", submittedAt: "2026-12-18T08:20:00.000Z" });
    expect(warnings).toHaveLength(4);
    expect(warnings[0]).toContain("row 3");
    expect(warnings[0]).toContain("submitted_at");
    expect(warnings[1]).toContain("row 4");
    expect(warnings[1]).toContain("full_name");
    expect(warnings[2]).toContain("row 5");
    expect(warnings[2]).toContain("response_id");
    expect(warnings[3]).toContain("row 6");
  });

  it("warns when a required column is missing and returns no rows for that file", () => {
    const files = {
      "rock-people.csv": "person_id,email\np-1,p1@example.org",
      "rock-groups.csv": "group_id,name,ministry,leader_id,leader_name\n",
    };
    const { snapshot, warnings } = getConnectorAdapter("rock_rms").parseWithWarnings(files);
    expect(snapshot.people).toEqual([]);
    expect(snapshot.groups).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("rock-people.csv");
    expect(warnings[0]).toContain("full_name");
  });

  it("warns and skips membership rows that reference unknown groups or people", () => {
    const files = {
      "rock-people.csv": "person_id,full_name,email,phone,ministry\np-1,Ada Lovelace,ada@example.org,,Worship",
      "rock-groups.csv": "group_id,name,ministry,leader_id,leader_name\ng-1,Worship Team,Worship,p-1,Ada Lovelace",
      "rock-memberships.csv": [
        "group_id,person_id",
        "g-1,p-1",
        "g-404,p-1",
        "g-1,p-404",
        ",p-1",
      ].join("\n"),
    };
    const { snapshot, warnings } = getConnectorAdapter("rock_rms").parseWithWarnings(files);
    expect(snapshot.memberships).toEqual([{ source: "rock_rms", groupExternalId: "g-1", personExternalId: "p-1" }]);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toContain("row 3");
    expect(warnings[0]).toContain("group_id");
    expect(warnings[1]).toContain("row 4");
    expect(warnings[1]).toContain("person_id");
    expect(warnings[2]).toContain("row 5");
  });

  it("never resolves a membership against a person from another source", () => {
    const files = {
      "google-sheets-people.csv": "person_id,full_name,email,phone,ministry\ngp-1,Ada Lovelace,ada@example.org,,Worship",
      "google-sheets-groups.csv": "group_id,name,ministry,leader_id,leader_name\ngg-1,Worship Team,Worship,gp-1,Ada Lovelace",
      "google-sheets-memberships.csv": ["group_id,person_id", "gg-1,rock-p-001", "gg-1,gp-1"].join("\n"),
    };
    const { snapshot, warnings } = getConnectorAdapter("google").parseWithWarnings(files);
    expect(snapshot.memberships).toEqual([{ source: "google", groupExternalId: "gg-1", personExternalId: "gp-1" }]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("rock-p-001");
  });

  it("falls back to a default form name when a sign-up file omits form_name", () => {
    const googleFiles = {
      "google-forms-signups.csv": ["response_id,submitted_at,full_name,email", "gf-1,2026-12-14T09:15:00.000Z,Olivia Bennett,olivia@example.org"].join("\n"),
    };
    const google = getConnectorAdapter("google").parseWithWarnings(googleFiles);
    expect(google.snapshot.signups[0].formName).toBe("Google Form");

    const typeformFiles = {
      "typeform-signups.csv": ["response_id,submitted_at,full_name,email", "tf-1,2026-12-18T08:20:00.000Z,Amelia Chow,amelia@example.org"].join("\n"),
    };
    const typeform = getConnectorAdapter("typeform").parseWithWarnings(typeformFiles);
    expect(typeform.snapshot.signups[0].formName).toBe("Typeform");
  });
});
