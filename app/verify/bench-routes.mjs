#!/usr/bin/env node
// Whole-app route latency benchmark for the production server in demo mode.
// Usage: BASE=http://127.0.0.1:3200 ROUNDS=7 node verify/bench-routes.mjs
// Expects a running `next start` with a seeded demo store and accepted staff consent.
import fs from "node:fs";
import http from "node:http";
import zlib from "node:zlib";

const BASE = new URL(process.env.BASE ?? "http://127.0.0.1:3200");
const ROUNDS = Number(process.env.ROUNDS ?? 7);
const LEADER = "demo_user=user-leader";
const PASTOR = "demo_user=user-pastor";
const OPERATOR = "pilot_operator=operator@demo.local";

const ROUTES = [
  // Public / unauthenticated
  { name: "landing", path: "/", expect: [200], marker: ["demo-leader"] },
  { name: "privacy", path: "/privacy", expect: [200], marker: ["privacy-page"] },
  { name: "survey", path: "/s/demo", expect: [200], marker: ["survey-intro"] },
  { name: "member care 1", path: "/care/demo-care", expect: [200], marker: ["member-care-page"] },
  { name: "member care 2", path: "/care/demo-care-2", expect: [200], marker: ["member-care-page"] },
  { name: "resource template csv", path: "/pastor/template.csv", expect: [200], contentType: "text/csv", marker: ["external_id"] },
  { name: "connector template csv", path: "/api/care/template/care_notes", expect: [200], contentType: "text/csv", marker: ["occurred_at"] },
  { name: "connector template 404", path: "/api/care/template/not_a_connector", expect: [404] },
  { name: "health", path: "/api/health", expect: [200], contentType: "application/json", marker: ['"ok":true'] },
  { name: "onboarding redirect", path: "/onboarding", expect: [307], location: "/" },
  { name: "auth callback redirect", path: "/auth/callback", expect: [307], location: "/?error=auth" },
  { name: "leader unauth redirect", path: "/leader", expect: [307], location: "/" },
  { name: "pastor export unauth", path: "/api/pastor/scorecard/export", expect: [403] },
  // Leader
  { name: "leader home", path: "/leader", cookie: LEADER, expect: [200], marker: ["group-card"] },
  { name: "leader care", path: "/leader/care/group-demo", cookie: LEADER, expect: [200], marker: ["leader-care-brief"] },
  { name: "leader season", path: "/leader/seasons/season-demo", cookie: LEADER, expect: [200], marker: ["needs-dashboard"] },
  { name: "leader pilot survey", path: "/leader/pilot-survey", cookie: LEADER, expect: [200], marker: ["survey-locked", "survey-not-active", "leader-survey-form", "leader-survey-thanks"] },
  { name: "leader season unauth redirect", path: "/leader/seasons/season-demo", expect: [307], location: "/" },
  // Pastor
  { name: "pastor catalog", path: "/pastor", cookie: PASTOR, expect: [200], marker: ["catalog-table"] },
  { name: "pastor care home", path: "/pastor/care", cookie: PASTOR, expect: [200], marker: ["pastor-care-page"] },
  { name: "pastor care group", path: "/pastor/care/group-demo", cookie: PASTOR, expect: [200], marker: ["pastor-group-care"] },
  { name: "pastor hub", path: "/pastor/hub", cookie: PASTOR, expect: [200], marker: ["hub-page"] },
  { name: "pastor scorecard", path: "/pastor/scorecard", cookie: PASTOR, expect: [200], marker: ["pastor-scorecard-page"] },
  { name: "pastor resource", path: "/pastor/resources/bp-overview-old-testament-tanak", cookie: PASTOR, expect: [200], marker: ["TaNaK / Old Testament"] },
  { name: "pastor scorecard export", path: "/api/pastor/scorecard/export", cookie: PASTOR, expect: [200], contentType: "text/csv", minBytes: 20 },
  // Operator
  { name: "ops pilot", path: "/ops/pilot", cookie: OPERATOR, expect: [200], marker: ["ops-pilot-page"] },
  { name: "ops export", path: "/api/ops/pilot/export", cookie: OPERATOR, expect: [200], contentType: "text/csv", minBytes: 20 },
];

