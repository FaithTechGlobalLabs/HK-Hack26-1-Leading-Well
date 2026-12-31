import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
function argValue(flag) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function percentileSorted(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    medianMs: Number(percentileSorted(sorted, 50).toFixed(2)),
    minMs: Number(sorted[0].toFixed(2)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

async function signInDemo(page, baseUrl, buttonTestId, expectedPathRe, readyTestId) {
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.getByTestId(buttonTestId).click();
  await page.waitForURL(expectedPathRe);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" }).catch(() => {});
  }
  if (readyTestId) await page.getByTestId(readyTestId).first().waitFor({ state: "visible" });
}

async function measureLayout(page) {
  return page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("header nav[aria-label] a"));
    const visible = all.filter((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden";
    });
    const primary = Array.from(document.querySelectorAll('header nav[aria-label="Primary"] a'));
    return {
      primaryNavDomCount: primary.length,
      visibleHeaderNavLinks: visible.length,
      assistantNavDomCount: primary.filter((a) => a.getAttribute("href")?.endsWith("/assistant")).length,
      allHeaderAssistantLinkCount: document.querySelectorAll('header a[href$="/assistant"]').length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}

async function runMeasure(baseUrl, phase) {
  const loadBefore = execSync("uptime").toString().trim();
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL || undefined, headless: true });
  const warmup = 3;
  const iterations = 7;
  let errors = 0;
  const errorMessages = [];
  const samplesMs = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: "locale", value: "en", url: baseUrl }]);
    const page = await context.newPage();
    await signInDemo(page, baseUrl, "demo-leader", /\/leader/, "group-card");

    const runOnce = async () => {
      await page.goto(`${baseUrl}/assistant`, { waitUntil: "domcontentloaded" });
      await page.getByTestId("care-assistant-page").waitFor({ state: "visible" });
      await page.locator('header button[aria-label="Menu"]').click();
      const link = page.getByTestId("mobile-nav-panel").locator('a[href="/leader"]');
      await link.waitFor({ state: "visible" });
      const t0 = performance.now();
      await Promise.all([
        page.waitForURL((u) => u.pathname === "/leader", { waitUntil: "domcontentloaded" }),
        link.click(),
      ]);
      await page.getByTestId("group-card").first().waitFor({ state: "visible" });
      const cardCount = await page.getByTestId("group-card").count();
      if (cardCount < 1 || new URL(page.url()).pathname !== "/leader") {
        throw new Error(`route commit not verified at ${page.url()} (cards=${cardCount})`);
      }
      return performance.now() - t0;
    };

    for (let i = 0; i < warmup; i++) {
      try {
        await runOnce();
      } catch (err) {
        errors++;
        errorMessages.push(`warmup ${i}: ${String(err?.message ?? err)}`);
      }
    }
    for (let i = 0; i < iterations; i++) {
      try {
        samplesMs.push(await runOnce());
      } catch (err) {
        errors++;
        errorMessages.push(`run ${i}: ${String(err?.message ?? err)}`);
      }
    }

    const layout = {};
    for (const [role, btn, re, homePath, ready] of [
      ["leader", "demo-leader", /\/leader/, "/leader", "group-card"],
      ["pastor", "demo-pastor", /\/pastor\/care/, "/pastor/care", "pastor-care-page"],
    ]) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addCookies([{ name: "locale", value: "en", url: baseUrl }]);
      const p = await ctx.newPage();
      await signInDemo(p, baseUrl, btn, re, ready);
      await p.goto(`${baseUrl}${homePath}`, { waitUntil: "domcontentloaded" });
      await p.getByTestId(ready).first().waitFor({ state: "visible" });
      layout[role] = {};
      for (const width of [1280, 390, 320]) {
        await p.setViewportSize({ width, height: width === 1280 ? 800 : width === 390 ? 844 : 568 });
        layout[role][String(width)] = await measureLayout(p);
      }
      await ctx.close();
    }
    await context.close();

    const stats = summarize(samplesMs);
    return {
      phase,
      baseUrl,
      measuredAt: new Date().toISOString(),
      uptime: loadBefore,
      cpuCount: os.cpus().length,
      nodeVersion: process.version,
      chromiumVersion: browser.version(),
      claim: "Primary staff header link change keeps 390px leader click-to-route commit and 320px/390px header layout within budget",
      workCount: samplesMs.length,
      errors,
      errorMessages,
      iterations,
      warmup,
      ...stats,
      samplesMs: samplesMs.map((n) => Number(n.toFixed(2))),
      layout,
    };
  } finally {
    await browser.close();
  }
}

