import os from "node:os";
import { performance } from "node:perf_hooks";
import { buildLegacyContact, buildPilotScorecard, type ScorecardInput } from "../src/lib/pilot/scorecard";
import type { Evidence } from "../src/lib/care/types";

const BASE_COMMIT = "caff1b81248010de61a2a158ac33a2b33cde38ad";
const BASELINE_MEDIAN_MS = 1521.2902079999994;
const BASELINE_MIN_MS = 1516.3637499999995;
const BASELINE_MAX_MS = 1528.4940000000006;
const PERIOD = { start: "2026-12-01T16:00:00.000Z", end: "2026-12-29T16:00:00.000Z" };
const HOUR_MS = 3_600_000;

interface BenchCaseResult {
  case: string;
  claim: string;
  datasetRows: number;
  workCount: number;
  errors: number;
  iterations: number;
  warmup: number;
  medianMs: number;
  minMs: number;
  maxMs: number;
  baselineMedianMs: number;
  pass: boolean;
  limiter: string;
  [key: string]: unknown;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[s.length >> 1];
}

function buildScorecardFixture(): ScorecardInput {
  let state = 42 >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const startMs = Date.parse(PERIOD.start);
  const endMs = Date.parse(PERIOD.end);
  const span = endMs - startMs;
  const evidence: Evidence[] = [];
  for (let i = 0; i < 50_000; i++) {
    const u = rand();
    const groupId = `group-${Math.floor(rand() * 25)}`;
    const createdAt = new Date(startMs + Math.floor(rand() * span)).toISOString();
    const base = {
      id: `ev-${i}`,
      dedupeKey: `perf:${i}`,
      churchId: "church-perf",
      groupId,
      occurredAt: createdAt,
      createdAt,
    };
    if (u < 0.2) {
      evidence.push({
        ...base,
        kind: "checkin",
        source: { kind: "native", channel: "checkin" },
        author: { role: "member", displayName: null, shareWithLeader: i % 3 !== 0, shareWithPastor: false },
        answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
        note: null,
        themes: {},
        crisis: i % 125 === 0,
        wantsContact: i % 200 === 0,
        outreachConfirmedAt: i % 11 === 0 ? new Date(Date.parse(createdAt) + 12 * HOUR_MS).toISOString() : null,
      });
    } else if (u < 0.26) {
      const resolved = i % 2 === 0;
      evidence.push({
        ...base,
        kind: "support_request",
        source: { kind: "native", channel: "support_request" },
        leaderId: `leader-${i % 25}`,
        leaderName: "Leader",
        message: null,
        status: resolved ? "resolved" : "open",
        resolvedAt: resolved ? new Date(Date.parse(createdAt) + (i % 72) * HOUR_MS).toISOString() : null,
      });
    } else if (u < 0.56) {
      evidence.push({
        ...base,
        kind: "follow_up",
        source: { kind: "native", channel: "follow_up" },
        title: "Follow-up",
        subject: i % 2 === 0 ? "Member" : "",
        dueAt: new Date(Date.parse(createdAt) + 48 * HOUR_MS).toISOString(),
        status: "open",
        contactedAt: null,
        completedAt: null,
        shareWithPastor: false,
        statusHistory: [],
        outreachConfirmedAt: i % 5 === 0 ? new Date(Date.parse(createdAt) + 24 * HOUR_MS).toISOString() : null,
      });
    } else {
      evidence.push({
        ...base,
        kind: "care_note",
        source: { kind: "native", channel: "care_note" },
        title: "Note",
        body: "Care note",
        subject: null,
        authorId: `leader-${i % 25}`,
        authorName: "Leader",
        shareWithPastor: false,
      });
    }
  }
  return {
    churchId: "church-perf",
    periodStart: PERIOD.start,
    periodEnd: PERIOD.end,
    evidence,
    leaders: Array.from({ length: 25 }, (_, i) => ({ userId: `leader-${i}`, role: "leader" })),
    groups: Array.from({ length: 25 }, (_, i) => ({ id: `group-${i}` })),
    surveys: [],
  };
}

function expectedCounts(input: ScorecardInput) {
  const startMs = Date.parse(input.periodStart);
  const endMs = Date.parse(input.periodEnd);
  const inRange = (iso: string) => {
    const t = Date.parse(iso);
    return !Number.isNaN(t) && t >= startMs && t < endMs;
  };
  let reachableCount = 0;
  let outreachMet48h = 0;
  let openInvitationCount = 0;
  const contacts = input.evidence.filter((e) => e.kind === "care_note" || e.kind === "follow_up");
  const legacyFlags = input.evidence.filter((e) => (e.kind === "checkin" && e.crisis) || e.kind === "support_request").filter((e) => inRange(e.createdAt));
  let legacyFlagsMet48h = 0;
  for (const e of input.evidence) {
    if (!inRange(e.createdAt)) continue;
    if (e.kind === "checkin" && e.author.role === "member" && (e.crisis || e.wantsContact)) {
      if (e.author.shareWithLeader) {
        reachableCount++;
        const c = e.outreachConfirmedAt ? Date.parse(e.outreachConfirmedAt) : NaN;
        const ft = Date.parse(e.createdAt);
        if (Number.isFinite(c) && c >= ft && c <= ft + 48 * HOUR_MS) outreachMet48h++;
      } else {
        openInvitationCount++;
      }
    } else if (e.kind === "follow_up" && typeof e.subject === "string" && e.subject.trim() !== "") {
      reachableCount++;
      const c = e.outreachConfirmedAt ? Date.parse(e.outreachConfirmedAt) : NaN;
      const ft = Date.parse(e.createdAt);
      if (Number.isFinite(c) && c >= ft && c <= ft + 48 * HOUR_MS) outreachMet48h++;
    }
  }
  for (const f of legacyFlags) {
    const ft = Date.parse(f.createdAt);
    let met = false;
    for (const c of contacts) {
      if (c.groupId !== f.groupId) continue;
      const ts: (string | null)[] = [c.createdAt];
      if (c.kind === "follow_up") {
        ts.push(c.contactedAt, c.completedAt);
        for (const h of c.statusHistory) if (h.status === "contacted" || h.status === "done") ts.push(h.at);
      }
      for (const v of ts) {
        const t = v ? Date.parse(v) : NaN;
        if (Number.isFinite(t) && t >= ft && t <= ft + 48 * HOUR_MS) met = true;
      }
      if (met) break;
    }
    if (met) legacyFlagsMet48h++;
  }
  return { reachableCount, outreachMet48h, openInvitationCount, legacyFlagsMet48h };
}

