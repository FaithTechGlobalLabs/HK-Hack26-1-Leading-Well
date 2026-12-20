# Phase 1 — UI Review

**Audited:** 2026-12-20
**Baseline:** UI-SPEC.md (approved 2026-12-20) — Phase 1 Follow-up Status Lifecycle design contract
**Screenshots:** not captured (no dev server on localhost:3000, 5173 or 8080 — code-only audit)
**Interaction captures:** off (workflow.ui_interaction_capture is false)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | All declared en copy matches exactly; zh-Hant mixes English new keys with translated sibling keys (`Contacted` beside `標記為完成`), and the error string tells users to "check the fields" on a fieldless button. |
| 2. Visuals | 3/4 | Markup matches the contract verbatim, but the bordered trail well adds nested boxes inside timeline cards (calm-surface guard had to be relaxed) and visuals are unverified without screenshots. |
| 3. Color | 4/4 | Zero hardcoded colors, zero accent fills on status buttons, 60/30/10 preserved, measured contrast 5.79:1–16.73:1 on the new trail well. |
| 4. Typography | 4/4 | New/changed text uses exactly 2 sizes (13px/14px) and 2 weights (400/500); no `text-xs`/`uppercase`; trail time formatted via Hong Kong request formatter. |
| 5. Spacing | 4/4 | All new spacing maps to the declared 4/8/16px scale (`mt-1`, `gap-1`, `gap-2`, `py-2`, `px-4`); no arbitrary values. |
| 6. Experience Design | 3/4 | Loading/error/empty/disabled/partial states covered and e2e-proven, but focus is lost after every transition with no announcement, stale error state can survive a sibling transition, and all failures collapse to `invalid`. |

**Overall: 21/24**

---

## Top 3 Priority Fixes

1. **Keyboard/screen-reader feedback after a status transition** — the clicked `ActionButton` unmounts when the row revalidates (`app/src/app/leader/care/[groupId]/page.tsx:300-326`, `app/src/app/pastor/care/[groupId]/page.tsx:192-218`, `app/src/app/pastor/hub/page.tsx:238-264`), dropping focus to `<body>`, and neither the status label nor the trail is a live region, so keyboard and screen-reader users lose their place and get no confirmation on the phase's core action — add a visually hidden `aria-live="polite"` announcer (status + actor) or move focus to the row status label (`tabIndex={-1}`) after a successful action, and add a keyboard-driven Playwright assertion.
2. **zh-Hant follow-up controls mix English and Chinese** — `app/messages/zh-Hant.json:644-646, 710-712, 827-829, 471-474` leave `Contacted`, `Mark contacted`, `Status history`, `Leader`, `Pastor` in English beside translated `待處理`/`已完成`/`標記為完成`/`重新開啟`, producing half-translated rows and trails for zh-Hant users (UI-SPEC mandates the mirror per QUAL-01, so this is a contract-level gap) — translate the five new keys in zh-Hant (e.g., matching existing 聯絡/狀態紀錄/組長/牧者 terminology) or record the exception explicitly.
3. **Stale error alert and misleading error copy on status actions** — `ActionButton` keeps its own `useActionState` (`app/src/components/care/action-form.tsx:88`) while the three conditional buttons are unkeyed fixed-position slots, so a failed "Mark done" followed by a successful "Mark contacted" leaves the old alert under the now-Contacted row; and `setFollowUpStatusStateAction` / `setHubFollowUpStatusStateAction` return `error: "invalid"` for every failure, so `common.formErrorUnavailable` never renders and outages tell users to "check the fields" — key each `ActionButton` by target status (or reset state when the bound action changes) and return `"unavailable"` for unexpected failures.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

**Contract comparison:** every string declared in the UI-SPEC Copywriting Contract is present and exact in `app/messages/en.json` — `contacted` = `Contacted`, `markContacted` = `Mark contacted`, `statusHistory` = `Status history` (lines 644-646, 710-712, 827-829), `care.staffRole` = `{ leader: "Leader", pastor: "Pastor" }` (lines 471-474), existing `open`/`done`/`markDone`/`reopen` unchanged, and the three empty states unchanged (`No shared follow-ups yet.`, `No records in the care hub yet.`, `No records yet.`). No generic `Submit`/`OK`/`Cancel`/`Save` strings introduced; no em dash, spaced en dash or banned filler words in messages or TSX (verified by grep and the `app/src/__tests__/copy.test.ts` patterns).

