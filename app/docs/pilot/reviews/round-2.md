# Quality loop round 2

- Date: 2026-12-19
- Head reviewed: `13d34f091037efbe0a0304a859ef407570975daa`
- Fix commit: `9049304080c896a73f47db55f2f138f31daa25aa`
- Fan-out: 5 read-only critic lanes (same lanes as round 1), max 5 concurrent.

## Scores at reviewed head (1-5)

| Dimension | Product | A11y | Typography | Copy | Verification | Lowest |
|---|---:|---:|---:|---:|---:|---:|
| Navigation | 4 | 4 | 4 | 4 | 4 | 4 |
| Onboarding | 4 | 4 | 4 | 4 | 4 | 4 |
| Accessibility | 4 | 3 | 4 | 4 | 4 | 3 |
| Mobile first viewport | 4 | 4 | 4 | 4 | 4 | 4 |
| Visual consistency | 4 | 4 | 3 | 4 | 4 | 3 |
| Recovery and error handling | 2 | 3 | 4 | 3 | 3 | 2 |
| Performance | 4 | 4 | 4 | 4 | 4 | 4 |

## High findings (fixed in round 2)

1. **Magic-link callback still failed silently when Supabase returned `error` or no `code`** (F2). `auth/callback` now redirects to `/?error=auth` for missing code, configured-auth errors, or provider error params; landing renders the plain alert.
2. **Care brief still showed engineering meta-copy** (F5). `care.brief.note` now reads "Signals come from what your group has shared. They help you notice who may need care." (zh: 訊號來自小組分享的內容，幫助你留意可能需要關顧的人。). Copy guard rejects "wording polish", "fixed rules", "措辭潤飾", "three churches", "redacted safety flags", "deployment", "workspace yet", "allowlisted", "this survey phase is locked", "all-or-nothing", and "ask the operator".

## Medium/Low findings fixed

- **Nested surfaces:** prayer/pulse result panels no longer use a border inside cards; catalog table wrapper border removed; hub CSV fields collapsed; pastor group care duplicate severity badge removed; stat tile order unified; concern severity badge borderless; catalog unverified link is inline text instead of a second badge; pilot survey back links meet 24px target height.
- **Accessibility:** survey name-sharing now shows the inline hint and `aria-invalid`/`aria-describedby`; scrollable table regions gained `focus-visible` rings; meters (`NeedRow`, score breakdown) have accessible labels; skip link added to layout; thanks view places a hidden `h1` before the crisis `h2`; member jump targets are focusable (`tabIndex=-1`); copy/pray controls announce status; `Input` primitive used for scorecard/ops date filters; empty states added for no groups, empty catalog, and no pilot churches.
- **Recovery:** login email, onboarding name/invite code, catalog CSV, and hub CSV inputs are controlled and keep values on error; remaining season, catalog, bulk-allow, resource-tag, and season-creation forms now use stateful `ActionForm`/`ActionButton` with alerts and value restore; `createSeasonStateAction` catches repository failures; PrayButton surfaces failures. This closes the round-1 claim that all staff forms had stateful recovery.
- **Copy:** hub wording ("Data sources", "Recent imports", "Coming soon", "CSV format fields") and planned WhatsApp hint; scorecard/ops/onboarding/empty-state copy no longer mentions deployment/workspace/allowlisted operator/care scorecard jargon; "Times prayed", zh survey item label forms, check-in wording, "removed automatically", consent copy ("participating churches", safety alerts with personal details hidden, linked-data records), raw locale codes display language names, localized Open Up line, duplicated zh option label fixed.

## Verification after round-2 fixes

- `npm test`: 20 files / 124 tests passed.
- `npm run typecheck`: passed. `npm run lint`: passed. `npm run build`: passed (Playwright webServer).
- `npm run e2e`: 17 passed, 9 skipped (8 hosted skipped because `STAGING_*` unset; benchmark screenshots skipped by default).
- `BENCH_SCREENSHOTS=1` re-captured all 7 `docs/pilot/media/after-*.png` at the fix commit; `before-*.png` remain from `main` `606ceb5`.
- Remaining gaps for round 3: hosted staging unverified (environment), global help/privacy footer absent, staff density (always-open create/add forms) only partly reduced, staff sign-out absent for operators without a profile.
