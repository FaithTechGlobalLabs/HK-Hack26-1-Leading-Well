#!/usr/bin/env node
// Captures the Leading Well design surfaces for visual review and critic rounds.
// Usage: node verify/design-capture.mjs <outDir> [baseUrl]
// Scrolls each page top-to-bottom before the full-page shot so content-visibility
// sections are painted, then returns to the top.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const appDir = path.resolve(import.meta.dirname, "..");
const { chromium } = createRequire(path.join(appDir, "package.json"))("playwright");

const outDir = path.resolve(process.argv[2] ?? path.join(appDir, "verify/proofs/design-capture"));
const base = process.argv[3] ?? "http://127.0.0.1:3310";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();

async function settle(page) {
  await page.waitForLoadState("networkidle");
  // Chromium's full-page screenshot skips content-visibility:auto sections that are
  // offscreen, which shows the deferred ledgers as blank blocks. Capture-only override.
  await page.evaluate(() => {
    if (!document.getElementById("capture-paint-override")) {
      const style = document.createElement("style");
      style.id = "capture-paint-override";
      style.textContent =
        ".defer-render{content-visibility:visible !important;max-height:none !important;overflow:visible !important}";
      document.head.appendChild(style);
    }
  });
  for (let pass = 0; pass < 2; pass++) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= height; y += 500) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(35);
    }
    await page.waitForTimeout(180);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(100);
}

async function shot(page, name, fullPage = true) {
  await settle(page);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage });
  console.log(`shot ${name}`);
}

async function consent(page) {
  const accept = page.getByTestId("consent-accept");
  if (await accept.count()) {
    await accept.click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }
}

async function signIn(page, role) {
  await page.goto(`${base}/`);
  await page.getByTestId(role === "leader" ? "demo-leader" : "demo-pastor").click();
  await page.waitForURL(role === "leader" ? /\/leader$/ : /\/pastor\/care$/);
  await consent(page);
}

async function signOut(page) {
  await page.locator("header form button[type=submit]").click();
  await page.waitForURL(/\/$/);
}

async function newContext(locale, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addCookies([{ name: "locale", value: locale, url: base }]);
  const page = await context.newPage();
  return { context, page };
}

// Desktop, English
{
  const { context, page } = await newContext("en", 1280, 900);
  await page.goto(`${base}/`);
  await shot(page, "desktop-landing");
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await shot(page, "desktop-member-care");
  await page.goto(`${base}/s/demo`);
  await page.getByTestId("survey-intro").waitFor();
  await shot(page, "desktop-survey-intro");
  for (let i = 0; i < 5; i++) await page.getByTestId("survey-next").click();
  await page.waitForTimeout(150);
  await shot(page, "desktop-survey-step");

  await signIn(page, "leader");
  await page.getByTestId("group-card").first().waitFor();
  await shot(page, "desktop-leader-home");
  await page.goto(`${base}/assistant`);
  await page.getByTestId("care-assistant-page").waitFor();
  await shot(page, "desktop-assistant");
  await page.goto(`${base}/leader/care/group-demo`);
  await page.getByTestId("care-brief").waitFor();
  await shot(page, "desktop-leader-care");
  await page.goto(`${base}/leader/seasons/season-demo`);
  await page.getByTestId("needs-dashboard").waitFor();
  await shot(page, "desktop-leader-seasons");
  await signOut(page);

  await signIn(page, "pastor");
  await page.getByTestId("pastor-care-page").waitFor();
  await shot(page, "desktop-pastor-care");
  await page.goto(`${base}/pastor/care/group-demo`);
  await page.getByTestId("pastor-group-care").waitFor();
  await shot(page, "desktop-pastor-group-care");
  await page.goto(`${base}/pastor/hub`);
  await page.getByTestId("hub-page").waitFor();
  await shot(page, "desktop-pastor-hub");
  await page.goto(`${base}/pastor`);
  await page.getByTestId("catalog-table").waitFor();
  await shot(page, "desktop-pastor-catalog");
  await page.goto(`${base}/pastor/scorecard`);
  await page.getByTestId("pastor-scorecard-page").waitFor();
  await shot(page, "desktop-pastor-scorecard");
  await context.close();
}

