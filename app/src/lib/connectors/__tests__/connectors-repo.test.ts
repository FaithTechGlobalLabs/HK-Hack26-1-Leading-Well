import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDemoDb, DemoRepo, resetDemoDb } from "../../data/demo";
import type { ConnectorRepo } from "../types";

const emptyCounts = { people: 0, groups: 0, memberships: 0, signups: 0 };
const googleCounts = { people: 13, groups: 2, memberships: 13, signups: 4 };
const typeformCounts = { people: 0, groups: 0, memberships: 0, signups: 3 };
const rockCounts = { people: 20, groups: 4, memberships: 20, signups: 0 };

let tempDir: string;
let tempFile: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "connectors-repo-"));
  tempFile = path.join(tempDir, "demo-db.json");
  vi.stubEnv("DEMO_DATA_FILE", tempFile);
  resetDemoDb();
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function connectors(): ConnectorRepo {
  const repo = new DemoRepo();
  expect(repo.connectors).toBeDefined();
  return repo.connectors!;
}

describe("DemoRepo connector store", () => {
  it("starts empty with three unconnected sources", async () => {
    const store = connectors();
    const sources = await store.listSources();
    expect(sources).toEqual([
      { source: "google", connectedAt: null, lastRunAt: null, lastResult: null },
      { source: "typeform", connectedAt: null, lastRunAt: null, lastResult: null },
      { source: "rock_rms", connectedAt: null, lastRunAt: null, lastResult: null },
    ]);
    expect(await store.snapshot()).toEqual({
      sources,
      people: [],
      groups: [],
      memberships: [],
      signups: [],
      runs: [],
    });
  });

  it("seeds connector arrays empty on the refreshed demo database version", () => {
    const db = buildDemoDb();
    expect(db.version).toBeGreaterThan(6);
    expect(db.connectorPeople).toEqual([]);
    expect(db.connectorGroups).toEqual([]);
    expect(db.connectorMemberships).toEqual([]);
    expect(db.connectorSignups).toEqual([]);
    expect(db.connectorSourceStatus).toEqual([]);
    expect(db.connectorImportRuns).toEqual([]);
  });

  it("previews sample records with counts, new counts and sample rows", async () => {
    const store = connectors();

    const google = await store.preview("google");
    expect(google.source).toBe("google");
    expect(google.labelKey).toBe("connectors.google.label");
    expect(google.counts).toEqual(googleCounts);
    expect(google.newCounts).toEqual(googleCounts);
    expect(google.duplicateCounts).toEqual(emptyCounts);
    expect(google.warnings).toEqual([]);
    expect(google.sample.people).toHaveLength(5);
    expect(google.sample.groups).toHaveLength(2);
    expect(google.sample.signups).toHaveLength(4);

    const typeform = await store.preview("typeform");
    expect(typeform.counts).toEqual(typeformCounts);
    expect(typeform.newCounts).toEqual(typeformCounts);
    expect(typeform.duplicateCounts).toEqual(emptyCounts);
    expect(typeform.sample.people).toEqual([]);
    expect(typeform.sample.signups).toHaveLength(3);

    const rock = await store.preview("rock_rms");
    expect(rock.counts).toEqual(rockCounts);
    expect(rock.newCounts).toEqual(rockCounts);
    expect(rock.duplicateCounts).toEqual(emptyCounts);
    expect(rock.sample.people).toHaveLength(5);
    expect(rock.sample.groups).toHaveLength(4);
    expect(rock.sample.signups).toEqual([]);
  });

  it("imports a sample source and makes the import idempotent", async () => {
    const store = connectors();
    const first = await store.importSample("google");
    expect(first.source).toBe("google");
    expect(first.imported).toEqual(googleCounts);
    expect(first.skippedDuplicates).toEqual(emptyCounts);
    expect(first.runId).toBeTruthy();
    expect(Number.isNaN(Date.parse(first.at))).toBe(false);

    const afterFirst = await store.snapshot();
    expect(afterFirst.people).toHaveLength(googleCounts.people);
    expect(afterFirst.groups).toHaveLength(googleCounts.groups);
    expect(afterFirst.memberships).toHaveLength(googleCounts.memberships);
    expect(afterFirst.signups).toHaveLength(googleCounts.signups);
    expect(afterFirst.people.every((p) => p.source === "google")).toBe(true);
    expect(afterFirst.runs).toEqual([first]);

    const sourcesAfterFirst = await store.listSources();
    const googleStatus = sourcesAfterFirst.find((s) => s.source === "google")!;
    expect(googleStatus.connectedAt).toBe(first.at);
    expect(googleStatus.lastRunAt).toBe(first.at);
    expect(googleStatus.lastResult).toEqual(first);
    expect(sourcesAfterFirst.filter((s) => s.source !== "google").every((s) => s.connectedAt === null && s.lastRunAt === null && s.lastResult === null)).toBe(true);

    const second = await store.importSample("google");
    expect(second.imported).toEqual(emptyCounts);
    expect(second.skippedDuplicates).toEqual(googleCounts);
    expect(second.runId).not.toBe(first.runId);

    const afterSecond = await store.snapshot();
    expect(afterSecond.people).toHaveLength(googleCounts.people);
    expect(afterSecond.groups).toHaveLength(googleCounts.groups);
    expect(afterSecond.memberships).toHaveLength(googleCounts.memberships);
    expect(afterSecond.signups).toHaveLength(googleCounts.signups);
    expect(afterSecond.runs).toEqual([first, second]);

    const googleStatusAfterSecond = (await store.listSources()).find((s) => s.source === "google")!;
    expect(googleStatusAfterSecond.connectedAt).toBe(first.at);
    expect(googleStatusAfterSecond.lastRunAt).toBe(second.at);
    expect(googleStatusAfterSecond.lastResult).toEqual(second);

    const previewAfter = await store.preview("google");
    expect(previewAfter.counts).toEqual(googleCounts);
    expect(previewAfter.newCounts).toEqual(emptyCounts);
    expect(previewAfter.duplicateCounts).toEqual(googleCounts);
  });

  it("combines all three sources and keeps overlapping people separate across sources", async () => {
    const store = connectors();
    await store.importSample("google");
    await store.importSample("typeform");
    await store.importSample("rock_rms");

    const snapshot = await store.snapshot();
    expect(snapshot.people).toHaveLength(33);
    expect(snapshot.groups).toHaveLength(6);
    expect(snapshot.memberships).toHaveLength(33);
    expect(snapshot.signups).toHaveLength(7);
    expect(snapshot.runs.map((r) => r.source)).toEqual(["google", "typeform", "rock_rms"]);

    const googleDavid = snapshot.people.find((p) => p.source === "google" && p.externalId === "google-p-013");
    const rockDavid = snapshot.people.find((p) => p.source === "rock_rms" && p.externalId === "rock-p-006");
    expect(googleDavid?.email).toBe("david.chen@example.org");
    expect(rockDavid?.email).toBe("david.chen@example.org");
    expect(googleDavid).not.toEqual(rockDavid);
    expect(googleDavid?.fullName).toBe("David Chen");
    expect(rockDavid?.fullName).toBe("David Chen");

    const sources = await store.listSources();
    expect(sources.every((s) => s.connectedAt !== null && s.lastRunAt !== null && s.lastResult !== null)).toBe(true);

    const persisted = JSON.parse(fs.readFileSync(tempFile, "utf8"));
    expect(persisted.version).toBeGreaterThan(6);
    expect(persisted.connectorPeople).toHaveLength(33);
    expect(persisted.connectorGroups).toHaveLength(6);
    expect(persisted.connectorMemberships).toHaveLength(33);
    expect(persisted.connectorSignups).toHaveLength(7);
    expect(persisted.connectorImportRuns).toHaveLength(3);
    expect(persisted.connectorSourceStatus).toHaveLength(3);
  });

  it("reseeds an old demo database file instead of reusing it", async () => {
    fs.writeFileSync(tempFile, JSON.stringify({ version: 6, connectorPeople: [{ source: "google", externalId: "stale" }] }));
    vi.resetModules();
    const fresh = await import("../../data/demo");
    const store = new fresh.DemoRepo();
    const snapshot = await store.connectors!.snapshot();
    expect(snapshot.people).toEqual([]);
    expect(snapshot.sources).toHaveLength(3);
    const persisted = JSON.parse(fs.readFileSync(tempFile, "utf8"));
    expect(persisted.version).toBeGreaterThan(6);
    expect(persisted.connectorPeople).toEqual([]);
  });
});
