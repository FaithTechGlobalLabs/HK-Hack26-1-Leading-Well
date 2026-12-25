import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import type { ConnectorImportResult, ConnectorPreview, ConnectorRepo } from "@/lib/connectors/types";
import { getRepo, type Repo } from "@/lib/data";
import { importConnectorAction, previewConnectorAction } from "../actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data", () => ({ getRepo: vi.fn() }));

const mockGetRepo = vi.mocked(getRepo);
const mockRevalidate = vi.mocked(revalidatePath);

const preview: ConnectorPreview = {
  source: "google",
  labelKey: "connectors.google.label",
  counts: { people: 13, groups: 2, memberships: 13, signups: 4 },
  newCounts: { people: 13, groups: 2, memberships: 13, signups: 4 },
  duplicateCounts: { people: 0, groups: 0, memberships: 0, signups: 0 },
  sample: { people: [], groups: [], signups: [] },
  warnings: [],
};

const result: ConnectorImportResult = {
  source: "google",
  at: "2026-12-25T12:00:00.000Z",
  runId: "run-1",
  imported: { people: 13, groups: 2, memberships: 13, signups: 4 },
  skippedDuplicates: { people: 0, groups: 0, memberships: 0, signups: 0 },
};

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function fakeRepo(role: "pastor" | "leader" | null, connectors?: ConnectorRepo): Repo {
  return {
    kind: "demo",
    connectors,
    getCurrentUser: async () =>
      role
        ? { id: `user-${role}`, email: null, role, church_id: "church-demo", display_name: null, locale: "en" }
        : null,
  } as unknown as Repo;
}

function fakeConnectors() {
  return {
    listSources: vi.fn(async () => []),
    preview: vi.fn(async () => preview),
    importSample: vi.fn(async () => result),
    snapshot: vi.fn(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("connector hub actions", () => {
  it("returns demo_only when the store has no connector repo", async () => {
    mockGetRepo.mockReturnValue(fakeRepo("pastor"));
    expect(await previewConnectorAction({}, form({ source: "google" }))).toEqual({ error: "demo_only" });
    expect(await importConnectorAction({}, form({ source: "google" }))).toEqual({ error: "demo_only" });
    expect(mockRevalidate).not.toHaveBeenCalled();
  });

  it("requires a signed-in pastor", async () => {
    const connectors = fakeConnectors();
    mockGetRepo.mockReturnValue(fakeRepo("leader", connectors));
    expect(await previewConnectorAction({}, form({ source: "google" }))).toEqual({ error: "forbidden" });
    mockGetRepo.mockReturnValue(fakeRepo(null, connectors));
    expect(await importConnectorAction({}, form({ source: "google" }))).toEqual({ error: "forbidden" });
    expect(connectors.preview).not.toHaveBeenCalled();
    expect(connectors.importSample).not.toHaveBeenCalled();
  });

  it("rejects an unknown source", async () => {
    const connectors = fakeConnectors();
    mockGetRepo.mockReturnValue(fakeRepo("pastor", connectors));
    expect(await previewConnectorAction({}, form({ source: "access" }))).toEqual({ error: "invalid_source" });
    expect(await importConnectorAction({}, form({ source: "access" }))).toEqual({ error: "invalid_source" });
    expect(connectors.preview).not.toHaveBeenCalled();
  });

  it("previews and imports sample data for a pastor, then revalidates the hub and onboarding", async () => {
    const connectors = fakeConnectors();
    mockGetRepo.mockReturnValue(fakeRepo("pastor", connectors));

    expect(await previewConnectorAction({}, form({ source: "google" }))).toEqual({ preview });
    expect(connectors.preview).toHaveBeenCalledWith("google");

    expect(await importConnectorAction({}, form({ source: "google" }))).toEqual({ result });
    expect(connectors.importSample).toHaveBeenCalledWith("google");
    expect(mockRevalidate).toHaveBeenCalledWith("/pastor/hub");
    expect(mockRevalidate).toHaveBeenCalledWith("/onboarding");
  });

  it("reports unavailable when the connector store throws", async () => {
    const connectors = fakeConnectors();
    connectors.preview.mockRejectedValue(new Error("store exploded"));
    mockGetRepo.mockReturnValue(fakeRepo("pastor", connectors));
    expect(await previewConnectorAction({}, form({ source: "google" }))).toEqual({ error: "unavailable" });
  });
});
