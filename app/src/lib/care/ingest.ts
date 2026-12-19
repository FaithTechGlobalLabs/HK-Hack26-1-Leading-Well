import { createHash } from "node:crypto";
import type { Evidence, ImportConnectorId, NewEvidence } from "./types";

function normalize(value: unknown): unknown {
  if (typeof value === "string") return value.trim().replace(/\s+/g, " ");
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, normalize(v)]),
    );
  }
  return value;
}

export function hashRow(row: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(normalize(row))).digest("hex");
}

export function dedupeKeyFor(
  connectorId: ImportConnectorId,
  externalId: string | null | undefined,
  normalizedRow: Record<string, unknown>,
): string {
  const ext = externalId?.trim();
  if (ext) return `${connectorId}:${ext}`;
  return `${connectorId}:${hashRow(normalizedRow)}`;
}

export function mergeEvidence(
  existing: readonly Pick<Evidence, "dedupeKey">[],
  incoming: readonly NewEvidence[],
): { next: NewEvidence[]; inserted: number; skipped: number } {
  const seen = new Set(existing.map((e) => e.dedupeKey));
  const next: NewEvidence[] = [];
  let skipped = 0;
  for (const item of incoming) {
    if (seen.has(item.dedupeKey)) {
      skipped++;
      continue;
    }
    seen.add(item.dedupeKey);
    next.push(item);
  }
  return { next, inserted: next.length, skipped };
}
