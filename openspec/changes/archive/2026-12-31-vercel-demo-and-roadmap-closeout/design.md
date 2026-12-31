# Design

## Context

The M0–M3 implementation changes are archived and main specs are updated. `app/src/lib/data/demo.ts` resolves the JSON store path dynamically per call: `DEMO_DATA_FILE` when set, otherwise `os.tmpdir()` when `process.env.VERCEL` is truthy, otherwise `path.join(process.cwd(), ".data")`. Its `DB_VERSION` is 9 after M3, and an older or missing store file reseeds built-in fixtures (`buildDemoDb()`), including M3's `whatsappBindings: []` normalization. `resetDemoDb()` writes fresh fixtures synchronously.

Both `DemoRepo` and `SupabaseRepo` expose `care` (`SupabaseRepo` constructs `SupabaseCareRepo`), so `requireCareRepo()` in `app/src/lib/care/service.ts` only throws `CareUnavailableError` when `repo.care` is falsy. Care hub schema migrations `20261218010000_care_hub.sql` and related `20261218*` files exist on disk; `CLAUDE.md` text claiming otherwise predates PR-05/06. `Plan/continue-transient-babbage.md` is the F1–F5 PR-addressing plan for PRs #17–#21 (already merged on `origin/main` `26b869a`), which is why `CLAUDE.md` calling it unimplemented PR-01…PR-13 backlog is wrong.

PR-05 `site-header.tsx` and `staff-nav-links.ts` already cap staff primary nav (leader 1 link, pastor 3 links; standalone `/assistant` removed from primary nav). `/assistant` page itself still renders for direct visits and `/api/assistant` returns clean `503` when `THESYS_API_KEY` is missing (verified in `app/src/app/api/assistant/__tests__/route.test.ts`). WhatsApp webhook returns `503` JSON `{ ok: false, reason: "not_configured" }` with zero outbound `fetch` calls when required `WHATSAPP_*` env vars are absent.

## Goals / Non-Goals

**Goals:**
- One authoritative master remaining-roadmap and operator-gate document pointing at M0–M4 evidence and superseded trackers, without deleting or rewriting history.
- Honest `GOALS.md` `## Met goals` and 3–5 line `CLAUDE.md` accuracy fixes.
- Verified, plainly documented Vercel-hosted demo configuration with no new persistence infrastructure and zero secret values in repo files.
- Final integrated gate run and OpenSpec archive closure to 0 active changes.

**Non-Goals:**
- Durable multi-instance Vercel persistence (Vercel Postgres, KV, Blob) or new Supabase storage parity work.
- Applying any migration or changing RLS, RPCs, auth, or real `WHATSAPP_*` secrets or Meta webhook subscriptions.
- Editing `.planning/` (read-only historical input per `openspec/config.yaml`) or deleting local worktrees/branches.
- Full `zh-Hant` translations, catalog Traditional Chinese audit, field pilot targets, or UI redesign.

## Decisions

1. **Ephemeral `os.tmpdir()` state over new hosted storage infra.** On Vercel (`VERCEL=1`) `DemoRepo` stores JSON under `os.tmpdir()`. Each warm serverless instance has its own temporary filesystem, so mutations are visible within that instance and reset on cold start; "Reset demo data" calls `resetDemoDb()` to restore seed immediately on the current instance. Alternative considered: adding Vercel KV/Postgres — rejected because the user explicitly targeted a pitch/demo Vercel deployment and forbade new durable storage infrastructure.
2. **Zero `app/vercel.json` by default.** Next.js App Router defaults (Root Directory `app`) suffice; `package.json` has no `engines` field (local verification runs Node `v26.15.1`, and operators select a compatible Node version in Vercel project settings). `vercel.json` is added only if the simulated Vercel smoke exposes a default failure (expected none). Alternative: pinning region/function durations now — deferred to real deployment measurement.
3. **`.planning/` documented, never modified.** Its unchecked `FOLLOW-*`/`DIGEST-*`/`TRIAGE-*`/`QUAL-*` boxes are stale relative to archived `2026-12-27-*` changes. Editing `.planning/` would violate `openspec/config.yaml`. The master roadmap records exact mappings and lists `.planning/` SHA/hash cleanliness (`git diff --exit-code -- .planning/`) as a check.
4. **`GOALS.md` `## Met goals` records scoped code evidence without deleting open goals.** G1 and G3 carry unproven field targets (G1 80% field pilot rate; G3 80% mapping/pilot hypothesis and 0-of-12 CJK `scrubPII` gate) and G2 has field pilot targets. Per the file's convention not to delete history, entries under `## Met goals` state precisely which code-level outcomes are met (with measured test/e2e numbers and date 2026-12-31) while leaving the original goal sections intact.
5. **Surgical `CLAUDE.md` edits only.** Edit the three exact stale lines (repo layout bullet for `continue-transient-babbage.md`, `CareRepo` paragraph claiming `SupabaseRepo` lacks `care`, migrations bullet claiming no care-hub tables). Keep all other `CLAUDE.md` content and architecture notes unchanged. Note care pages must still pass through `SupabaseRepo` RLS/migration preconditions in hosted Supabase deployments.
6. **New `demo-deployment` capability instead of MODIFIED deltas on shared specs.** Vercel demo hosting behavior is a cohesive capability and avoids MODIFIED drift against `dual-runtime-repositories` after M0–M3 archives. Requirement text states behavior and scenarios without file paths or function names per `openspec/config.yaml`.

Privacy and runtime invariants: no page/component privacy filtering changes, no AI involvement in engine severity/ranking, `DemoRepo` demo paths unchanged in non-Vercel local mode (`.data` or `DEMO_DATA_FILE`), `SupabaseRepo` code untouched. Rollback: documentation and test additions only; reverting the M4 branch restores prior docs.

## Risks / Trade-offs

- Warm-instance divergence on Vercel: two concurrent browser sessions on different warm instances may not see each other's writes until cold start/reset. Mitigation: state this plainly in `app/README.md` and master operator checklist so guided pitch demos use a single flow.
- `package.json` has no `engines`: Vercel's default Node major may differ from local Node 26; mitigation: document explicit Vercel Node Version project setting and verify production build/start locally under simulated Vercel env.
- `.planning/` remains visibly unchecked to humans browsing it; the master roadmap and superseded banners are the documented index.
