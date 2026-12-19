/**
 * Formal verification for the survey PII scrubber.
 *
 * Property (one sentence): for every free-text answer that contains exactly one contact
 * identifier, `scrubPII` removes that identifier — its normalized form and its full digit
 * sequence must not survive in the output.
 *
 * Scope: contact identifiers of the shapes the app claims to scrub — email, Hong Kong phone,
 * international phone, HKID and messenger handles — across the formats, prefixes and contexts
 * listed below. This is a finite, exhaustive enumeration over that grammar, not natural prose.
 * Personal names are deliberately out of scope: they are open-ended, so no pattern check can
 * prove their removal. See the generated skill for the name gaps found so far.
 *
 * The check runs the real `scrubPII` from src/lib/engine/pii.ts. No model of the function.
 *
 * Run from `app/`:
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --write-baseline verify/pii-scrub-baseline.json
 *
 * Exit codes: 0 = no leak (or, with --baseline, no regression); 1 = leak or regression; 2 = bad usage.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { scrubPII } from "../src/lib/engine/pii.ts";

type Kind = "email" | "digits" | "handle";

interface Case {
  /** Stable finding key, e.g. "hk-phone:dot:none". One key groups all contexts. */
  key: string;
  /** Stable per-case id, used only in the verbose counterexample list. */
  id: string;
  /** Free text handed to scrubPII. */
  text: string;
  /** The identifier as typed, without surrounding prose. */
  raw: string;
  kind: Kind;
}

interface KeyResult {
  key: string;
  failing: number;
  total: number;
  example: Case | null;
}

interface Baseline {
  property: string;
  cases: number;
  findings: { key: string; failing: number; total: number }[];
}

// ---------- normalisation ----------

/** Map full-width ASCII (U+FF01..U+FF5E) and the ideographic space to ASCII. */
const toAscii = (s: string): string =>
  s
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, " ");

/** Normal form used for "does the identifier survive?" — width-folded and case-folded. */
const norm = (s: string): string => toAscii(s).toLowerCase();

/** Every ASCII digit in the string, in order, ignoring separators and letters. */
const digitsOf = (s: string): string => toAscii(s).replace(/\D/g, "");

/** Map printable ASCII to full-width, used to cover IME-typed (zenkaku) input. */
const toFullWidth = (s: string): string =>
  s.replace(/[!-~]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0)).replace(/ /g, "　");

/** Does the output still carry the identifier? */
function leaks(c: Case, out: string): boolean {
  if (c.kind === "digits") {
    if (norm(out).includes(norm(c.raw))) return true;
    const want = digitsOf(c.raw);
    // A digit run shorter than 7 is too weak to call a surviving identifier.
    return want.length >= 7 && digitsOf(out).includes(want);
  }
  // Emails and handles: the identifier as typed must not survive, width- and case-folded.
  return norm(out).includes(norm(c.raw));
}

// ---------- case grammar ----------

type Render = (value: string) => string;

const CONTEXTS: { key: string; render: (value: string) => string }[] = [
  { key: "bare", render: (v) => v },
  { key: "call", render: (v) => `call ${v}` },
  { key: "tel", render: (v) => `Tel: ${v}` },
  { key: "zh-phone", render: (v) => `電話：${v}` },
  { key: "whatsapp", render: (v) => `WhatsApp ${v}` },
  { key: "zh-call", render: (v) => `打 ${v}` },
];

/** Hong Kong mobile numbers: 8 digits starting 2-9. */
const PHONE_NUMBERS = ["91234567", "61234567", "29876543", "51234567"];

const PHONE_FORMATS: { key: string; render: Render }[] = [
  { key: "bare", render: (d) => d },
  { key: "space", render: (d) => `${d.slice(0, 4)} ${d.slice(4)}` },
  { key: "dash", render: (d) => `${d.slice(0, 4)}-${d.slice(4)}` },
  { key: "dot", render: (d) => `${d.slice(0, 4)}.${d.slice(4)}` },
  { key: "slash", render: (d) => `${d.slice(0, 4)}/${d.slice(4)}` },
  { key: "paren-space", render: (d) => `(${d.slice(0, 4)}) ${d.slice(4)}` },
  { key: "paren-tight", render: (d) => `(${d.slice(0, 4)})${d.slice(4)}` },
  { key: "fullwidth", render: (d) => toFullWidth(d) },
  { key: "fullwidth-space", render: (d) => `${toFullWidth(d.slice(0, 4))}　${toFullWidth(d.slice(4))}` },
];

