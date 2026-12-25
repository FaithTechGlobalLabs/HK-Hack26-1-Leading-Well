import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDemoDb } from "../../data/demo";
import type { ConnectorRepo } from "../../connectors/types";
import {
  handleMcpMessage,
  MCP_DEFAULT_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  runStdioServer,
} from "../server";

const zeroCounts = { people: 0, groups: 0, memberships: 0, signups: 0 };
const googleCounts = { people: 13, groups: 2, memberships: 13, signups: 4 };

let tempDir: string;
let tempFile: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-server-"));
  tempFile = path.join(tempDir, "demo-db.json");
  vi.stubEnv("DEMO_DATA_FILE", tempFile);
  resetDemoDb();
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function rpc(method: string, params?: Record<string, unknown>, id: number | string = 1) {
  const raw = await handleMcpMessage(
    JSON.stringify({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) }),
  );
  expect(raw).not.toBeNull();
  return JSON.parse(raw!);
}

async function callTool(name: string, args?: Record<string, unknown>) {
  const response = await rpc("tools/call", { name, ...(args === undefined ? {} : { arguments: args }) });
  if (response.error) return { response, payload: undefined, isError: false };
  return {
    response,
    payload: JSON.parse(response.result.content[0].text),
    isError: response.result.isError === true,
  };
}

describe("MCP connector server", () => {
  it("initializes with the requested protocol version and ignores notifications", async () => {
    const response = await rpc("initialize", { protocolVersion: "2025-03-26" });
    expect(response.result).toEqual({
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    });

    const fallback = await rpc("initialize", {});
    expect(fallback.result.protocolVersion).toBe(MCP_DEFAULT_PROTOCOL_VERSION);

    expect(await handleMcpMessage(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }))).toBeNull();
  });

  it("lists the four connector tools with source validation", async () => {
    const response = await rpc("tools/list");
    const tools = response.result.tools as { name: string; inputSchema: { required?: string[]; properties: Record<string, { enum?: string[] }> } }[];
    expect(tools.map((tool) => tool.name)).toEqual(["list_connectors", "preview_import", "run_sample_import", "list_imported"]);
    for (const tool of tools.filter((t) => t.name === "preview_import" || t.name === "run_sample_import")) {
      expect(tool.inputSchema.required).toEqual(["source"]);
      expect(tool.inputSchema.properties.source.enum).toEqual(["google", "typeform", "rock_rms"]);
    }
  });

  it("lists the three sources as unconnected with zero counts before any import", async () => {
    const { payload, isError } = await callTool("list_connectors");
    expect(isError).toBe(false);
    expect(payload.connectors).toHaveLength(3);
    expect(payload.connectors.map((c: { source: string }) => c.source)).toEqual(["google", "typeform", "rock_rms"]);
    for (const connector of payload.connectors) {
      expect(connector.connected).toBe(false);
      expect(connector.connectedAt).toBeNull();
      expect(connector.lastRunAt).toBeNull();
      expect(connector.counts).toEqual(zeroCounts);
      expect(connector.labelKey).toBe(`connectors.${connector.source}.label`);
    }
  });

  it("previews a source without writing to the store", async () => {
    const { payload, isError } = await callTool("preview_import", { source: "google" });
    expect(isError).toBe(false);
    expect(payload.source).toBe("google");
    expect(payload.counts).toEqual(googleCounts);
    expect(payload.newCounts).toEqual(googleCounts);
    expect(payload.duplicateCounts).toEqual(zeroCounts);
    expect(payload.sample.people.length).toBeGreaterThan(0);
    expect(payload.sample.groups.length).toBeGreaterThan(0);
    expect(payload.sample.signups.length).toBeGreaterThan(0);
    expect(payload.warnings).toEqual([]);

    const imported = await callTool("list_imported");
    expect(imported.payload.counts).toEqual(zeroCounts);
    expect(imported.payload.bySource.google).toEqual(zeroCounts);
  });

  it("imports sample data idempotently and reports stored counts", async () => {
    const first = await callTool("run_sample_import", { source: "google" });
    expect(first.isError).toBe(false);
    expect(first.payload.imported).toEqual(googleCounts);
    expect(first.payload.skippedDuplicates).toEqual(zeroCounts);

    const second = await callTool("run_sample_import", { source: "google" });
    expect(second.payload.imported).toEqual(zeroCounts);
    expect(second.payload.skippedDuplicates).toEqual(googleCounts);
    expect(second.payload.runId).not.toBe(first.payload.runId);

    const imported = await callTool("list_imported");
    expect(imported.payload.counts).toEqual(googleCounts);
    expect(imported.payload.bySource.google).toEqual(googleCounts);
    const googleStatus = imported.payload.sources.find((s: { source: string }) => s.source === "google");
    expect(googleStatus.connectedAt).toBeTruthy();
    expect(googleStatus.lastRunAt).toBeTruthy();
    expect(googleStatus.lastResult.runId).toBe(second.payload.runId);

    const connectors = await callTool("list_connectors");
    const google = connectors.payload.connectors.find((c: { source: string }) => c.source === "google");
    expect(google.connected).toBe(true);
    expect(google.counts).toEqual(googleCounts);
    expect(google.lastRunAt).toBeTruthy();
  });

  it("rejects invalid tools, params, methods and malformed messages", async () => {
    const unknownTool = await rpc("tools/call", { name: "drop_tables", arguments: {} });
    expect(unknownTool.error.code).toBe(-32602);

    const badSource = await rpc("tools/call", { name: "preview_import", arguments: { source: "access" } });
    expect(badSource.error.code).toBe(-32602);

    const missingArgs = await rpc("tools/call", { name: "preview_import" });
    expect(missingArgs.error.code).toBe(-32602);

    const unknownMethod = await rpc("resources/list");
    expect(unknownMethod.error.code).toBe(-32601);

    const parseError = JSON.parse((await handleMcpMessage("{"))!);
    expect(parseError).toEqual({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });

    const invalidRequest = JSON.parse((await handleMcpMessage(JSON.stringify({ jsonrpc: "2.0", id: 4 })))!);
    expect(invalidRequest.error.code).toBe(-32600);
  });

  it("returns a tool error instead of crashing when the store throws", async () => {
    const failing: ConnectorRepo = {
      listSources: async () => [],
      preview: async () => {
        throw new Error("store exploded");
      },
      importSample: async () => {
        throw new Error("store exploded");
      },
      snapshot: async () => {
        throw new Error("store exploded");
      },
    };
    const raw = await handleMcpMessage(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "list_imported" },
      }),
      { repo: failing },
    );
    const response = JSON.parse(raw!);
    expect(response.result.isError).toBe(true);
    expect(response.result.content[0].text).toContain("store exploded");
  });

  it("serves newline-delimited JSON-RPC over stdio and exits on close", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const chunks: string[] = [];
    output.on("data", (chunk: Buffer) => chunks.push(chunk.toString("utf8")));
    const done = runStdioServer(input, output);

    input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    input.write("\n");
    input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" })}\n`);
    input.end();
    await done;
    await new Promise((resolve) => setImmediate(resolve));

    const lines = chunks
      .join("")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines.map((line) => line.id)).toEqual([1, 2]);
    expect(lines[0].result.protocolVersion).toBe("2025-03-26");
    expect(lines[1].result.tools).toHaveLength(4);
  });
});
