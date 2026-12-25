/**
 * One-command local demo: build the app for production and serve it on the offline demo store.
 *
 * Usage: npm run demo [-- --keep-data]
 * Env:   DEMO_PORT (default 3200), DEMO_DATA_FILE (default <tmpdir>/leading-well-demo.json)
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const keepData = args.includes("--keep-data");
const rawPort = process.env.DEMO_PORT ?? "3200";
const port = Number(rawPort);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`DEMO_PORT must be a port number between 1 and 65535, got "${rawPort}".`);
  process.exit(1);
}

const dataFile = process.env.DEMO_DATA_FILE ?? path.join(os.tmpdir(), "leading-well-demo.json");
if (!keepData) fs.rmSync(dataFile, { force: true });

const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "production",
  DEMO_MODE: "1",
  MOCK_AI: "1",
  DEMO_DATA_FILE: dataFile,
  OPENAI_API_KEY: "",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
};

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

function run(command: string, commandArgs: string[]): number {
  const result = spawnSync(command, commandArgs, { stdio: "inherit", env });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
}

console.log("Building Leading Well for the local demo...");
const buildExit = run(npm, ["run", "build"]);
if (buildExit !== 0) process.exit(buildExit);

const url = `http://localhost:${port}`;
console.log(`\nLeading Well demo is starting at ${url}`);
console.log("Use the home page buttons: Continue as a leader, Continue as a pastor, or Open operator view.");
console.log(`Demo data file: ${dataFile}${keepData ? " (kept)" : " (fresh)"}`);
console.log("Press Ctrl+C to stop.\n");

process.exit(run(npx, ["next", "start", "-p", String(port)]));
