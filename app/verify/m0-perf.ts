import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { buildLegacyContact, buildPilotScorecard, type ScorecardInput } from "../src/lib/pilot/scorecard";
import type { Evidence, NewEvidence } from "../src/lib/care/types";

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

function commandOutput(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, { encoding: "utf8" }).trim();
  } catch {
    return "unavailable";
  }
}

function p95(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(0.95 * s.length) - 1)];
}

async function runConfirmServiceCase(): Promise<BenchCaseResult> {
  const tmpFile = path.join(os.tmpdir(), `m0-confirm-perf-${process.pid}.json`);
  process.env.DEMO_DATA_FILE = tmpFile;
  fs.rmSync(tmpFile, { force: true });

  try {
    const { DemoRepo, resetDemoDb } = await import("../src/lib/data/demo");
    const { confirmOutreachForFlag, setFollowUpStatus } = await import("../src/lib/care/service");
    resetDemoDb();
    const demo = new DemoRepo();
    const user = {
      id: "user-leader",
      email: "leader@example.org",
      role: "leader" as const,
      church_id: "church-demo",
      display_name: "Leader Demo",
      locale: "en",
    };

    const batchSize = 50;
    const totalPairs = 10;
    const fuIdsByBatch: string[][] = Array.from({ length: totalPairs }, () => []);
    const ciIdsByBatch: string[][] = Array.from({ length: totalPairs }, () => []);
    const now = Date.now();
    const items: NewEvidence[] = [];
    for (let pair = 0; pair < totalPairs; pair++) {
      for (let j = 0; j < batchSize; j++) {
        const tag = `${pair}-${j}`;
        items.push({
          kind: "follow_up",
          dedupeKey: `perf-confirm-fu:${tag}`,
          churchId: "church-demo",
          groupId: "group-demo",
          occurredAt: new Date(now - 3_600_000).toISOString(),
          source: { kind: "native", channel: "follow_up" },
          title: "Perf outreach follow-up",
          subject: "Perf Member",
          dueAt: new Date(now + 172_800_000).toISOString(),
          status: "open",
          contactedAt: null,
          completedAt: null,
          shareWithPastor: false,
          statusHistory: [],
        });
        items.push({
          kind: "checkin",
          dedupeKey: `perf-confirm-ci:${tag}`,
          churchId: "church-demo",
          groupId: "group-demo",
          occurredAt: new Date(now - 3_600_000).toISOString(),
          source: { kind: "native", channel: "checkin" },
          author: { role: "member", displayName: "Perf Member", shareWithLeader: true, shareWithPastor: false },
          answers: { walk: 3, prayer: 3, fellowship: 3, peace: 3 },
          note: null,
          themes: {},
          wantsContact: true,
          crisis: false,
        });
      }
    }
    await demo.appendEvidence(items);
    const byKey = new Map((await demo.listChurchEvidence("church-demo")).map((e) => [e.dedupeKey, e.id]));
    for (let pair = 0; pair < totalPairs; pair++) {
      for (let j = 0; j < batchSize; j++) {
        const tag = `${pair}-${j}`;
        const fuId = byKey.get(`perf-confirm-fu:${tag}`);
        const ciId = byKey.get(`perf-confirm-ci:${tag}`);
        if (!fuId || !ciId) throw new Error(`missing perf fixture row ${tag}`);
        fuIdsByBatch[pair].push(fuId);
        ciIdsByBatch[pair].push(ciId);
      }
    }

    const iterations = 7;
    const warmup = 3;
    let workCount = 0;
    let baselineWorkCount = 0;
    let errors = 0;
    let repeatCheckOk = false;
    const candRunsMs: number[] = [];
    const baseRunsMs: number[] = [];
    const singleCallMs: number[] = [];

    const runBaseline = async (ids: string[]) => {
      const t0 = performance.now();
      for (const id of ids) await setFollowUpStatus(id, "contacted", user, demo);
      return performance.now() - t0;
    };
    const runCandidate = async (ids: string[], collectSingle: boolean) => {
      const t0 = performance.now();
      for (const id of ids) {
        const c0 = performance.now();
        await confirmOutreachForFlag(user, id, demo);
        if (collectSingle) singleCallMs.push(performance.now() - c0);
      }
      return performance.now() - t0;
    };
    const verifyBaseline = async (ids: string[]) => {
      const stored = await demo.listChurchEvidence("church-demo");
      const found = new Map(stored.map((e) => [e.id, e]));
      let ok = 0;
      for (const id of ids) {
        const row = found.get(id);
        if (row && row.kind === "follow_up" && row.status === "contacted") ok++;
      }
      return ok;
    };
    const verifyCandidate = async (ids: string[]) => {
      const stored = await demo.listChurchEvidence("church-demo");
      const found = new Map(stored.map((e) => [e.id, e]));
      let ok = 0;
      for (const id of ids) {
        const row = found.get(id);
        if (row && (row.kind === "checkin" || row.kind === "follow_up") && row.outreachConfirmedAt) ok++;
      }
      return ok;
    };

    let profileCounts: Record<string, { calls: number; ms: number }> | null = null;
    for (let w = 0; w < warmup; w++) {
      const baselineFirst = w % 2 === 0;
      if (w === warmup - 1) {
        const counts: Record<string, { calls: number; ms: number }> = {};
        const wrap = <A extends unknown[], R>(obj: object, key: string, fn: (...args: A) => Promise<R>) => {
          counts[key] = { calls: 0, ms: 0 };
          return async (...args: A): Promise<R> => {
            const t0 = performance.now();
            try {
              return await fn(...args);
            } finally {
              counts[key].calls++;
              counts[key].ms += performance.now() - t0;
            }
          };
        };
        const origList = demo.listChurchEvidence.bind(demo);
        const origGetGroup = demo.getGroup.bind(demo);
        const origUpdateFu = demo.updateFollowUp.bind(demo);
        const origUpdateOutreach = demo.updateOutreachConfirmation.bind(demo);
        demo.listChurchEvidence = wrap(demo, "listChurchEvidence", origList);
        demo.getGroup = wrap(demo, "getGroup", origGetGroup);
        demo.updateFollowUp = wrap(demo, "updateFollowUp", origUpdateFu);
        demo.updateOutreachConfirmation = wrap(demo, "updateOutreachConfirmation", origUpdateOutreach);
        try {
          await runBaseline(fuIdsByBatch[w]);
          await runCandidate(ciIdsByBatch[w], false);
        } finally {
          demo.listChurchEvidence = origList;
          demo.getGroup = origGetGroup;
          demo.updateFollowUp = origUpdateFu;
          demo.updateOutreachConfirmation = origUpdateOutreach;
          profileCounts = counts;
        }
      } else if (baselineFirst) {
        await runBaseline(fuIdsByBatch[w]);
        await runCandidate(ciIdsByBatch[w], false);
      } else {
        await runCandidate(ciIdsByBatch[w], false);
        await runBaseline(fuIdsByBatch[w]);
      }
      if ((await verifyBaseline(fuIdsByBatch[w])) !== batchSize) errors++;
      if ((await verifyCandidate(ciIdsByBatch[w])) !== batchSize) errors++;
    }

    for (let i = warmup; i < warmup + iterations; i++) {
      let candMs = 0;
      let baseMs = 0;
      if (i % 2 === 0) {
        baseMs = await runBaseline(fuIdsByBatch[i]);
        candMs = await runCandidate(ciIdsByBatch[i], true);
      } else {
        candMs = await runCandidate(ciIdsByBatch[i], true);
        baseMs = await runBaseline(fuIdsByBatch[i]);
      }
      const candOk = await verifyCandidate(ciIdsByBatch[i]);
      const baseOk = await verifyBaseline(fuIdsByBatch[i]);
      if (candOk !== batchSize || baseOk !== batchSize) errors++;
      workCount += candOk;
      baselineWorkCount += baseOk;
      candRunsMs.push(candMs);
      baseRunsMs.push(baseMs);
    }

    const probeId = ciIdsByBatch[warmup][0];
    const beforeRepeat = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === probeId)!;
    const repeatRes = await confirmOutreachForFlag(user, probeId, demo);
    const afterRepeat = (await demo.listChurchEvidence("church-demo")).find((e) => e.id === probeId)!;
    repeatCheckOk =
      repeatRes.outreachConfirmedAt === beforeRepeat.outreachConfirmedAt &&
      JSON.stringify(beforeRepeat) === JSON.stringify(afterRepeat);
    if (!repeatCheckOk || workCount !== iterations * batchSize || baselineWorkCount !== iterations * batchSize) {
      errors++;
    }

    const medianMs = median(candRunsMs);
    const baselineMedianMs = median(baseRunsMs);
    const minMs = Math.min(...candRunsMs);
    const maxMs = Math.max(...candRunsMs);
    const ratio = medianMs / baselineMedianMs;
    const pass = errors === 0 && ratio <= 1.5;
    const prof = profileCounts as Record<string, { calls: number; ms: number }> | null;
    const fmt = (key: string, label: string) =>
      prof && prof[key] ? `${label} ${prof[key].ms.toFixed(2)} ms across ${prof[key].calls} calls` : `${label} not profiled`;

    return {
      case: "confirm-service",
      claim:
        "confirmOutreachForFlag on a 1,000-row DemoRepo persists 50 flag confirmations per batch within 1.5x median of baseline setFollowUpStatus batches",
      datasetRows: items.length,
      workCount,
      errors,
      iterations,
      warmup,
      medianMs,
      minMs,
      maxMs,
      baselineMedianMs,
      baselineMinMs: Math.min(...baseRunsMs),
      baselineMaxMs: Math.max(...baseRunsMs),
      p95Ms: p95(singleCallMs),
      p95Unit: "single confirmOutreachForFlag call (ms), over 350 calls across 7 measured batches",
      medianRatioToBaseline: Number(ratio.toFixed(4)),
      batchSize,
      candidateAllRunsMs: candRunsMs,
      baselineAllRunsMs: baseRunsMs,
      baselineWorkCount,
      repeatCallNoWriteCheckPassed: repeatCheckOk,
      limiterProfileWarmupBatch: profileCounts,
      pass,
      limiter:
        "DemoRepo save() serializes the whole JSON store with writeFileSync on every row write, which dominates both paths. " +
        `Profile warmup batch: ${fmt("updateFollowUp", "updateFollowUp")}; ${fmt("updateOutreachConfirmation", "updateOutreachConfirmation")}; ` +
        `${fmt("listChurchEvidence", "listChurchEvidence full-church scan")}; ${fmt("getGroup", "getGroup")}. ` +
        `Candidate adds projectForViewer plus an id lookup inside updateOutreachConfirmation; baseline adds statusHistory array allocation and ALLOWED_NEXT validation.`,
      uptimeSeconds: os.uptime(),
      shellUptime: commandOutput("uptime", []),
      cpuCount: os.cpus().length,
      sysctlHwNcpu: commandOutput("sysctl", ["-n", "hw.ncpu"]),
      loadAverage: os.loadavg(),
      nodeVersion: process.version,
    };
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

const cases: Record<string, () => BenchCaseResult | Promise<BenchCaseResult>> = {
  scorecard: runScorecardCase,
  "confirm-service": runConfirmServiceCase,
};

async function main() {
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
    const result = await fn();
    console.log(JSON.stringify(result));
    if (!result.pass || result.errors > 0) failed = true;
  }
  if (failed) process.exitCode = 1;
}

void main();
