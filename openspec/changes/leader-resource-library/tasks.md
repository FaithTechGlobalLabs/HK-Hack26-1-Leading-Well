# Tasks

## 1. Service read path and deterministic shelves

- [x] 1.1 Inspect catalog `Repo` methods and Supabase catalog SELECT RLS policies, document whether staff leaders can already read enabled catalog rows, and if an RLS change is needed STOP and obtain explicit human approval before editing any policy; verify findings written in `openspec/changes/leader-resource-library/design.md` open notes.
- [x] 1.2 Add `FORMATION_SHELVES` constant and pure tag-shelf selector (deterministic tie-break, allowed-only filter, min 3 for shelf display) in a small module under `app/src/lib/` with unit tests covering allowed-only, deterministic order, min-3 rule and zero LLM calls; verify `npx vitest run` on the new test file from `app/`.
- [x] 1.3 Add `getLeaderResourceLibrary` read-only service function enforcing staff role and `PILOT_CONSENT_VERSION` consent without service-role privacy bypass, plus parity tests for demo and mocked Supabase catalog reads returning the same shelf view model; verify `npx vitest run` on service and parity test files.
- [x] 1.4 Run a seed-audit unit test over real demo seed catalog confirming every shipped shelf has >=3 enabled matches (prune any short shelf into browse-only in `FORMATION_SHELVES`); verify shelf coverage test passes.

## 2. Leader chooser page and entry links

- [x] 2.1 Add all chooser strings to `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees (English mirrored per milestone rule, no em dashes or marketing filler) and verify `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts` from `app/`.
- [x] 2.2 Build `/leader/resources` server component with consent/role gating and reusable `src/components/ui/` cards, shelf filter links and browse/search form with server-side URL query params (no new dependencies), preserving `data-testid="resource-library"`, `resource-shelf-{key}` and `resource-card-{id}`; verify `npm run typecheck` from `app/`.
- [x] 2.3 Add one-tap resource entry link on `app/src/app/leader/page.tsx` and group page secondary link with `data-testid="leader-resources-entry"` and `data-testid="leader-resources-entry-{groupId}"` without changing existing testids or weekly digest section placement; verify existing tests via `npm test`.
- [x] 2.4 Verify crisis surfaces remain unchanged: privacy tests pass and crisis alert markup still renders Hong Kong support lines with no curriculum cards attached; run `npx vitest run src/lib/care/__tests__/privacy.test.ts src/lib/care/__tests__`.

## 3. End-to-end, UX and full verification

- [x] 3.1 Add Playwright test covering staff auth + consent gate redirect on `/leader/resources`, 1-tap navigation from `/leader` to chooser, blocked item exclusion, and 390px mobile rendering with 0 page errors and 0 horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`); run `npm run build` and `npm run e2e` from `app/`.
- [x] 3.2 Run full gates from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`, and `openspec validate leader-resource-library --strict` from repo root.
- [x] 3.3 Run web-agent-testers against the running app on desktop and phone profiles to exercise browse, shelf filter and crisis-surface non-interference, review `web-agent-testers/REPORT.md` and screenshots, and replay generated Playwright tests without a model.

## Workflow follow-up

- Audit Cantonese/Traditional Chinese translation availability in catalog seeds with content owner and file a follow-up content proposal if curated shelves need more HK-localized studies.
