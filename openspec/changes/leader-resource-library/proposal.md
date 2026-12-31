# Proposal: Consolidated leader resource library

## Why

Pastor research and product-owner feedback both point to leader equipping as a core gap: 36% of churches give group leaders no training, and 67% of pastors feel on-call 24 hours. The product already owns catalog seeds and tag-matching code, yet leaders have no clear place to choose what their group can study or work through together; today that catalog is wired mainly to pastor admin views and season planning. Consolidating resources into one simple, leader-friendly chooser equips leaders in biblical knowledge, spiritual growth and group-leading skills while keeping crisis care with pastors and staff.

## What Changes

- **Leader resource chooser route**: add `/leader/resources`, a read-only, mobile-first chooser for signed-in leaders (and pastors previewing it) with current pilot consent, organized around biblical knowledge, spiritual formation and group-leading themes plus browse/search. Pastor-only admin routes `/pastor` and catalog edit actions remain pastor-only.
- **Deterministic tag matching only**: formation shelves match catalog items by explicit tags over catalog rows enabled for recommendation, reusing catalog data and deterministic tag-filter logic rather than LLM ranking. Same catalog and filter always return the same order in both `MOCK_AI=1` and OpenAI mode.
- **Audited theme shelves and honest gaps**: each curated formation shelf links to a named theme filter with at least 3 real catalog matches from an automated seed audit; items never come from generated titles or guessed URLs. Browsing still covers the rest of the enabled catalog, and empty filters show an honest localized no-match state.
- **One-tap leader entry without nav sprawl**: place a direct resource entry on the leader home workspace within 1 tap and from group care pages where group formation is relevant, fitting inside G4's at-most-4 header links budget. No new runtime dependencies and no database table changes.
- **Crisis boundary and i18n**: crisis items and crisis member views always show Hong Kong support lines and pastor/staff routing first, never generic curriculum instead of help. All new strings exist in `en.json` and `zh-Hant.json` with identical trees (English mirrored per milestone rule).

## Capabilities

### New Capabilities

- `leader-resource-library`: read-only leader access to enabled catalog items, deterministic tag-shelf matching with transparent reasons and audited minimum coverage, real catalog metadata links, and crisis-support precedence.

### Modified Capabilities

- `leader-care`: leader workspace home and group care views link directly to the leader resource chooser within one tap while preserving existing testids and care layout order.

## Impact

- **Principles and goals**: serves P2 (leader equipping in biblical, spiritual and group-leading skills), P6 (expansion with quality and UX gates), P7 (deterministic matching), P1/P2 crisis precedence, G2 guidance and G4 (navigation and 390px UX gate), plus subsystem goal `Consolidated group resource library for leaders`.
- **Requirement trace**: no legacy requirement ID in `.planning/REQUIREMENTS.md` covers a leader resource library (`resource-catalog` baseline covers pastor catalog management). Traces instead to `PRINCIPLES.md` P2/P6/P7 and `GOALS.md` G2, G4 and the resource-library subsystem goal; `.planning/` is not edited.
- **Layers touched**: new route `app/src/app/leader/resources/page.tsx` (and optional detail/redirect route only if needed), a read-only `getLeaderResourceLibrary` function in the service layer (`app/src/lib/services.ts` or `app/src/lib/care/service.ts` as appropriate for shared `Repo` access), catalog repo listing methods in `src/lib/data/`, `app/src/lib/engine/recommend.ts` tag overlap logic (reused as pure filter/rank without vector LLM calls), `app/src/app/leader/page.tsx` and group page entry links, `app/messages/en.json` and `zh-Hant.json`, unit and Playwright tests.
- **Demo and Supabase impact**: `DemoRepo` reads its existing seeded catalog store. `SupabaseRepo` reads global and church catalog rows enabled for recommendation. Before implementation, confirm catalog SELECT RLS policies allow authenticated church leaders to read enabled global/church catalog rows; if current RLS restricts SELECT to pastors only, widening SELECT RLS is a human approval gate and implementation stops until approved.
- **Human approval gates before implementation**:
  - Any RLS policy widening for catalog SELECT requires explicit human approval (human gate: auth/RLS).
  - No catalog write permissions, RPC changes, schema migrations, secrets or dependencies are included.
  - External content licensing and Cantonese/Chinese translation coverage of seeds are content/ops checks; UI only links resources whose URLs already exist in approved catalog rows.
- **i18n copy impact**: new keys added to both `en.json` and `zh-Hant.json` with identical key trees, English mirrored into `zh-Hant` per milestone convention, and copy hygiene tests enforced.
