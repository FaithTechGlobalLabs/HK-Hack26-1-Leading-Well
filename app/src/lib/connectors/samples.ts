import fs from "node:fs";
import path from "node:path";
import { getConnectorAdapter } from "./adapters";
import type { SourceId } from "./types";

export function sampleConnectorDir(): string {
  const candidates = [
    path.join(process.cwd(), "data", "sample-connectors"),
    path.join(process.cwd(), "app", "data", "sample-connectors"),
  ];
  return candidates.find((dir) => fs.existsSync(dir)) ?? candidates[0];
}

export function loadSampleFiles(source: SourceId): Record<string, string> {
  const adapter = getConnectorAdapter(source);
  const dir = sampleConnectorDir();
  return Object.fromEntries(adapter.files.map((file) => [file, fs.readFileSync(path.join(dir, file), "utf8")]));
}
