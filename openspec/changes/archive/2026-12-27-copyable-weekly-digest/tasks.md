# Tasks

## 1. Copy button fallback and accessible status

- [x] 1.1 Extend `app/src/components/copy-button.tsx` with Clipboard API try/catch, `document.execCommand("copy")` fallback, read-only selectable textarea on failure, a `role="status"` / `aria-live="polite"` status region, and an optional `testId`; add `failedLabel` and `textareaLabel` props to the existing call sites in `app/src/app/leader/care/[groupId]/page.tsx` and `app/src/app/leader/seasons/[id]/page.tsx`; add `common.copyFailed` and `common.copyText` to both message catalogs. Verify with `npm test` (messages key parity and copy hygiene), `npm run typecheck`, and `npm run lint` from `app/`.
- [x] 1.2 Add Playwright coverage that forces both clipboard paths to fail and asserts the read-only selectable textarea shows the full summary and a status message is announced. Verify with `npx playwright test e2e/weekly-digest.spec.ts` after the digest wiring task.

## 2. Pure English plain-text formatter

- [x] 2.1 Add `formatWeeklyDigestText` and its input/label types to `app/src/lib/care/digest.ts` so it formats the summary title, week range, each group name in order, empty-state lines, and follow-up, support request and signal bullets from `WeeklyDigest` only. Verify with `npx vitest run src/lib/care/__tests__/digest.test.ts`.
- [x] 2.2 Add unit tests in `app/src/lib/care/__tests__/digest.test.ts` covering multiple groups, the empty group line, item order and statuses matching the digest, signal labels, English output, and absence of redacted names, notes, prayer bodies, themes, subjects and evidence ids. Verify with `npx vitest run src/lib/care/__tests__/digest.test.ts`.

## 3. Wire the copy control into /leader

- [x] 3.1 Add the server component `app/src/components/care/weekly-digest-copy.tsx` that builds the summary with English translators and formatter and renders the shared `CopyButton` with request-locale control labels and new `data-testid` values; add `leader.weeklyCopy` and `leader.weeklySummaryTitle` to both catalogs. Verify with `npm test`, `npm run typecheck`, and `npm run lint` from `app/`.
- [x] 3.2 Render the copy control once in the `/leader` header only when the leader has owned group digests, and omit it when care is unavailable or there are no groups. Verify with `npm run build`, the `getLeaderGroupSnapshots` no-care unit test returning no snapshots, and the e2e check that the control is present only alongside rendered group digests.

## 4. End-to-end verification of copy behavior

- [x] 4.1 Add Playwright coverage in `app/e2e/weekly-digest.spec.ts` for a successful clipboard copy containing every owned group name, the Hong Kong week range, the on-screen action items in order, and none of the seeded secret strings, plus the same English content under the Traditional Chinese locale cookie. Verify with `npm run e2e` from `app/`.
- [x] 4.2 Add Playwright coverage for the copy failure path from task 1.2 and confirm the copied text stays English and privacy-safe when copying fails. Verify with `npm run e2e` from `app/`.

## Workflow follow-up

- Run the full quality gate from task 5 of the roadmap: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`, the PII scrub checker, `openspec validate copyable-weekly-digest --strict`.
- Review UI work with web-agent-testers against the running app and replay the generated Playwright tests without a model.
- Archive the change into `openspec/specs/weekly-digest-copy/spec.md` after verification.