function runScorecardCase(): BenchCaseResult {
  const input = buildScorecardFixture();
  const expected = expectedCounts(input);
  const iterations = 7;
  const warmup = 3;
  let workCount = 0;
  let errors = 0;
  const fullRunsMs: number[] = [];
  const legacyRunsMs: number[] = [];

  const runFull = (timed: boolean) => {
    const t0 = performance.now();
    const card = buildPilotScorecard(input);
    const dt = performance.now() - t0;
    const w = card.outreach.reachableCount + card.flags.length + card.supportResponse.count + card.weeks.length;
    if (
      card.outreach.reachableCount !== expected.reachableCount ||
      card.outreach.met48hCount !== expected.outreachMet48h ||
      card.outreach.openInvitationCount !== expected.openInvitationCount ||
      card.flagsMet48h !== expected.legacyFlagsMet48h ||
      w <= 0
    ) {
      errors++;
    }
    if (timed) {
      fullRunsMs.push(dt);
      workCount = w;
    }
  };

  const runLegacyOnly = (timed: boolean) => {
    const t0 = performance.now();
    const r = buildLegacyContact(input, Date.parse(input.periodStart), Date.parse(input.periodEnd));
    const dt = performance.now() - t0;
    if (r.flagsMet48h !== expected.legacyFlagsMet48h || r.flags.length === 0) errors++;
    if (timed) legacyRunsMs.push(dt);
  };

  for (let i = 0; i < warmup; i++) {
    runFull(false);
    runLegacyOnly(false);
  }
  for (let i = 0; i < iterations; i++) {
    runFull(true);
    runLegacyOnly(true);
  }

  const medianMs = median(fullRunsMs);
  const legacyMedianMs = median(legacyRunsMs);
  const minMs = Math.min(...fullRunsMs);
  const maxMs = Math.max(...fullRunsMs);
  const pass = errors === 0 && medianMs <= BASELINE_MEDIAN_MS * 1.5 && medianMs <= 100;

  return {
    case: "scorecard",
    claim: "buildPilotScorecard parallel legacy + flag-bound leader-confirmed scorecard runs within base legacy budget on 50k rows",
    datasetRows: input.evidence.length,
    workCount,
    errors,
    iterations,
    warmup,
    medianMs,
    minMs,
    maxMs,
    baselineMedianMs: BASELINE_MEDIAN_MS,
    baselineMinMs: BASELINE_MIN_MS,
    baselineMaxMs: BASELINE_MAX_MS,
    baselineAllRunsMs: [1516.3637499999995, 1520.05775, 1520.5601669999996, 1521.2902079999994, 1524.2490829999997, 1526.7385409999988, 1528.4940000000006],
    baseCommit: BASE_COMMIT,
    period: PERIOD,
    legacyContactOnly: {
      medianMs: legacyMedianMs,
      minMs: Math.min(...legacyRunsMs),
      maxMs: Math.max(...legacyRunsMs),
      allRunsMs: legacyRunsMs,
    },
    nonLegacyShareOfMedianPct: Number((((medianMs - legacyMedianMs) / medianMs) * 100).toFixed(1)),
    expectedCounts: expected,
    allRunsMs: fullRunsMs,
    pass,
    limiter:
      "Date.parse inside inRange full-evidence filter passes (4 weekly activity filters plus legacy flag filter) and candidate timestamp sort dominate remaining self time (confirmed by --cpu-prof run). " +
      "Per-group sorted candidate binary search removed the O(flags x contacts) nested scan. " +
      `Measured buildLegacyContact alone median ${legacyMedianMs.toFixed(2)} ms vs full buildPilotScorecard ${medianMs.toFixed(2)} ms (base median ${BASELINE_MEDIAN_MS.toFixed(2)} ms).`,
    uptimeSeconds: os.uptime(),
    cpuCount: os.cpus().length,
    loadAverage: os.loadavg(),
  };
}

const cases: Record<string, () => BenchCaseResult> = {
  scorecard: runScorecardCase,
};

const args = process.argv.slice(2);
const caseFlagIdx = args.findIndex((a) => a === "--case" || a.startsWith("--case="));
const selectedCase =
  caseFlagIdx >= 0 ? (args[caseFlagIdx].includes("=") ? args[caseFlagIdx].split("=")[1] : args[caseFlagIdx + 1]) : null;
const names = selectedCase ? [selectedCase] : Object.keys(cases);
let failed = false;
for (const name of names) {
  const fn = cases[name];
  if (!fn) {
    console.error(`Unknown perf case: ${name}`);
    process.exit(2);
  }
  const result = fn();
  console.log(JSON.stringify(result));
  if (!result.pass || result.errors > 0) failed = true;
}
if (failed) process.exitCode = 1;
