#!/usr/bin/env node
// Playwright CLI for driving a running Leading Well verification instance.
//
//   node drive.mjs [global options] <command> [argument]
//   node drive.mjs [global options] batch [--keep-going] < steps.txt
//
// A single command runs in a fresh browser context restored from saved cookies and the last URL.
// `batch` runs one command per line in ONE page session (use it whenever a journey fills and
// submits forms or clicks through several screens). Lines starting with # are ignored.
// Commands are the same in both modes:
//   goto <path>
//   click   [locator] [--optional]
//   fill    [locator] --value <text>
//   select  [locator] --value <value>
//   upload  [locator] --path <file>          set files on a file input
//   check   [locator] [--optional]        uncheck [locator] [--optional]
//   press   [locator] --key <key>
//   wait    [locator] [--count <n>]   |   wait --url <regex>
//   count   [locator]                 |   text [locator] [--all]
//   attr    [locator] --name <attr>   |   url
//   body    [--full]
//   screenshot --path <file> [--no-fullpage]
//   aria    [--path <file>]
//   cookies | reset
//
// Global options:
//   --base <url>       default http://127.0.0.1:3310 or $VERIFY_BASE
//   --state <file>     cookie/storage state, default $VERIFY_RUN_DIR/browser-state.json
//   --locale <tag>     browser locale, default en-GB (use zh-HK for Traditional Chinese)
//   --viewport <WxH>   default 1280x900
//   --timeout <ms>     default 15000
//   --fresh            ignore saved cookies and last URL
//
// Locator flags: --testid <id> | --role <role> [--name <text>] [--exact] | --text <text> [--exact]
//                | --selector <css>;  --nth <n> (default 0)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "../../../../app");
const { chromium } = createRequire(path.join(appDir, "package.json"))("playwright");

const BOOLEAN_FLAGS = new Set(["optional", "no-fullpage", "fresh", "full", "help", "exact", "all", "keep-going"]);
const HELP = `usage: node drive.mjs [global options] <command> [args]
       node drive.mjs [global options] batch [--keep-going] < steps.txt
commands: goto, click, fill, select, upload, check, uncheck, press, wait, count, text, attr, url, body, screenshot, aria, cookies, reset
options: --base, --state, --locale, --viewport, --timeout, --fresh; locators: --testid, --role/--name/--exact, --text/--exact, --selector, --nth, --optional
see the header of this script for details`;

function parseTokens(tokens, baseFlags = {}) {
  const flags = { ...baseFlags };
  const positional = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "--") {
      positional.push(...tokens.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      if (eq !== -1) {
        flags[token.slice(2, eq)] = token.slice(eq + 1);
        continue;
      }
      const key = token.slice(2);
      if (BOOLEAN_FLAGS.has(key)) {
        flags[key] = true;
        continue;
      }
      const value = tokens[i + 1];
      if (value === undefined) throw new Error(`missing value for --${key}`);
      flags[key] = value;
      i++;
    } else {
      positional.push(token);
    }
  }
  return { flags, positional };
}

function tokenize(line) {
  const tokens = [];
  let cur = "";
  let quote = null;
  let started = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < line.length) {
        const next = line[++i];
        cur += next === "n" ? "\n" : next === "t" ? "\t" : next;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (started || cur) {
        tokens.push(cur);
        cur = "";
        started = false;
      }
      continue;
    }
    cur += ch;
  }
  if (quote) throw new Error(`unterminated quote in: ${line}`);
  if (started || cur) tokens.push(cur);
  return tokens;
}

const argv = process.argv.slice(2);
let globals;
let batchMode = false;
let inline = null;
try {
  globals = parseTokens(argv);
  const first = globals.positional[0];
  if (globals.flags.help || first === "help" || !first) {
    console.log(HELP);
    process.exit(first === "help" || globals.flags.help ? 0 : 2);
  }
  if (first === "batch") {
    batchMode = true;
  } else {
    inline = { flags: globals.flags, positional: globals.positional };
  }
} catch (error) {
  console.error(`drive: ${error.message}`);
  process.exit(2);
}

