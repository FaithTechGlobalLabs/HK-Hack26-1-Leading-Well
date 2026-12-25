import { createInterface } from "node:readline";
import { CONNECTOR_ADAPTERS, getConnectorAdapter } from "../connectors/adapters";
import { countSnapshot } from "../connectors/canonical";
import type { ConnectorCounts, ConnectorRepo, ConnectorStoreSnapshot, SourceId } from "../connectors/types";
import { DemoRepo } from "../data/demo";

export const MCP_SERVER_NAME = "leading-well-connectors";
export const MCP_SERVER_VERSION = "0.1.0";
export const MCP_DEFAULT_PROTOCOL_VERSION = "2025-06-18";

const SOURCE_IDS: SourceId[] = CONNECTOR_ADAPTERS.map((adapter) => adapter.id);

type JsonRpcId = string | number | null;

export interface McpOptions {
  repo?: ConnectorRepo;
}

const SOURCE_INPUT_SCHEMA = {
  type: "object",
  properties: {
    source: {
      type: "string",
      enum: SOURCE_IDS,
      description: "Connector source: google (Forms + Sheets), typeform (sign-ups) or rock_rms (people, groups, memberships).",
    },
  },
  required: ["source"],
  additionalProperties: false,
};

const NO_INPUT_SCHEMA = {
  type: "object",
  properties: {},
  additionalProperties: false,
};

export const MCP_TOOLS = [
  {
    name: "list_connectors",
    description: "List the three connector sources with connection status, last import time and stored record counts.",
    inputSchema: NO_INPUT_SCHEMA,
  },
  {
    name: "preview_import",
    description: "Preview a sample import for a source: record counts, new and duplicate counts, sample records and warnings. Does not write.",
    inputSchema: SOURCE_INPUT_SCHEMA,
  },
  {
    name: "run_sample_import",
    description: "Import the sample data for a source into the local demo store. Re-running is idempotent and reports duplicates skipped.",
    inputSchema: SOURCE_INPUT_SCHEMA,
  },
  {
    name: "list_imported",
    description: "List stored record counts and connector source status from the local demo store.",
    inputSchema: NO_INPUT_SCHEMA,
  },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSourceId(value: unknown): value is SourceId {
  return typeof value === "string" && (SOURCE_IDS as string[]).includes(value);
}

function resultResponse(id: JsonRpcId, result: unknown): string {
  return JSON.stringify({ jsonrpc: "2.0", id, result });
}

function errorResponse(id: JsonRpcId, code: number, message: string): string {
  return JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } });
}

function defaultConnectorRepo(): ConnectorRepo {
  const repo = new DemoRepo().connectors;
  if (!repo) throw new Error("Demo connector store is unavailable");
  return repo;
}

function countsBySource(snapshot: ConnectorStoreSnapshot): Record<SourceId, ConnectorCounts> {
  const counts = {} as Record<SourceId, ConnectorCounts>;
  for (const source of SOURCE_IDS) {
    counts[source] = countSnapshot({
      source,
      people: snapshot.people.filter((person) => person.source === source),
      groups: snapshot.groups.filter((group) => group.source === source),
      memberships: snapshot.memberships.filter((membership) => membership.source === source),
      signups: snapshot.signups.filter((signup) => signup.source === source),
    });
  }
  return counts;
}

type ToolOutcome = { result: unknown } | { error: string };