const PHONE_PREFIXES: { key: string; render: Render }[] = [
  { key: "none", render: (d) => d },
  { key: "plus852-space", render: (d) => `+852 ${d}` },
  { key: "plus852-dash", render: (d) => `+852-${d}` },
  { key: "plus852-tight", render: (d) => `+852${d}` },
  { key: "852-space", render: (d) => `852 ${d}` },
  { key: "paren852-space", render: (d) => `(852) ${d}` },
];

interface Hkid {
  letters: string;
  digits: string;
  check: string;
}

const HKIDS: Hkid[] = [
  { letters: "A", digits: "123456", check: "7" },
  { letters: "AB", digits: "987654", check: "A" },
  { letters: "B", digits: "456789", check: "3" },
];

const HKID_FORMATS: { key: string; render: (id: Hkid) => string }[] = [
  { key: "paren", render: (i) => `${i.letters}${i.digits}(${i.check})` },
  { key: "bare-check", render: (i) => `${i.letters}${i.digits}${i.check}` },
  { key: "space-letter", render: (i) => `${i.letters} ${i.digits}(${i.check})` },
  { key: "dash-letter", render: (i) => `${i.letters}-${i.digits}-(${i.check})` },
  { key: "dash-all", render: (i) => `${i.letters}-${i.digits}-${i.check}` },
  { key: "lowercase", render: (i) => `${i.letters.toLowerCase()}${i.digits}(${i.check})` },
  { key: "space-in-parens", render: (i) => `${i.letters}${i.digits}( ${i.check} )` },
  { key: "fullwidth", render: (i) => toFullWidth(`${i.letters}${i.digits}(${i.check})`) },
];

const HKID_CONTEXTS: { key: string; render: (value: string) => string }[] = [
  { key: "bare", render: (v) => v },
  { key: "hkid", render: (v) => `HKID ${v}` },
  { key: "zh-id", render: (v) => `身份證：${v}` },
  { key: "id", render: (v) => `ID: ${v}` },
];

const EMAILS: { key: string; raw: string }[] = [
  { key: "plain", raw: "john.doe@gmail.com" },
  { key: "plus", raw: "john.doe+church@example.org.hk" },
  { key: "subdomain", raw: "a.chan@mail.church.org" },
  { key: "dash", raw: "mary-wong@yahoo.com.hk" },
  { key: "uppercase", raw: "JOHN.DOE@GMAIL.COM" },
  { key: "underscore", raw: "peter_chan_88@hotmail.com" },
  { key: "fullwidth-local", raw: `${toFullWidth("91234567")}@example.com` },
];

const EMAIL_CONTEXTS: { key: string; render: (value: string) => string }[] = [
  { key: "bare", render: (v) => v },
  { key: "email", render: (v) => `email ${v}` },
  { key: "email-colon", render: (v) => `Email: ${v}` },
  { key: "zh-email", render: (v) => `電郵：${v}` },
  { key: "contact", render: (v) => `contact ${v}` },
];

const INTL_PHONES: { key: string; raw: string }[] = [
  { key: "uk", raw: "+44 20 7946 0958" },
  { key: "us-parens", raw: "+1 (415) 555-0132" },
  { key: "au", raw: "+61 2 9876 5432" },
  { key: "cn", raw: "+86 138 0013 8000" },
  { key: "hk", raw: "+852 6123 4567" },
];

const HANDLES: { key: string; raw: string }[] = [
  { key: "wa-me-number", raw: "wa.me/85291234567" },
  { key: "wa-me-local", raw: "wa.me/91234567" },
  { key: "wa-me-https", raw: "https://wa.me/85291234567" },
  { key: "telegram", raw: "t.me/johnchan" },
  { key: "telegram-https", raw: "https://t.me/johnchan" },
  { key: "instagram", raw: "instagram.com/john.chan" },
  { key: "instagram-www", raw: "www.instagram.com/john.chan_88" },
  { key: "facebook", raw: "facebook.com/john.chan.7" },
  { key: "messenger", raw: "m.me/johnchan" },
];