const base = globals.flags.base ?? process.env.VERIFY_BASE ?? "http://127.0.0.1:3310";
const runDir = process.env.VERIFY_RUN_DIR ?? "/tmp/leading-well-verify";
const statePath = globals.flags.state ?? path.join(runDir, "browser-state.json");
const lastUrlPath = path.join(path.dirname(statePath), `${path.basename(statePath)}.url`);
const [vw, vh] = (globals.flags.viewport ?? "1280x900").split("x").map(Number);
const locale = globals.flags.locale ?? "en-GB";
const timeout = Number(globals.flags.timeout ?? 15000);
const fresh = Boolean(globals.flags.fresh);

if (inline && inline.positional[0] === "reset") {
  rmSync(statePath, { force: true });
  rmSync(lastUrlPath, { force: true });
  console.log(`cleared browser state: ${statePath}`);
  process.exit(0);
}

let step = { flags: globals.flags, positional: [] };

function stepFlag(name) {
  return step.flags[name];
}

function baseLocator(page) {
  const flags = step.flags;
  if (flags.testid !== undefined) return page.getByTestId(flags.testid);
  if (flags.selector !== undefined) return page.locator(flags.selector);
  if (flags.role !== undefined) {
    if (flags.name !== undefined) return page.getByRole(flags.role, { name: flags.name, exact: Boolean(flags.exact) });
    return page.getByRole(flags.role);
  }
  if (flags.text !== undefined) return page.getByText(flags.text, { exact: Boolean(flags.exact) });
  throw new Error("give a locator: --testid, --role [--name], --text or --selector");
}

function one(page) {
  return baseLocator(page).nth(Number(stepFlag("nth") ?? 0));
}

function need(flag, commandName) {
  const value = stepFlag(flag);
  if (value === undefined) throw new Error(`${commandName} needs --${flag}`);
  return value;
}

let persist = () => {};

async function run(page, context) {
  const flags = step.flags;
  const positional = step.positional;
  const command = positional[0];
  switch (command) {
    case "goto": {
      const targetPath = positional[1];
      if (!targetPath) throw new Error("goto needs a path, e.g. goto /care/demo-care");
      const url = /^https?:/.test(targetPath) ? targetPath : new URL(targetPath, base).href;
      await page.goto(url, { waitUntil: "load" });
      return;
    }
    case "click": {
      const loc = one(page);
      if (flags.optional && (await loc.count()) === 0) {
        console.log("absent (optional skip)");
        return;
      }
      await loc.waitFor({ state: "visible", timeout });
      await loc.click();
      return;
    }
    case "fill": {
      const value = need("value", "fill");
      const loc = one(page);
      await loc.waitFor({ state: "visible", timeout });
      await loc.fill(value);
      return;
    }
    case "select": {
      const value = need("value", "select");
      const loc = one(page);
      await loc.waitFor({ state: "visible", timeout });
      await loc.selectOption(value);
      return;
    }
    case "upload": {
      const file = need("path", "upload");
      const loc = one(page);
      await loc.setInputFiles(file, { timeout });
      return;
    }
    case "check":
    case "uncheck": {
      const loc = one(page);
      if (flags.optional && (await loc.count()) === 0) {
        console.log("absent (optional skip)");
        return;
      }
      await loc.waitFor({ state: "visible", timeout });
      await loc[command]();
      return;
    }
    case "press": {
      const key = need("key", "press");
      const hasLocator = ["testid", "selector", "role", "text"].some((k) => flags[k] !== undefined);
      if (hasLocator) await one(page).press(key);
      else await page.keyboard.press(key);
      return;
    }
    case "wait": {
      if (flags.url !== undefined) {
        await page.waitForURL(new RegExp(flags.url), { timeout });
        return;
      }
      const loc = baseLocator(page);
      if (flags.count !== undefined) {
        const want = Number(flags.count);
        const deadline = Date.now() + timeout;
        while ((await loc.count()) !== want) {
          if (Date.now() > deadline) throw new Error(`timed out waiting for count ${want} (now ${await loc.count()})`);
          await page.waitForTimeout(150);
        }
        return;
      }
      await loc.nth(Number(flags.nth ?? 0)).waitFor({ state: "visible", timeout });
      return;
    }
    case "count":
      console.log(await baseLocator(page).count());
      return;
    case "text": {
      // `.defer-render` lists use `content-visibility: auto`, so offscreen rows have an empty
      // innerText. Scroll them into view, then fall back to textContent while they are deferred.
      const readText = async (item) => {
        await item.scrollIntoViewIfNeeded({ timeout }).catch(() => {});
        const visible = (await item.innerText({ timeout })).trim();
        if (visible) return visible;
        const content = await item.textContent({ timeout }).catch(() => "");
        return (content ?? "").replace(/\s+/g, " ").trim();
      };
      const loc = baseLocator(page);
      if (flags.all) {
        const values = [];
        const n = await loc.count();
        for (let i = 0; i < n; i++) values.push(await readText(loc.nth(i)));
        console.log(values.join("\n"));
      } else {
        console.log(await readText(loc.nth(Number(flags.nth ?? 0))));
      }
      return;
    }
    case "attr": {
      const name = need("name", "attr");
      console.log(await one(page).getAttribute(name, { timeout }));
      return;
    }
    case "url":
      console.log(page.url());
      return;
    case "body": {
      const text = (await page.locator("body").innerText({ timeout })).trim();
      console.log(flags.full ? text : text.slice(0, 6000));
      return;
    }
    case "screenshot": {
      const file = need("path", "screenshot");
      mkdirSync(path.dirname(file), { recursive: true });
      await page.screenshot({ path: file, fullPage: !flags["no-fullpage"] });
      console.log(`screenshot: ${file}`);
      return;
    }
    case "aria": {
      const snapshot = await page.locator("body").ariaSnapshot();
      if (flags.path) {
        mkdirSync(path.dirname(flags.path), { recursive: true });
        writeFileSync(flags.path, snapshot);
        console.log(`aria snapshot: ${flags.path}`);
      }
      console.log(snapshot);
      return;
    }
    case "cookies":
      console.log(JSON.stringify(await context.cookies(), null, 2));
      return;
    case "reset":
      rmSync(lastUrlPath, { force: true });
      await context.clearCookies();
      console.log("cleared cookies and last URL");
      return;
    default:
      throw new Error(`unknown command '${command}'. ${HELP}`);
  }
}