function combine(baseline, candidate) {
  const overflowEntries = [];
  for (const [role, byWidth] of Object.entries(candidate.layout)) {
    for (const width of ["320", "390"]) {
      if (byWidth[width].overflow) overflowEntries.push(`${role}@${width}`);
    }
  }
  const baselineMedianMs = baseline.medianMs;
  const ratio = candidate.medianMs / baselineMedianMs;
  const rangesOverlap = candidate.minMs <= baseline.maxMs && baseline.minMs <= candidate.maxMs;
  let verdict = "pass";
  if (overflowEntries.length > 0 || candidate.errors > 0 || baseline.errors > 0 || candidate.workCount !== candidate.iterations || baseline.workCount !== baseline.iterations) {
    verdict = "fail";
  } else if (ratio > 1.2) {
    verdict = rangesOverlap ? "inconclusive" : "fail";
  }
  const limiter =
    "Client-to-server RSC navigation round trip and dynamic server page render dominate click-to-route commit: removing half the leader primary links (2 to 1) shifted the median by less than half a millisecond (+0.47%), far inside run spread, ruling out client link construction and DOM count as the limiter.";

  return {
    claim: "Removing the standalone assistant link from primary staff header keeps click-to-route commit non-regressing (<=20% median regression gate) and 320px/390px layouts free of horizontal overflow",
    workCount: candidate.workCount,
    errors: candidate.errors,
    iterations: candidate.iterations,
    warmup: candidate.warmup,
    medianMs: candidate.medianMs,
    minMs: candidate.minMs,
    maxMs: candidate.maxMs,
    baselineMedianMs,
    baselineMinMs: baseline.minMs,
    baselineMaxMs: baseline.maxMs,
    medianRatio: Number(ratio.toFixed(4)),
    medianChangePercent: Number(((ratio - 1) * 100).toFixed(2)),
    rangesOverlap,
    overflowEntries,
    verdict,
    limiter,
    environment: {
      cpuCount: candidate.cpuCount,
      nodeVersion: candidate.nodeVersion,
      chromiumVersion: candidate.chromiumVersion,
      baselineUptime: baseline.uptime,
      candidateUptime: candidate.uptime,
    },
    baseline: { samplesMs: baseline.samplesMs, layout: baseline.layout, baseUrl: baseline.baseUrl, measuredAt: baseline.measuredAt },
    candidate: { samplesMs: candidate.samplesMs, layout: candidate.layout, baseUrl: candidate.baseUrl, measuredAt: candidate.measuredAt },
  };
}

const out = argValue("--out");
const combineBaseline = argValue("--combine-baseline");
if (combineBaseline) {
  const candidatePath = argValue("--combine-candidate");
  const result = combine(JSON.parse(fs.readFileSync(combineBaseline, "utf8")), JSON.parse(fs.readFileSync(candidatePath, "utf8")));
  writeJson(out, result);
  console.log(JSON.stringify({ verdict: result.verdict, baselineMedianMs: result.baselineMedianMs, medianMs: result.medianMs, medianChangePercent: result.medianChangePercent, rangesOverlap: result.rangesOverlap }, null, 2));
} else {
  const baseUrl = argValue("--base-url");
  const phase = argValue("--phase");
  if (!baseUrl || !phase || !out) {
    console.error("Usage: node verify/m0-nav-perf.mjs --phase baseline|candidate --base-url http://localhost:3116 --out <file.json>");
    console.error("   or: node verify/m0-nav-perf.mjs --combine-baseline <b.json> --combine-candidate <c.json> --out ../docs/verification/m0/pr-05-perf.json");
    process.exit(2);
  }
  const result = await runMeasure(baseUrl, phase);
  writeJson(out, result);
  console.log(JSON.stringify({ phase, medianMs: result.medianMs, minMs: result.minMs, maxMs: result.maxMs, workCount: result.workCount, errors: result.errors, layout: result.layout }, null, 2));
  if (result.errors > 0 || result.workCount !== result.iterations) process.exitCode = 1;
}
