# M2 verification receipts: leader-resource-library

Branch: `feat/m2-leader-resource-library`. Date: 2026-12-31. Mode: offline demo (`MOCK_AI=1`, bundled Chromium via `E2E_BROWSER_CHANNEL=""`).

## Automated gates (final tree, from `app/`)

- `npm test`: 38 files, 308 tests passed (M2 entry baseline: 297; +11 new `resource-library.test.ts` tests, including real seed shelf audit, consent/role guards, and DemoRepo vs mocked Supabase parity).
- `npm run typecheck`, `npm run lint`: exit 0.
- `npm run build`: exit 0.
- `E2E_BROWSER_CHANNEL="" npm run e2e`: 87 passed, 9 skipped (pre-existing env-gated skips), 0 failed. Includes the 7 new `e2e/leader-resources.spec.ts` tests (staff auth, consent gate, one-tap navigation, blocked item exclusion, 390px layout with 0 overflow and 0 page errors).
- PII baseline checker: holds at 30 known keys / 633 cases, no new leaks.
- `openspec validate leader-resource-library --strict`: passes.
- Untouched protected files: `.planning/`, `app/supabase/migrations/`, `package.json` / lockfile, `site-header.tsx`, `staff-nav-links.ts`, and staff-navigation unit/e2e tests.

## RLS read-only audit

Read-only review of `app/supabase/migrations/` found leader SELECT is already allowed by `resources_select` (`20261114000000_init.sql`), `resource_tags_select`, and `catalog_select` (`church_id = public.my_church_id()`); catalog writes stay pastor-only. No RLS edit or human RLS-widening gate was triggered. Because `catalog_select` does not filter status, the service filters `status === "allowed"` and whitelists public card fields so `notes` and `priority` never serialize.

## Browser and persona verification

- Desktop (1280px) persona `nadia` and phone persona `tom` (iPhone SE WebKit, 320px) plus orchestrator 390x844 checks on leader and pastor accounts. Screenshots in `screenshots/`.
- Measured 0 horizontal overflow at 390px for leader and pastor and at 320px on every library, group, and member page visited.
- Staff header primary nav stays at 1 link (leader: My groups) and 3 links (pastor: Care overview, Hub, Catalog).
- All 7 curated shelves pass the >= 3 real seed threshold on enabled demo catalog (minimum 12 matches). Shelves under 3 are pruned from curated display and filter chips and never padded.
- Crisis/help surfaces (`/care/demo-care` helpline box, leader `safety-alert`) render zero library cards or shelves. Member help box keeps all five HK support lines.
- Full findings and dispositions are preserved in `REPORT.md` in this folder (also mirrored at `web-agent-testers/REPORT.md` during M2).

## Model-free Playwright replay of generated tests

All 7 new `library-*` specs in `web-agent-testers/tests/` were replayed without a model using `@playwright/test` Chromium against the rebuilt production server. Each spec ran in isolation on a fresh copy of a baseline demo store with leader and pastor consent pre-accepted (matching how recording ran with shared-store consent already accepted).

Result: **7 of 7 passed** (`1 passed` each, exit 0). In the post-fix rebuild, resource link bounding-box height measured 24px (`min-h-6` fix).

Two trace hygiene fixes were applied and recompiled only for those trace files (`wat compile <file1> <file2>`):
1. `nadia-library-pastor-access`: added `s2` URL checkpoint (`/pastor/care`) before `goto` so the demo sign-in server-action redirect cannot race `goto`, and changed `s4` target from exact text `"← Back"` to role `link` name `Back` (arrow glyph is inside an `aria-hidden` span).
2. `tom-library-phone-crisis`: added `s2` URL checkpoint (`/leader`) before `goto` to remove the same sign-in redirect race.

One pre-existing finding is carried for operator visibility, not changed in M2: the leader group `safety-alert` banner text says to keep support lines close without rendering helpline numbers on the leader page (member help surfaces render them and specs require member support lines). Escalate to product owner if leader helpline display is desired.