const browser = await chromium.launch({ headless: true });
let exitCode = 0;
try {
  const context = await browser.newContext({
    baseURL: base,
    viewport: { width: vw || 1280, height: vh || 900 },
    locale,
    ...(existsSync(statePath) && !fresh ? { storageState: statePath } : {}),
  });
  const page = await context.newPage();
  persist = () => {
    const url = page.url();
    if (/^https?:/.test(url)) writeFileSync(lastUrlPath, url);
  };

  const savedUrl = !fresh && existsSync(lastUrlPath) ? readFileSync(lastUrlPath, "utf8").trim() : "";

  if (batchMode) {
    const lines = readFileSync(0, "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));
    if (!savedUrl || lines[0]?.startsWith("goto ")) {
      // no implicit restore when the batch navigates first or there is no saved URL
    } else {
      await page.goto(savedUrl, { waitUntil: "load" });
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      console.log(`[${i + 1}] ${line}`);
      try {
        const parsed = parseTokens(tokenize(line), globals.flags);
        step = { flags: parsed.flags, positional: parsed.positional };
        await run(page, context);
        if (step.positional[0] !== "reset") persist();
        if (step.positional[0] !== "url") console.log(`    URL: ${page.url()}`);
      } catch (error) {
        console.error(`    FAILED: ${error?.message ?? error}`);
        console.error(`    URL: ${page.url()}`);
        exitCode = 1;
        if (!globals.flags["keep-going"]) break;
      }
    }
  } else {
    if (inline.positional[0] !== "goto" && savedUrl) {
      await page.goto(savedUrl, { waitUntil: "load" }).catch(() => {});
    }
    step = inline;
    try {
      await run(page, context);
      persist();
      console.log(`URL: ${page.url()}`);
    } catch (error) {
      console.error(`drive: ${inline.positional[0]} failed: ${error?.message ?? error}`);
      console.error(`URL: ${page.url()}`);
      exitCode = 1;
    }
  }

  mkdirSync(path.dirname(statePath), { recursive: true });
  await context.storageState({ path: statePath }).catch(() => {});
} finally {
  await browser.close();
}
process.exit(exitCode);