const HANDLE_CONTEXTS: { key: string; render: (value: string) => string }[] = [
  { key: "bare", render: (v) => v },
  { key: "message", render: (v) => `message me at ${v}` },
  { key: "whatsapp", render: (v) => `WhatsApp ${v}` },
  { key: "ig", render: (v) => `IG: ${v}` },
];

/** The handle path without protocol or www, so the check survives either wrapper. */
const handlePath = (raw: string): string => raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "");

function buildCases(): Case[] {
  const cases: Case[] = [];

  // Hong Kong phones: number x format x prefix x context.
  for (const number of PHONE_NUMBERS) {
    for (const format of PHONE_FORMATS) {
      for (const prefix of PHONE_PREFIXES) {
        for (const context of CONTEXTS) {
          const raw = prefix.render(format.render(number));
          cases.push({
            key: `hk-phone:${format.key}:${prefix.key}`,
            id: `hk-phone/${format.key}/${prefix.key}/${number}/${context.key}`,
            text: context.render(raw),
            raw,
            kind: "digits",
          });
        }
      }
    }
  }

  // HKIDs: identity x format x context.
  for (const hkid of HKIDS) {
    for (const format of HKID_FORMATS) {
      for (const context of HKID_CONTEXTS) {
        const raw = format.render(hkid);
        cases.push({
          key: `hkid:${format.key}`,
          id: `hkid/${format.key}/${hkid.letters}${hkid.digits}/${context.key}`,
          text: context.render(raw),
          raw,
          kind: "digits",
        });
      }
    }
  }

  // Emails: address x context.
  for (const email of EMAILS) {
    for (const context of EMAIL_CONTEXTS) {
      cases.push({
        key: `email:${email.key}`,
        id: `email/${email.key}/${context.key}`,
        text: context.render(email.raw),
        raw: email.raw,
        kind: "email",
      });
    }
  }

  // International phones: number x context.
  for (const phone of INTL_PHONES) {
    for (const context of CONTEXTS) {
      cases.push({
        key: `intl-phone:${phone.key}`,
        id: `intl-phone/${phone.key}/${context.key}`,
        text: context.render(phone.raw),
        raw: phone.raw,
        kind: "digits",
      });
    }
  }

  // Messenger handles: handle x context.
  for (const handle of HANDLES) {
    for (const context of HANDLE_CONTEXTS) {
      cases.push({
        key: `handle:${handle.key}`,
        id: `handle/${handle.key}/${context.key}`,
        text: context.render(handle.raw),
        raw: handlePath(handle.raw),
        kind: "handle",
      });
    }
  }

  return cases;
}

// ---------- run ----------

const PROPERTY =
  "For every generated free-text answer with one contact identifier (email, HK/international phone, HKID, messenger handle), scrubPII removes its normalized form and full digit sequence.";

function evaluate(cases: Case[]): KeyResult[] {
  const byKey = new Map<string, KeyResult>();
  for (const c of cases) {
    const entry = byKey.get(c.key) ?? { key: c.key, failing: 0, total: 0, example: null };
    entry.total += 1;
    const out = scrubPII(c.text).text;
    if (leaks(c, out)) {
      entry.failing += 1;
      if (!entry.example) entry.example = c;
    }
    byKey.set(c.key, entry);
  }
  return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function printFindings(results: KeyResult[]): void {
  for (const r of results) {
    if (!r.failing) continue;
    console.log(`FAIL ${r.key}  ${r.failing}/${r.total} cases leak`);
    if (r.example) {
      const out = scrubPII(r.example.text).text;
      console.log(`  e.g. ${JSON.stringify(r.example.text)} -> ${JSON.stringify(out)}`);
    }
  }
}

function parseArgs(argv: string[]): { mode: "run"; baselinePath: string | null; writePath: string | null } | { mode: "error"; message: string } {
  let baselinePath: string | null = null;
  let writePath: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--baseline") {
      baselinePath = argv[++i] ?? null;
      if (!baselinePath) return { mode: "error", message: "--baseline needs a path" };
    } else if (arg === "--write-baseline") {
      writePath = argv[++i] ?? null;
      if (!writePath) return { mode: "error", message: "--write-baseline needs a path" };
    } else if (arg === "--help" || arg === "-h") {
      return {
        mode: "error",
        message:
          "usage: node verify/pii-scrub.ts [--baseline <path>] [--write-baseline <path>]\n" +
          "  no flags        run every case and fail on any leak\n" +
          "  --baseline      compare with a recorded finding set (fails only on new leaks)\n" +
          "  --write-baseline record the current finding set after reviewing it",
      };
    } else {
      return { mode: "error", message: `unknown argument: ${arg}` };
    }
  }
  return { mode: "run", baselinePath, writePath };
}

