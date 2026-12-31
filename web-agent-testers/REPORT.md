# Web-agent-testers M3 persona report

Site: Leading Well offline demo mode (`MOCK_AI=1`), 2026-12-31. Personas: `nadia` (Desktop Chrome, Chromium, 1280px) and `tom` (iPhone 14 device profile on Chromium, 390x664 touch; plus orchestrator 390x844 and 320x568 checks).

Origins tested on isolated stores (consent pre-accepted for `demo-leader` and `demo-pastor`):
- Unconfigured `WHATSAPP_*` unset: ports 3321 (nadia) and 3322 (tom)
- Configured with fake test-only `WHATSAPP_*` values and `WHATSAPP_BOT_PHONE=85251234567`: ports 3323 (nadia) and 3324 (tom)
  These configured servers were driven by browser UI only. No webhook POSTs were sent, no external `wa.me` links were clicked, and no live network calls to Meta were made.

## Problems (WhatsApp feature)

None found on the WhatsApp Link panel or the pastor hub WhatsApp card in either configured or unconfigured state.

Orchestrator verification beyond `wat` coverage (`wat` cannot read link `href` attributes):
- `wa.me` hrefs asserted via Playwright DOM attributes:
  - LINK: `https://wa.me/85251234567?text=LINK%20<code>` (8-char code, URL-encoded)
  - NOTE: `https://wa.me/85251234567?text=NOTE%20<groupCode>%20`
  - FLAG: `https://wa.me/85251234567?text=FLAG%20<groupCode>%20`
  - None contain `undefined`; absent entirely when `WHATSAPP_BOT_PHONE` is unset.
- Measured 0 horizontal overflow (`scrollWidth <= innerWidth + 1`) on both the leader Link panel and pastor hub WhatsApp card at 390x844 and 320x568, including after generating a pending code.

## Pre-existing issues (not caused by M3, not changed in M3)

1. **200% zoom reflow fails on `/leader/care/group-demo`** (`tom`, `wat expect zoom`). Viewport laid out at 195x385 with content 227px wide (32px horizontal scroll) and 42 element issues in `Weekly tools & group pulse` nav, Group care brief spans, and weekly chart axis labels. None of the offending elements belong to `whatsapp-link-panel`; at 100% and at 390px the WhatsApp panel wraps with 0 overflow. Evidence: `docs/verification/m3/screenshots/preexisting-zoom-reflow-group-care-200pct.png` (source `runs/tom/208.png`).
2. **Pre-existing leader group `safety-alert` banner does not render helpline numbers** (already logged in M2, unchanged; member `/care/demo-care` support lines and WhatsApp crisis replies both list HK support lines first).
3. **`secondary` button variant (`bg-accent text-primary`)** used on `Generate a fresh link code` (`ui/button.tsx` shared token) has pale purple text on light accent background; token is shared app-wide and left untouched in M3.

## Observations (non-blocking)

- `commandHint` on the unconfigured Link panel says "from this number" right under the not-configured notice; commands cannot be sent until the server is configured and the phone is linked via `LINK <code>`. Left as minor copy note.
- On mobile the Link panel sits below Prayer alerts, Group care brief, Suggested next steps, and Group journey (roughly 2,786px down the page), outside the top chip nav. Intentionally outside collapsed "More tools" so group code and link controls are one scroll away without accordion expansion.

## Target sizes, contrast, and privacy checks

- Link start button: 222.8 x 44 px (>= 24x24 pass).
- Group code Copy button: 71.7 x 40 px (>= 24x24 pass).
- Open LINK in WhatsApp link: 171.3 x 40 px (>= 24x24 pass).
- NOTE and FLAG template links: ~235 x 40 px (>= 24x24 pass).
- Hub status text contrast: 15.21:1 (pass).
- Panel shows one-time 8-char code with 10-minute expiry, no PII beyond group code in panel commands, regeneration replaces the pending code.
- CSV connectors (`care_notes`, `events`, `attendance`, `follow_ups`, `teaching_resources`) and planned connectors (`google_sheets`, `church_management`) remain intact and switchable; WhatsApp card has zero CSV inputs.

## Trace hygiene edits and model-free replay

`wat save` recorded volatile and race-prone steps; traces were edited at the source and recompiled only for the 8 new files (`wat compile <explicit 8 trace paths>`), never editing compiled `.spec.ts` directly:
1. All 8 traces: added `s2` URL checkpoint (`/leader` or `/pastor/care`) after demo sign-in click before `goto` so client-side sign-in redirect cannot clobber the target navigation (7 of 8 failed on replay without this).
2. Volatile random-code and wall-clock assertions (`RPPEPN3H`, `2JXX64LN`, exact `Expires at 11:12 PM` text, `LINK 7P3HZG2X` embedded in sentence) replaced with deterministic `whatsapp-pending-code` / static label visibility checks.
3. Removed one stray exploratory click on `"Who can see this?"` (a Prayer board disclosure below the WhatsApp panel) from `nadia` configured trace.

Model-free Playwright replay (`@playwright/test` Chromium, `BASE_URL` set to each spec's isolated fresh server, fresh copy of consented baseline store per spec, matching fake `WHATSAPP_*` env for configured specs, `/api/health` readiness check): **8 of 8 passed**. Replay trace files are committed in `web-agent-testers/traces/` and `web-agent-testers/tests/`. This report's screenshots are copied into tracked `docs/verification/m3/screenshots/` because `runs/` and `report/` are gitignored.