- **WARNING — zh-Hant is half-translated on the new controls.** `app/messages/zh-Hant.json:644-646`, `:710-712`, `:827-829`, `:471-474` mirror the English values for `contacted`, `markContacted`, `statusHistory` and `care.staffRole.*`, while sibling keys remain translated (`open`: `待處理`, `done`: `已完成`, `markDone`: `標記為完成`, `reopen`: `重新開啟`). A zh-Hant follow-up row renders `Contacted` next to `標記為完成` / `重新開啟`, and a trail renders `Status history` → `Contacted · Leader Demo (Leader) · …`. This is exactly what the UI-SPEC prescribes ("zh-Hant mirrors the English text per QUAL-01"), so the build matches the contract, but it degrades copy quality for the zh-Hant locale and should be raised as a contract amendment rather than left implicit.
- **WARNING — error copy does not fit a fieldless action.** `common.formError` = "That did not save. Please check the fields and try again." is rendered under a failed status button by `app/src/components/care/action-form.tsx:95-99`. There are no fields in a status transition, so the instruction is misleading (the string is contract-prescribed; see Pillar 6 for the unreachable `formErrorUnavailable` path).
- **Observation:** the UI-SPEC table lists `pastorCare.timelineEmpty` as `No records yet.`, while the catalog actually holds `Nothing has been shared with you yet.` (`app/messages/en.json` `pastorCare.timelineEmpty`); this key is existing, untouched and used by the read-only `pastor-timeline`, so it is not a phase regression, only a UI-SPEC table inaccuracy.

### Pillar 2: Visuals (3/4)

**Contract comparison:** status labels are plain text (`text-compact font-medium`, never badges or colour-only cues); buttons sit in `<div className="flex flex-wrap items-start gap-2" data-testid="follow-up-actions-{id}">`; the trail block uses the exact contract markup (`mt-1 rounded-md border bg-muted/30 px-4 py-2`, heading, `<ol className="mt-1 flex flex-col gap-1 text-compact text-muted-foreground">`, `break-words` entries); read-only `pastor-timeline` keeps status-label-only rendering with no controls/trail/testids; row and list containers unchanged. No icon-only buttons added; no new cards or sections.

- **WARNING — nested bordered trail well conflicts with the calm-surface invariant.** Each follow-up with history renders a `rounded-md border bg-muted/30` box inside the timeline card (`app/src/app/leader/care/[groupId]/page.tsx:329-331`, `app/src/app/pastor/care/[groupId]/page.tsx:221-223`, `app/src/app/pastor/hub/page.tsx:267-269`). The existing quality guard asserts zero nested borders inside the leader timeline and had to be relaxed to ignore `[data-testid^="follow-up-trail-"]` (`app/e2e/frontend-quality.spec.ts:125-126,133`). With several trailed follow-ups the timeline becomes a stack of bordered wells and the "tertiary" trail gains visual weight against the title. The markup and the exception are both contract/user-approved, so this is a design decision to revisit rather than an implementation deviation.
- **WARNING — status de-emphasis on the hub timeline (code-inferred).** On `/pastor/hub` the current status is the fifth token in a `flex-wrap` meta line after kind, date, group and source (`app/src/app/pastor/hub/page.tsx:213-225`); at narrow widths it can wrap onto a second line and is visually quieter than the group/source metadata. UI-SPEC requires keeping the existing meta-line position, so this is contract-compliant but unverified without screenshots at 375px.
- **Observation — trail markup is duplicated three times.** The ~30-line actor/time/trail block is copy-pasted across `leader/care/[groupId]/page.tsx:328-357`, `pastor/care/[groupId]/page.tsx:220-249` and `pastor/hub/page.tsx:266-295`; any visual or accessibility fix must be applied three times or the surfaces will drift. Extract a shared `FollowUpTrail` server component.
- **Observation — same follow-up rendered twice on `/pastor/care/[groupId]`.** The read-only shared timeline shows status only while the `pastor-follow-ups` card shows controls and trail (`app/src/app/pastor/care/[groupId]/page.tsx:102-119` vs `:178-251`); contract-specified, but it is a comprehension cost on one screen.
- **Limitation:** no dev server was reachable, so hover, focus-visible, pending and responsive wrapping states could not be visually confirmed; all visual findings are code-derived.

### Pillar 3: Color (4/4)