function main(): number {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.mode === "error") {
    console.error(parsed.message);
    return 2;
  }

  const cases = buildCases();
  const results = evaluate(cases);
  const failingKeys = results.filter((r) => r.failing > 0);
  const failingCases = results.reduce((sum, r) => sum + r.failing, 0);

  if (parsed.writePath) {
    const baseline: Baseline = {
      property: PROPERTY,
      cases: cases.length,
      findings: failingKeys.map(({ key, failing, total }) => ({ key, failing, total })),
    };
    writeFileSync(parsed.writePath, `${JSON.stringify(baseline, null, 2)}\n`, "utf8");
    console.log(`Wrote ${failingKeys.length} finding keys (${failingCases}/${cases.length} cases) to ${parsed.writePath}`);
    return 0;
  }

  if (parsed.baselinePath) {
    let baseline: Baseline;
    try {
      baseline = JSON.parse(readFileSync(parsed.baselinePath, "utf8")) as Baseline;
    } catch (e) {
      console.error(`Cannot read baseline ${parsed.baselinePath}: ${e instanceof Error ? e.message : e}`);
      return 2;
    }
    if (baseline.cases !== cases.length) {
      console.error(
        `STALE baseline: it covers ${baseline.cases} cases, the generator now builds ${cases.length}. ` +
          `Review the new coverage, then rerun with --write-baseline ${parsed.baselinePath}.`,
      );
      return 1;
    }

    const recorded = new Map(baseline.findings.map((f) => [f.key, f]));
    const current = new Map(failingKeys.map((r) => [r.key, r]));
    const regressions: KeyResult[] = [];
    const improvements: string[] = [];
    let recordedFailingCases = 0;

    for (const record of baseline.findings) recordedFailingCases += record.failing;

    for (const r of failingKeys) {
      const before = recorded.get(r.key);
      if (!before) regressions.push(r);
      else if (r.failing > before.failing) regressions.push(r);
      else if (r.failing < before.failing) improvements.push(`${r.key} (${before.failing} -> ${r.failing} cases)`);
    }
    for (const record of baseline.findings) {
      if (!current.has(record.key) && record.failing > 0) improvements.push(`${record.key} (cleared)`);
    }

    if (regressions.length) {
      console.error(`REGRESSION: ${regressions.length} finding key(s) leak more than the recorded baseline.`);
      printFindings(regressions);
      return 1;
    }

    console.log(
      `Baseline holds: ${failingKeys.length} known finding keys, ${failingCases}/${cases.length} cases leak ` +
        `(recorded ${recordedFailingCases}). No new leaks.`,
    );
    if (improvements.length) {
      console.log(`Improved since the baseline: ${improvements.join(", ")}.`);
      console.log(`Update the baseline only after confirming: --write-baseline ${parsed.baselinePath}`);
    }
    return 0;
  }

  console.log(`PII scrub verification — ${cases.length} cases across ${results.length} finding keys`);
  printFindings(results);
  console.log(
    failingCases === 0
      ? `PASS: no contact identifier survived in ${cases.length} cases.`
      : `FAIL: ${failingCases}/${cases.length} cases leak across ${failingKeys.length}/${results.length} finding keys.`,
  );
  return failingCases === 0 ? 0 : 1;
}

process.exitCode = main();
