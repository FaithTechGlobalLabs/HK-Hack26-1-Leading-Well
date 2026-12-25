/**
 * Local MCP server over stdio for the demo connector module.
 *
 * Usage: npm run mcp:serve
 * Env:   DEMO_DATA_FILE (same demo store file as the app; defaults to the local demo store)
 *
 * Reads newline-delimited JSON-RPC 2.0 from stdin and writes one JSON line per response to stdout.
 * All diagnostics go to stderr.
 */
import { runStdioServer } from "../src/lib/mcp/server";

runStdioServer().then(
  () => {
    process.exitCode = 0;
  },
  (error) => {
    console.error(error);
    process.exitCode = 1;
  },
);
