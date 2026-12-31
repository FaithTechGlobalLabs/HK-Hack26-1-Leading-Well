import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const vercelStoreFile = path.join(os.tmpdir(), "demo-db.json");
const leader = {
  id: "user-leader",
  email: "leader@example.org",
  role: "leader" as const,
  church_id: "church-demo",
  display_name: "Leader Demo",
  locale: "en" as const,
};

let tempDir: string;
let backupFile: string | null = null;
let originalEnv: { VERCEL: string | undefined; DEMO_DATA_FILE: string | undefined };
let lastTouchedVercelDefault = false;

beforeEach(() => {
  originalEnv = { VERCEL: process.env.VERCEL, DEMO_DATA_FILE: process.env.DEMO_DATA_FILE };
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "lw-vercel-demo-"));
  vi.resetModules();
  lastTouchedVercelDefault = false;
});

afterEach(() => {
  if (originalEnv.VERCEL === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = originalEnv.VERCEL;
  if (originalEnv.DEMO_DATA_FILE === undefined) delete process.env.DEMO_DATA_FILE;
  else process.env.DEMO_DATA_FILE = originalEnv.DEMO_DATA_FILE;
  vi.resetModules();
  fs.rmSync(tempDir, { recursive: true, force: true });
  if (backupFile && fs.existsSync(backupFile)) {
    fs.rmSync(vercelStoreFile, { force: true });
    fs.renameSync(backupFile, vercelStoreFile);
    backupFile = null;
  } else if (lastTouchedVercelDefault) {
    fs.rmSync(vercelStoreFile, { force: true });
  }
});

describe("DemoRepo on Vercel-like temporary storage", () => {
  it("uses os.tmpdir() under VERCEL=1 without DEMO_DATA_FILE and cold-start seeds version 9 fixtures", async () => {
    lastTouchedVercelDefault = true;
    if (fs.existsSync(vercelStoreFile)) {
      backupFile = path.join(tempDir, "preexisting-demo-db.json");
      fs.renameSync(vercelStoreFile, backupFile);
    }
    process.env.VERCEL = "1";
    delete process.env.DEMO_DATA_FILE;

    const demo = await import("@/lib/data/demo");
    const repo = new demo.DemoRepo();
    const groups = await repo.listGroups(leader);

    expect(fs.existsSync(vercelStoreFile)).toBe(true);
    expect(path.dirname(vercelStoreFile)).toBe(os.tmpdir());
    const persisted = JSON.parse(fs.readFileSync(vercelStoreFile, "utf8"));
    expect(persisted.version).toBe(9);
    expect(Array.isArray(persisted.whatsappBindings)).toBe(true);
    expect(persisted.groups.map((g: { id: string }) => g.id)).toEqual(expect.arrayContaining(["group-demo", "group-demo-2"]));
    expect(groups.map((g) => g.id)).toContain("group-demo");
  });

  it("normalizes an older version store from temporary storage without dropping rows", async () => {
    process.env.VERCEL = "1";
    const file = path.join(tempDir, "store.json");
    process.env.DEMO_DATA_FILE = file;
    const first = await import("@/lib/data/demo");
    first.resetDemoDb();
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    delete raw.whatsappBindings;
    raw.version = 8;
    fs.writeFileSync(file, JSON.stringify(raw));

    vi.resetModules();
    const second = await import("@/lib/data/demo");
    const repo = new second.DemoRepo();
    const loadedGroups = await repo.listGroups(leader);
    const upgraded = JSON.parse(fs.readFileSync(file, "utf8"));

    expect(upgraded.version).toBe(9);
    expect(upgraded.whatsappBindings).toEqual([]);
    expect(upgraded.groups.length).toBeGreaterThanOrEqual(raw.groups.length);
    expect(loadedGroups.length).toBe(raw.groups.filter((g: { leader_id: string }) => g.leader_id === leader.id).length);
  });

  it("handles concurrent requests without corrupting the store file and resets cleanly", async () => {
    process.env.VERCEL = "1";
    process.env.DEMO_DATA_FILE = path.join(tempDir, "concurrent.json");
    const demo = await import("@/lib/data/demo");
    const repo = new demo.DemoRepo();

    await Promise.all(
      Array.from({ length: 24 }, async (_, i) => {
        if (i % 2 === 0) {
          await repo.createGroup(leader, { name: `Concurrent group ${i}`, locale: "en", has_rightnow_access: false });
        } else {
          await repo.listGroups(leader);
        }
      }),
    );

    const parsed = JSON.parse(fs.readFileSync(process.env.DEMO_DATA_FILE, "utf8"));
    expect(parsed.groups.length).toBeGreaterThan(2);
    const after = await repo.listGroups(leader);
    expect(after.length).toBe(parsed.groups.filter((g: { leader_id: string }) => g.leader_id === leader.id).length);

    demo.resetDemoDb();
    const resetGroups = await repo.listGroups(leader);
    expect(resetGroups.map((g) => g.id).sort()).toEqual(["group-demo"]);
    expect(JSON.parse(fs.readFileSync(process.env.DEMO_DATA_FILE, "utf8")).whatsappBindings).toEqual([]);
  });
});