async function runTool(name: string, repo: ConnectorRepo, args: Record<string, unknown>): Promise<ToolOutcome> {
  switch (name) {
    case "list_connectors": {
      const snapshot = await repo.snapshot();
      const counts = countsBySource(snapshot);
      return {
        result: {
          connectors: snapshot.sources.map((status) => {
            const adapter = getConnectorAdapter(status.source);
            return {
              source: status.source,
              labelKey: adapter.labelKey,
              hintKey: adapter.hintKey,
              connected: status.connectedAt !== null,
              connectedAt: status.connectedAt,
              lastRunAt: status.lastRunAt,
              lastResult: status.lastResult,
              counts: counts[status.source],
            };
          }),
        },
      };
    }
    case "list_imported": {
      const snapshot = await repo.snapshot();
      const counts = countSnapshot({
        source: "google",
        people: snapshot.people,
        groups: snapshot.groups,
        memberships: snapshot.memberships,
        signups: snapshot.signups,
      });
      return { result: { counts, bySource: countsBySource(snapshot), sources: snapshot.sources } };
    }
    case "preview_import":
    case "run_sample_import": {
      if (!isSourceId(args.source)) {
        return { error: `Invalid params: source must be one of ${SOURCE_IDS.join(", ")}` };
      }
      if (name === "preview_import") return { result: await repo.preview(args.source) };
      return { result: await repo.importSample(args.source) };
    }
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

/**
 * Pure JSON-RPC 2.0 message handler for the stdio MCP server. Returns the response line,
 * or null when the message is a notification and must not be answered.
 */
export async function handleMcpMessage(raw: string, options: McpOptions = {}): Promise<string | null> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return errorResponse(null, -32700, "Parse error");
  }
  if (!isRecord(parsed)) return errorResponse(null, -32600, "Invalid Request");
  if (parsed.jsonrpc !== "2.0" || typeof parsed.method !== "string") {
    return errorResponse(null, -32600, "Invalid Request");
  }

  const method = parsed.method;
  const params = isRecord(parsed.params) ? parsed.params : undefined;
  if (method.startsWith("notifications/")) return null;
  if (!Object.prototype.hasOwnProperty.call(parsed, "id")) return null;
  const id: JsonRpcId =
    typeof parsed.id === "string" || typeof parsed.id === "number" || parsed.id === null ? parsed.id : null;

  try {
    switch (method) {
      case "initialize": {
        const requested =
          typeof params?.protocolVersion === "string" && params.protocolVersion.trim()
            ? params.protocolVersion.trim()
            : MCP_DEFAULT_PROTOCOL_VERSION;
        return resultResponse(id, {
          protocolVersion: requested,
          capabilities: { tools: {} },
          serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
        });
      }
      case "ping":
        return resultResponse(id, {});
      case "tools/list":
        return resultResponse(id, { tools: MCP_TOOLS });
      case "tools/call": {
        const name = params?.name;
        if (typeof name !== "string") return errorResponse(id, -32602, "Invalid params: missing tool name");
        const rawArgs = params?.arguments;
        if (rawArgs !== undefined && !isRecord(rawArgs)) {
          return errorResponse(id, -32602, "Invalid params: arguments must be an object");
        }
        if (!MCP_TOOLS.some((tool) => tool.name === name)) return errorResponse(id, -32602, `Unknown tool: ${name}`);
        const repo = options.repo ?? defaultConnectorRepo();
        const outcome = await runTool(name, repo, rawArgs ?? {});
        if ("error" in outcome) return errorResponse(id, -32602, outcome.error);
        return resultResponse(id, { content: [{ type: "text", text: JSON.stringify(outcome.result, null, 2) }] });
      }
      default:
        return errorResponse(id, -32601, `Method not found: ${method}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (method === "tools/call") {
      return resultResponse(id, { content: [{ type: "text", text: JSON.stringify({ error: message }) }], isError: true });
    }
    return errorResponse(id, -32603, "Internal error");
  }
}

/** Reads newline-delimited JSON-RPC messages from `input` and writes responses to `output`. */
export async function runStdioServer(
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): Promise<void> {
  const repo = defaultConnectorRepo();
  const lines = createInterface({ input, crlfDelay: Infinity });
  let chain: Promise<void> = Promise.resolve();

  return new Promise<void>((resolve) => {
    lines.on("line", (rawLine) => {
      const line = rawLine.trim();
      if (!line) return;
      chain = chain.then(async () => {
        try {
          const response = await handleMcpMessage(line, { repo });
          if (response) output.write(`${response}\n`);
        } catch (error) {
          console.error(`[${MCP_SERVER_NAME}] failed to handle message`, error);
        }
      });
    });
    lines.on("close", () => {
      chain.then(() => resolve());
    });
  });
}