// Mobile, English
{
  const { context, page } = await newContext("en", 390, 844);
  await page.goto(`${base}/`);
  await shot(page, "mobile-landing");
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await shot(page, "mobile-member-care");
  await page.goto(`${base}/s/demo`);
  await page.getByTestId("survey-intro").waitFor();
  await shot(page, "mobile-survey-intro");
  await signIn(page, "leader");
  await page.getByTestId("group-card").first().waitFor();
  await shot(page, "mobile-leader-home");
  await page.goto(`${base}/leader/care/group-demo`);
  await page.getByTestId("care-brief").waitFor();
  await shot(page, "mobile-leader-care");
  await signOut(page);
  await signIn(page, "pastor");
  await page.getByTestId("pastor-care-page").waitFor();
  await shot(page, "mobile-pastor-care");
  await page.goto(`${base}/pastor/hub`);
  await page.getByTestId("hub-page").waitFor();
  await shot(page, "mobile-pastor-hub");
  await context.close();
}

// 320px first viewport
{
  const { context, page } = await newContext("en", 320, 568);
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await settle(page);
  await page.screenshot({ path: path.join(outDir, "mobile-320-member-first-viewport.png") });
  console.log("shot mobile-320-member-first-viewport");
  await context.close();
}

// Desktop, Traditional Chinese
{
  const { context, page } = await newContext("zh-Hant", 1280, 900);
  await page.goto(`${base}/`);
  await shot(page, "zh-desktop-landing");
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await shot(page, "zh-desktop-member-care");
  await signIn(page, "leader");
  await page.goto(`${base}/leader/care/group-demo`);
  await page.getByTestId("care-brief").waitFor();
  await shot(page, "zh-desktop-leader-care");
  await signOut(page);
  await signIn(page, "pastor");
  await page.getByTestId("pastor-care-page").waitFor();
  await shot(page, "zh-desktop-pastor-care");
  await page.goto(`${base}/pastor/hub`);
  await page.getByTestId("hub-page").waitFor();
  await shot(page, "zh-desktop-pastor-hub");
  await context.close();
}

// Desktop dark mode (prefers-color-scheme: dark)
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" });
  await context.addCookies([{ name: "locale", value: "en", url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/`);
  await shot(page, "dark-desktop-landing");
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await shot(page, "dark-desktop-member-care");
  await page.goto(`${base}/s/demo`);
  await page.getByTestId("survey-intro").waitFor();
  await shot(page, "dark-desktop-survey-intro");
  await signIn(page, "leader");
  await page.getByTestId("group-card").first().waitFor();
  await shot(page, "dark-desktop-leader-home");
  await page.goto(`${base}/leader/care/group-demo`);
  await page.getByTestId("care-brief").waitFor();
  await shot(page, "dark-desktop-leader-care");
  await page.goto(`${base}/leader/seasons/season-demo`);
  await page.getByTestId("needs-dashboard").waitFor();
  await shot(page, "dark-desktop-leader-seasons");
  await signOut(page);
  await signIn(page, "pastor");
  await page.getByTestId("pastor-care-page").waitFor();
  await shot(page, "dark-desktop-pastor-care");
  await page.goto(`${base}/pastor/care/group-demo`);
  await page.getByTestId("pastor-group-care").waitFor();
  await shot(page, "dark-desktop-pastor-group-care");
  await page.goto(`${base}/pastor/hub`);
  await page.getByTestId("hub-page").waitFor();
  await shot(page, "dark-desktop-pastor-hub");
  await page.goto(`${base}/pastor`);
  await page.getByTestId("catalog-table").waitFor();
  await shot(page, "dark-desktop-pastor-catalog");
  await page.goto(`${base}/pastor/scorecard`);
  await page.getByTestId("pastor-scorecard-page").waitFor();
  await shot(page, "dark-desktop-pastor-scorecard");
  await context.close();
}

// Mobile dark member care
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await context.addCookies([{ name: "locale", value: "en", url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/care/demo-care`);
  await page.getByTestId("member-care-page").waitFor();
  await shot(page, "dark-mobile-member-care");
  await context.close();
}

await browser.close();
console.log(`done: ${outDir}`);
