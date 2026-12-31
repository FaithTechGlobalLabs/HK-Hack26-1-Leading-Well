# Maintenance pass proof — 2026-12-28

- Run directory: `/tmp/leading-well-verify` (removed by `verify-app.sh stop`)
- Base URL: `http://127.0.0.1:3310` (offline demo mode: `storage=demo`, `ai=mock`)
- Doctor: `DOCTOR: OK` before first drive, after each fresh session, and after the one failed drive

## Features exercised live

- Member care link + prayer board engagement (member): `member-care-link/journey.log`,
  `member-care-link/member-care.png`, `member-care-link/member-care.aria.txt` — landing entry,
  quiet support block, privacy notice, group prayer, reaction toggle (`aria-pressed`),
  `1 member saw this` after the submit refresh, leaders-only prayer hidden, check-in,
  crisis-first support, store check `{"prayer":1,"checkin":1,"crisis":2}`.
- Leader group care + prayer triage/journey (leader): `leader-care/journey.log`,
  `leader-care/leader-care.png`, `leader-care/leader-care.aria.txt` — dashboard digest, share
  link, leader check-in, support request, prayer post and row reaction, alerts (2 concern, no
  bodies), reach-out follow-up, journey (12 weeks, Ka Yan milestone), severity-sorted board,
  follow-up create and Open → Contacted trail, store check all true. `leader-care/empty-group.log`
  — new group shows `group-journey-empty`, 0 weeks, no alerts.
- Pastor early warning + prayer triage (pastor): `pastor-care/journey.log`,
  `pastor-care/pastor-care.png`, `pastor-care/pastor-group-care.png`,
  `pastor-care/pastor-group-care.aria.txt` — queue, support request, aggregate severity counts,
  shared prayers, hidden unshared prayers, redacted safety flag, journey with empty milestones,
  follow-up Open → Contacted (`Pastor Demo (Pastor)`). `pastor-care/aggregate-concern.log` —
  unshared concern prayer on group two raises `Prayer raised a concern`, `Concern prayers: 1`,
  probe text absent from the page.
- Hub connectors and CSV import: `hub-import/journey.log`, `hub-import/pastor-hub.png`,
  `hub-import/pastor-hub.aria.txt` — all 8 connector cards, paste import, idempotent re-import,
  CSV file upload via new `upload` command, manual record into `group-demo`, store check
  (`runs:4` after seed + paste + re-import + upload, source `import`, connector `care_notes`).
- Survey to session plan: `survey-plan/survey.log`, `survey-plan/leader.log`,
  `survey-plan/session-plan.png`, `survey-plan/session-plan.aria.txt` — 8-screen survey, thanks,
  `9 responses`, 4 recommendations, 1 `Equipping Care` plan, store check `{9,4,1}`.
- Mobile navigation: `mobile-nav/journey.log`, `mobile-nav/leader-closed.aria.txt`,
  `mobile-nav/mobile-hub.png`, `mobile-nav/mobile-hub.aria.txt` — 390x844 viewport, `Menu` opens
  `mobile-nav-panel`, leader link `My groups`, closed panel absent from a11y tree, pastor menu
  `Care overview`/`Hub`/`Catalog` navigates to `/pastor/hub`.

## Drift corrected (skill dir only)

- Member: hidden seeded prayer reason (leaders-only, not crisis), leaders-only recipe fill
  command, seen-count timing (view tracker refreshes after submit), disabled-reason wording.
- Leader: sort bands (no `answered` band), PII note for standalone name `Sam`, duplicate
  sub-feature IDs renamed, crisis reaction restriction.
- Pastor: `shareWithPastor` controls visibility (not leaders-only), badge only for non-none
  severity, unshared crisis redaction wording, trail actor role wording, wait before status read.
- Prayer engagement/triage: tracker timing, leader sort, relative seed dates, no `Reset demo data`
  after the concern probe, mobile journey testids, weekly digest signal items.
- Hub: `connectorId` store check, one run per submit (3 after paste + re-import), file upload
  sub-feature/recipe, manual record sub-feature/recipe, invalid CSV still records a run.
- Survey: eight-screen wording, season `Open` link copy, unknown token vs unknown season (404).
- Recent churn: added `mobile-navigation.md` for the header mobile menu.
- Harness: `drive.mjs` gained `upload --path <file>` (driven live for the CSV upload).

No product gaps found in this pass.