function request(route) {
  return new Promise((resolve) => {
    const start = performance.now();
    let firstByte = 0;
    const headers = { "accept-encoding": "gzip" };
    if (route.cookie) headers.cookie = route.cookie;
    const req = http.request(
      { hostname: BASE.hostname, port: BASE.port, path: route.path, method: "GET", headers, agent: false },
      (res) => {
        const chunks = [];
        let wireBytes = 0;
        res.on("data", (c) => {
          if (!firstByte) firstByte = performance.now();
          chunks.push(c);
          wireBytes += c.length;
        });
        res.on("end", () => {
          const total = performance.now() - start;
          let body = Buffer.concat(chunks);
          if (res.headers["content-encoding"] === "gzip") {
            try {
              body = zlib.gunzipSync(body);
            } catch {
              /* keep compressed bytes; marker check will fail */
            }
          }
          const text = body.toString("utf8");
          const problems = [];
          if (!route.expect.includes(res.statusCode)) problems.push(`status ${res.statusCode} (want ${route.expect.join("/")})`);
          if (route.location && !String(res.headers.location ?? "").includes(route.location)) {
            problems.push(`location ${res.headers.location} (want ${route.location})`);
          }
          if (route.contentType && !String(res.headers["content-type"] ?? "").includes(route.contentType)) {
            problems.push(`content-type ${res.headers["content-type"]}`);
          }
          if (route.marker && !route.marker.some((m) => text.includes(m))) problems.push("marker missing");
          if (route.minBytes && body.length < route.minBytes) problems.push(`body ${body.length}B < ${route.minBytes}B`);
          resolve({
            ttfb: firstByte ? firstByte - start : total,
            total,
            bytes: body.length,
            wireBytes,
            status: res.statusCode,
            problems,
          });
        });
      },
    );
    req.setTimeout(30_000, () => req.destroy(new Error("timeout")));
    req.on("error", (err) => resolve({ ttfb: null, total: performance.now() - start, bytes: 0, status: null, problems: [String(err.message ?? err)] }));
    req.end();
  });
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { n: sorted.length, median: +median.toFixed(2), min: +sorted[0].toFixed(2), max: +sorted.at(-1).toFixed(2) };
}

async function pass() {
  const out = [];
  for (const route of ROUTES) out.push({ route, ...(await request(route)) });
  return out;
}

const warmupProblems = (await pass()).flatMap((r) => r.problems.map((p) => `${r.route.name}: ${p}`));
if (warmupProblems.length) console.error("WARMUP PROBLEMS:\n" + warmupProblems.join("\n"));

const samples = new Map(ROUTES.map((r) => [r.name, []]));
const problems = [];
for (let round = 0; round < ROUNDS; round++) {
  // Rotate start position each round so no route always runs last.
  const order = [...ROUTES.slice(round), ...ROUTES.slice(0, round)];
  for (const route of order) {
    const r = await request(route);
    samples.get(route.name).push(r);
    for (const p of r.problems) problems.push(`round ${round + 1} ${route.name}: ${p}`);
  }
}

const summary = ROUTES.map((route) => {
  const rows = samples.get(route.name);
  const bytes = rows.map((r) => r.bytes);
  return {
    route: route.name,
    path: route.path,
    statuses: [...new Set(rows.map((r) => r.status))],
    totalMs: summarize(rows.map((r) => r.total)),
    ttfbMs: summarize(rows.filter((r) => r.ttfb != null).map((r) => r.ttfb)),
    medianBytes: summarize(bytes).median,
  };
});

const report = {
  base: BASE.href,
  rounds: ROUNDS,
  routes: ROUTES.length,
  requests: ROUTES.length * ROUNDS,
  problems,
  summary,
};
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
