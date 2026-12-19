import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function walk(dir: string, match: (file: string) => boolean): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : walk(full, match);
    return match(entry.name) ? [full] : [];
  });
}

function flatten(value: unknown, prefix = ""): [string, string][] {
  if (typeof value === "string") return [[prefix, value]];
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

const banned: Array<[string, RegExp]> = [
  ["em dash", /\u2014/],
  ["spaced en dash", /\s\u2013\s/],
  ["legacy consent heading", /3-church pilot consent/i],
  ["legacy scorecard heading", /\bPilot scorecard\b/i],
  ["legacy operator heading", /\bPilot operator scorecard\b/i],
  ["legacy survey heading", /\bLeader pilot survey\b/i],
  ["legacy zh headings", /試行計分表|組長試行問卷|試行營運計分表|三間教會試行同意書/],
  ["filler word", /\b(seamless(ly)?|cutting[- ]edge|revolutionary|world[- ]class|game[- ]chang(er|ing)|supercharge|effortless(ly)?|unlock|elevate|leverage)\b/i],
  ["fake live cue", /\bLIVE\b/],
  ["fake scroll cue", /\bSCROLL\b/],
  ["engineering demo wording", /AI wording is a demo convenience|hidden texts|wording polish|fixed rules|措辭潤飾|all-or-nothing|allowlisted|deployment|workspace yet|this survey phase is locked|three churches|三間教會|redacted safety flags|已遮蔽|ask the operator/i],
];

describe("copy hygiene", () => {
  it("keeps messages free of prose dashes, filler and legacy spec headings", () => {
    for (const file of ["messages/en.json", "messages/zh-Hant.json"]) {
      const messages = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
      for (const [key, value] of flatten(messages)) {
        for (const [label, pattern] of banned) {
          expect(value, `${file} ${key}: ${label}`).not.toMatch(pattern);
        }
      }
    }
  });

  it("keeps TSX copy and consent modules free of banned copy", () => {
    const files = [
      ...walk(path.join(root, "src"), (name) => name.endsWith(".tsx")),
      path.join(root, "src/lib/pilot/consent.ts"),
      path.join(root, "src/lib/survey/questions.ts"),
      path.join(root, "src/lib/catalog/parse.ts"),
    ];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      for (const [label, pattern] of banned) {
        expect(text, `${path.relative(root, file)}: ${label}`).not.toMatch(pattern);
      }
    }
  });

  it("keeps the privacy notice and survey share hint consistent", () => {
    const en = JSON.parse(fs.readFileSync(path.join(root, "messages/en.json"), "utf8"));
    expect(en.season.shareHint).toContain("group totals only");
    expect(en.season.shareHint).not.toMatch(/unless a member chooses to share their name/i);
  });
});
