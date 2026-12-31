# Web-agent-testers M2 persona report

Site: http://127.0.0.1:3310 (Leading Well offline demo mode), 2026-12-31, personas: nadia (Desktop Chrome, Chromium) and tom (iPhone SE, WebKit; 320px phone viewport, plus orchestrator 390px checks in docs/verification/m2/).

## Problems

1. **Pre-existing: leader group crisis banner lacks Hong Kong helpline numbers** (nadia and tom, `/leader/care/group-demo`). The `safety-alert` banner says to "keep support lines close", and no helpline numbers render in the page DOM; member `/care/demo-care` does show all five HK support lines. Leader `safety-alert` markup predates M2 and `leader-care` spec requires member support lines to remain visible, not a leader banner list, so reported rather than changed in M2. Screenshots during run: `web-agent-testers/runs/tom/178.png` and `runs/nadia/147.png`. Recorded as known-bug check in both crisis traces.
2. **Resource title links were 20px tall** (nadia and tom, `/leader/resources`). M2 code: fixed by adding `inline-flex min-h-6 items-center` on the card title link in `app/src/app/leader/resources/page.tsx`; orchestrator rebuild measured a 24px bounding-box height.
3. **Shelf Browse all subtitle was generic** (tom). M2 code: fixed by adding `browseShelfHint` ("All enabled resources matching this shelf.") shown when `?browse=1&shelf=...` is active.

## Observations (not changed in M2)

- Tag chips inside cards are non-interactive `li` badges (~20px); footer Privacy notice link is 18.8px (pre-existing across app).
- `/leader/care/group-demo` `#resources` card and `/pastor` catalog have separate existing item rows; some RightNow items on non-library views may render as plain text where those views choose not to link. Every `/leader/resources` card renders an external link `<a target="_blank" rel="noreferrer">`.

## What works well

- One-tap entry from `/leader` (`leader-resources-entry`) opens `/leader/resources` in one click; group care `#resources` section also has a `Browse resource library` link. Both staff header navs remain <= 4 links (leader has "My groups", pastor has Care overview, Hub, Catalog).
- All 7 curated shelves render with >= 3 real allowed matches (Bible big story 61, Gospels 55, Prayer 12, Rest and peace 15, Anxiety 12, Community 34, Grief 36 in the enabled catalog). Shelf filters isolate one shelf; shelf Browse all shows all matching items (e.g. 15 for Rest and peace).
- Search and source filter compose on URL query params (`prayer` + BibleProject = 7 results, anxiety + BibleProject = 7, RightNow = 5); nonsense search shows a clean empty state and Browse all recovery link.
- Pastor can open `/leader/resources` and Back returns to `/pastor/care`; `/pastor` catalog stays a separate pastor-only management page with allow/block/priority controls.
- Zero horizontal overflow on phone across `/leader`, `/leader/resources` and its filtered states, `/leader/care/group-demo`, and `/care/demo-care`. Crisis/help surfaces contain zero library cards or shelves, and member help box keeps all five HK support lines.

## Generated Playwright tests (M2 set)

- `web-agent-testers/tests/nadia-library-browse-and-shelves.spec.ts`: one-tap entry, shelf browse and Rest and peace filter. Known bugs: none.
- `web-agent-testers/tests/nadia-library-search-and-filter.spec.ts`: search anxiety, BibleProject and RightNow source filters, group resources entry. Known bug recorded: title link target size (now fixed in app, shows bug fixed).
- `web-agent-testers/tests/nadia-library-pastor-access.spec.ts`: pastor access to `/leader/resources`, Back to `/pastor/care`, Catalog link to `/pastor`. Trace fix: s2 URL wait and Back link role/name selector (aria-hidden arrow span), recompiled with `wat compile`. Known bugs: none.
- `web-agent-testers/tests/nadia-library-crisis-non-interference.spec.ts`: member helplines and no shelves, leader crisis banner has no shelves. Known bug: missing helpline on leader banner (pre-existing).
- `web-agent-testers/tests/tom-library-phone-shelves.spec.ts`: phone one-tap entry, shelf filter target size, Prayer shelf filter. Known bugs: none.
- `web-agent-testers/tests/tom-library-phone-filters.spec.ts`: phone shelf filter, search + source filter (7 results), external new-tab link, empty state recovery. Known bug: title link target size (now fixed).
- `web-agent-testers/tests/tom-library-phone-crisis.spec.ts`: phone group resources links and member helplines. Trace fix: s2 URL wait before goto to avoid server-action redirect race, recompiled with `wat compile`. Known bug: leader banner helplines (pre-existing).
