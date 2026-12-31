# Design

## Context

Existing assets verified on 2026-12-30:
- Catalog seeds `app/data/bibleproject.json` and `app/data/rightnow-sample.csv`, seeding script `app/scripts/` (`npm run seed:catalog`), parser/tagging under `app/src/lib/catalog/`, and recommender `app/src/lib/engine/recommend.ts` (tag overlap plus optional vector RRF/MMR). To stay deterministic without embeddings/LLM, this proposal reuses pure tag-overlap filtering and deterministic tie-breaking (title then id), not vector calls.
- `resource-catalog` baseline spec enforces pastor-only management at `/pastor` routes, `allow`/blocked status per church entry, and global resources. Pastor admin notes are never shown to leaders.
- `service.ts` has `ownedGroup` and consent gates; staff pages use `ConsentGate` (`PILOT_CONSENT_VERSION` = `2026-12-pilot-1`) and `pageUser` from `src/lib/page-auth.ts`. UI uses `src/components/ui/` primitives, Tailwind type-scale tokens (`text-body`, `text-title`, etc.), and bilingual catalogs.

## Decisions

1. **Separate leader read-only route `/leader/resources`, not reopening `/pastor`.**
   - Keeps `resource-catalog` baseline MODIFIED-free and preserves `Catalog management requires a pastor`.
   - New server function `getLeaderResourceLibrary(user, filters, repo)` in the service layer checks staff role (leader or pastor), current pilot consent via existing helper, and fetches catalog rows via a read-only `Repo` catalog listing method. It returns a view model containing only public card fields (id, title, description/summary if public, language, duration/format metadata if stored, url, tags) and never pastor notes or priority controls.

2. **Pure tag-shelf matcher with a build-time seed audit test.**
   - Define a fixed constant map `FORMATION_SHELVES` (curated themes such as anxiety and rest, grief and lament, prayer habits, scripture foundation, friendships and community, group prayer skills, welcoming newcomers, leading difficult conversations). Keys and labels come from message catalogs; mapping to catalog tags is a pure TypeScript constant.
   - Selection rule: allowed catalog item whose normalized tag set intersects shelf tags; deterministic sort by match count descending, then title ascending, then id ascending. Take top 6 for display; require `matches.length >= 3` for shelf inclusion (matching G subsystem goal).
   - Unit test audits real seed-loaded catalog (`buildDemoDb`/seed loader) and asserts every shelf in `FORMATION_SHELVES` has at least 3 matching enabled items; if current seeds leave a shelf short, task 1.2 adjusts shelf tag definitions to honest matching themes rather than padding or loosening results, or leaves that shelf unlisted in browse-only mode.
   - Alternative considered: calling `recommend.ts` RRF + MMR with mock embeddings. Rejected because vector mock embeddings add opaque similarity scoring where simple transparent tag overlap suffices (P7).

3. **Authorization and RLS check before UI work.**
   - DemoRepo already holds catalog items locally. For Supabase, use existing catalog query methods (or cookie-bound/RLS-respecting catalog read methods, never service-role bypass for leader-facing reads if RLS intentionally hides unallowed rows). Filter `allowed` status server-side in the service layer before serializing to the page.
   - Human gate: if catalog table SELECT RLS policies currently permit pastors only, stop and request human approval for a minimal additive SELECT policy for authenticated church leaders limited to enabled global and same-church rows. No RLS or RPC edits are made silently.

4. **Placement and navigation budget.**
   - Entry card on `/leader` between care snapshot/weekly digest area without pushing weekly action list below fold excessively: place compact banner/link immediately after existing page intro (above group cards) or as one action link on `/leader` masthead so it is 1 tap from home; weekly digest order inside each group card is unchanged (satisfies `DIGEST-01`).
   - Group page adds a quiet secondary link in its existing resources/summary area with new `data-testid="leader-resources-entry-{groupId}"`; no existing testids moved or renamed.
   - Header link (`/leader/resources` replacing `/assistant` in leader header) is owned by `care-closure-loop` G4 changes; this proposal does not create a conflicting `staff-navigation` delta and assumes header link budget <=4 when coordinated. Both proposals merge cleanly because each adds distinct `leader-care` requirements or links only on `/leader` page body.

5. **Crisis precedence.**
   - Shelf cards never render on `/care/[token]` or inside crisis alert banners. Leader crisis alert cards continue rendering existing `HELPLINES`/Hong Kong support component first with zero modification.

## Privacy, determinism and runtime parity

- No member evidence is read or returned by resource library views; `projectForViewer` is untouched.
- Pure synchronous tag matching; zero OpenAI calls in chooser render or filter.
- Same `Repo` catalog read contract in `DemoRepo` and `SupabaseRepo`; unit tests cover filtering logic against demo fixtures and mocked Supabase rows, plus parity tests if repo interface methods are added.

## Human approval gates, rollback and migration steps

- **Gate A (RLS, only if needed):** human approval required before adding or widening any catalog SELECT policy. Prefer reusing an existing staff-readable policy; do not use service-role client to bypass member privacy tables.
- **Gate B (no migrations, no secrets, no deps):** zero SQL files, zero env changes, zero new npm packages.
- **Rollback:** new route and links are additive; reverting removes `/leader/resources` cleanly with no stored data changes.

## Open questions

- Which external catalogs (RightNow Chinese, BibleProject Chinese, local HK studies) the owner wants licensed into seeds later is deferrable content sourcing; UI works with existing seeds and records which shelves need content top-up.

### Open notes: RLS read-only audit (verified 2026-12-31)

- Policy check only; no SQL was applied or edited and no live Supabase was contacted.
- `20261114000000_init.sql` (`resources_select`, line 266): `for select to authenticated using (church_id is null or church_id = public.my_church_id())`. Authenticated leaders can already SELECT enabled global (`church_id is null`) and same-church `resources` rows.
- `20261114000000_init.sql` (`resource_tags_select`, line 272): `for select to authenticated using (true)`. Authenticated leaders can read tag rows.
- `20261114000000_init.sql` (`catalog_select`, line 276): `on church_catalog for select using (church_id = public.my_church_id())`. Signed-in leaders of the church can SELECT their church's `church_catalog` rows, regardless of `status` and including `notes`.
- Writes stay pastor-only: `catalog_write` (`init.sql` line 277) requires `my_role() = 'pastor'` for the same church; `20261218030000_harden_rls.sql` restricts `resources_write` and `resource_tags_write` to pastors and own-church resources.
- Conclusion: Gate A RLS widening is **not needed** because existing SELECT policies already permit staff leader reads of global and same-church catalog rows. RLS does not restrict reads to `status = 'allowed'` or hide `notes` at the row level, so `getLeaderResourceLibrary` enforces `status === "allowed"` in the service, uses cookie-bound `Repo.listResources` / `Repo.listCatalog` (never service-role client), and serializes only public card fields (never `notes`, `priority` or embeddings).