- **Verified — no hardcoded colors.** Grep for `#hex` / `rgb(` across `app/src/**/*.tsx` returns zero matches.
- **Verified — accent discipline.** The new rows contain zero `text-primary`/`bg-primary`/`border-primary`/`bg-accent` classes. Status buttons use `variant="outline"` → `border bg-card hover:bg-muted` (`app/src/components/ui/button.tsx:11`); the trail uses `bg-muted/30` + `border`; `--destructive` appears only on the existing safety flags and on `ActionButton`'s inline error `<p className="text-compact text-destructive">` (`app/src/components/care/action-form.tsx:96`). Accent (`--primary`) stays limited to focus rings/outlines, existing `text-primary` links and existing default buttons.
- **Verified — 60/30/10 distribution.** Page canvas `--background` dominant; cards `--card` and muted wells secondary; accent is a thin 10% slice for focus and links only (`app/src/app/globals.css:4-17`).
- **Verified — contrast (oklch→sRGB calculation using the design-system test's conversion).** `--muted-foreground` on `bg-muted/30` ≈ 5.79:1; `--foreground` on `bg-muted/30` ≈ 16.73:1; `--destructive` on card ≈ 7.54:1 — all pass WCAG AA for 13px text. Status is never conveyed by colour alone.
- **Observation:** status buttons' focus indicator comes from `Button`'s `focus-visible:ring-2 focus-visible:ring-primary` with `focus-visible:outline-none` (`app/src/components/ui/button.tsx:6`), so the global 2px offset outline (`app/src/app/globals.css:69-72`) is suppressed for buttons. A visible 2px primary ring is still shown, consistent with the UI-SPEC "visible focus-visible rings" requirement.

### Pillar 4: Typography (4/4)

- **Verified — phase contract 4 sizes / 2 weights.** New and changed text uses only `text-body` (14px, inherited by row containers and follow-up titles `font-medium`) and `text-compact` (13px) for status labels, `ActionButton size="sm"` labels (`app/src/components/ui/button.tsx:19`), trail heading, list and entries. Weights are only 400 regular (trail actor/time, inherited body) and 500 `font-medium` (status labels, trail status word, trail heading, button labels). Existing `CardTitle` `font-semibold` and page `<h1>` `font-bold` are untouched and explicitly exempted by the UI-SPEC.
- **Verified — full-app scale distribution.** `text-body` 200, `text-compact` 97, `text-heading` 32, `text-title` 16, `text-prose` 5, `text-display` 1; weights `font-medium` 107, `font-semibold` 38, `font-bold` 24, `font-normal` 2 — all on the six-step scale in `app/src/app/globals.css:24-35`.
- **Verified — no `text-xs` / `uppercase` in production TSX.** The only occurrences are string assertions in `app/src/components/ui/__tests__/design-system.test.tsx:62,81,82,150`.
- **Observation:** the trail heading uses the same 13px/500 treatment as the status labels and trail status words, which keeps the block tertiary as intended; no size or weight deviates from the contract.

### Pillar 5: Spacing (4/4)

- **Verified — new spacing is exactly on the declared scale.** Trail block `px-4 py-2` (16px / 8px), `mt-1` (4px) on the block and on the `<ol>` heading-to-list gap, `gap-1` (4px) between entries, `gap-2` (8px) for the action-button row and row internals (`app/src/app/leader/care/[groupId]/page.tsx:299,329-334`; same in `pastor/care/[groupId]/page.tsx:191,221-226` and `pastor/hub/page.tsx:237,267-272`). Existing `gap-6` (24px) and `py-8` (32px) untouched.
- **Verified — no arbitrary values.** Grep for `[...px]` / `[...rem]` in the three pages and `action-form.tsx` returns zero matches. Existing card and row padding (`py-3`, `p-5`, `p-3`, `gap-3`) is unchanged and exempted as authored; all are multiples of 4.
- **Observation:** the trail wrapper's `mt-1` (4px) sits inside the row's `flex flex-col gap-2` (8px), so the effective gap between the action buttons and the trail well is 12px, not 4px. The contract markup itself specifies both classes, so the implementation is literal; drop `mt-1` on the wrapper (keep it on the `<ol>`) if 8px was intended.

### Pillar 6: Experience Design (3/4)

**State coverage:** loading (`ActionButton` `disabled={pending}`, `aria-busy`, label unchanged — `app/src/components/care/action-form.tsx:92-94`); error (inline `role="alert"` `text-compact text-destructive` — `:95-99`, no optimistic update, status unchanged on failure); empty (existing list copy unchanged; trail omitted when `statusHistory.length === 0` — `leader:328`, `pastor:220`, `hub:266`); disabled (pending); confirmation (none required, transitions reversible); long text (`break-words` on entries — `leader:342`, `pastor:234`, `hub:280`; button labels `whitespace-nowrap` inside `flex-wrap`); partial actor fallbacks (`name = entry.byName?.trim() || null`; role label alone; name-only when `byRole` missing; actor segment omitted when neither; email/raw id never rendered — `leader:336-350`, `pastor:228-242`, `hub:274-288`); zero-one-many trail (no collapse/pagination); server-rendered lists with no client fetch/skeleton; read-only timeline has no controls/testids. Trail time uses `format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" })` with the request `Asia/Hong_Kong` timezone (`app/src/i18n/request.ts:11`), not `occurredAt.slice(0, 10)`. All `follow-up-*` and `pastor-follow-ups` test ids match the contract; existing ids preserved. Demo-mode Playwright coverage exercises Open → Contacted → Done → Open with trail, actor and reload persistence on all three surfaces (`app/e2e/follow-up-lifecycle.spec.ts`).

- **WARNING — focus is lost and the transition is not announced.** The clicked `ActionButton` is conditionally rendered only for its source status (`app/src/app/leader/care/[groupId]/page.tsx:300-326`, `app/src/app/pastor/care/[groupId]/page.tsx:192-218`, `app/src/app/pastor/hub/page.tsx:238-264`), so on revalidation it unmounts and keyboard focus falls back to `<body>`. The status label (`leader:283-286`, `pastor:186-188`, `hub:221-224`) and trail have no `aria-live` region or focus target, so screen-reader users get no confirmation that the status changed or that a trail entry was appended. Fix: add a visually hidden `aria-live="polite"` status announcement, or move focus to the row's status label (`tabIndex={-1}`) after a successful action; extend the e2e spec with a keyboard-driven assertion.
- **WARNING — stale error alert can persist across a successful sibling transition.** `ActionButton` owns its own `useActionState` (`app/src/components/care/action-form.tsx:88`), and the three conditional buttons are unkeyed fixed-position slots reconciled by index. Example: in the Open state "Mark done" fails (error alert rendered); the user then clicks "Mark contacted", which succeeds; the slot-1 `ActionButton` is reused for "Mark done" on the now-Contacted row with its previous `state.error` still set, so the old alert remains visible under a button that did not fail. Fix: give each `ActionButton` a stable `key` per target status (`"contacted"`, `"done"`, `"open"`) and/or reset state when the bound action changes.
- **WARNING — all failures collapse to `"invalid"`.** `setFollowUpStatusStateAction` (`app/src/app/leader/care/actions.ts:228-235`) and `setHubFollowUpStatusStateAction` (`app/src/app/pastor/care/actions.ts:152-159`) catch every error and return `{ ok: false, error: "invalid" }`, so `ActionButton` always renders `common.formError` and never `common.formErrorUnavailable`. An outage or access rejection tells the user to "check the fields" on a fieldless button. Fix: distinguish unexpected/infrastructure failures and return `error: "unavailable"` (or add a transition-specific error key).
- **Observation — trail heading semantics.** "Status history" is a `<p>` (`leader:333`, `pastor:225`, `hub:271`) and the `<ol>` has no `aria-labelledby`, so screen-reader heading navigation cannot reach the trail. This is the contract markup; consider a heading element or `aria-labelledby` in a later pass.
- **Observation — relaxed calm-surface guard.** `app/e2e/frontend-quality.spec.ts:126` now excludes anything inside `[data-testid^="follow-up-trail-"]` from the zero-border assertion, so a future bordered element added inside a trail well would no longer be caught.
- **Observation — no confirmation or optimistic UI is correct per contract,** and rejected transitions leave stored state unchanged; however, no automated test asserts focus retention/announcement or the stale-error case.

---

## Files Audited

- `.planning/phases/01-follow-up-status-lifecycle/01-UI-SPEC.md`
- `.planning/phases/01-follow-up-status-lifecycle/01-CONTEXT.md`
- `.planning/phases/01-follow-up-status-lifecycle/01-01-PLAN.md` … `01-08-PLAN.md`
- `.planning/phases/01-follow-up-status-lifecycle/01-01-SUMMARY.md` … `01-08-SUMMARY.md`
- `app/src/app/leader/care/[groupId]/page.tsx`
- `app/src/app/leader/care/actions.ts`
- `app/src/app/pastor/care/[groupId]/page.tsx`
- `app/src/app/pastor/care/actions.ts`
- `app/src/app/pastor/hub/page.tsx`
- `app/src/components/care/action-form.tsx`
- `app/src/components/ui/button.tsx`
- `app/src/components/ui/card.tsx`
- `app/src/app/globals.css`
- `app/src/i18n/request.ts`
- `app/messages/en.json`
- `app/messages/zh-Hant.json`
- `app/src/lib/care/privacy.ts`
- `app/src/lib/care/service.ts`
- `app/e2e/follow-up-lifecycle.spec.ts`
- `app/e2e/frontend-quality.spec.ts`
- `app/src/components/ui/__tests__/design-system.test.tsx`
- `app/src/__tests__/copy.test.ts`
