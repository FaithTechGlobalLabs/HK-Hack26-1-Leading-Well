# Leader group care

A demo leader signs in from the landing page, sees their groups with a care snapshot and weekly
action list on `/leader`, and works in `/leader/care/group-demo`: share link and QR, leader
check-in, support request, prayer board, pulse, shared member check-ins, care timeline,
follow-ups with a status trail, and resources.

## Sub-features

- `leader-signin` signs in from the landing page and reaches `/leader` after the one-time consent gate.
- `leader-dashboard` shows the leader's group card, care snapshot and weekly action list.
- `leader-care-open` opens the group care workspace from the group card.
- `leader-checkin` submits a five-dimension leader check-in with a note.
- `leader-support` posts a leader support request that stays listed as Open.
- `leader-prayer` posts a leader prayer that appears on the leader prayer list.
- `leader-followup` creates a follow-up and moves its status Open → Contacted → Done → Open with a trail.

## How to get to it (user POV)

- Landing page `/` → `Continue as a leader` (`data-testid="demo-leader"`) → `/leader`.
- `/leader` group card → `Open care hub` (`data-testid="open-care-hub"`) → `/leader/care/group-demo`.
- Header navigation `My groups` returns to `/leader`; direct `/leader/care/group-demo` works while signed in as the demo leader.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`).
- Clear any saved staff cookie first with `node .claude/skills/verify-leading-well/scripts/drive.mjs reset`.
- Fresh seeded store: `group-demo` is Tuesday Night Care Group (owned by Leader Demo) and is the only group the demo leader sees; `group-demo-2` belongs to May Chan.
- The store starts with the staff consent gate unaccepted.

- **Sign in and dashboard.** Run `goto /`, `wait --testid demo-leader`, `click --testid demo-leader`, `wait --url /leader$`, `click --testid consent-accept --optional`, `wait --testid group-card`. `count --testid group-card` prints `1`. `text --testid weekly-digest-group-demo` contains `Check in with Ben after two missed meetings`, `Safety concern`, `Leader support request`, `Leader capacity low` and `Attendance dropped`.
- **Open group care.** Continue with `click --testid open-care-hub`, `wait --url group-demo$`, `wait --testid care-brief`. `text --testid member-share-link` contains `/care/demo-care`; when a crisis check-in exists on the group, `count --testid safety-alert` is at least `1` and its text starts `Someone may need care today`.
- **Leader check-in.** On `/leader/care/group-demo`: `click --testid pulse-walk-2`, `click --testid pulse-prayer-3`, `click --testid pulse-fellowship-3`, `click --testid pulse-peace-2`, `click --testid pulse-capacity-3`, `fill --testid pulse-note --value "I need support this week."`, `click --testid pulse-submit`, `wait --testid pulse-result`. `text --testid pulse-result` reads `Thank you. Your check-in has been sent.`
- **Support request.** `fill --selector '[data-testid="support-request-form"] textarea' --value "Please check in with me this week."`, `click --selector '[data-testid="support-request-form"] button'`, `wait --testid support-request-status`. `text --testid support-request-status` starts with `Open` and the form area lists `Please check in with me this week.`
- **Prayer.** `fill --testid prayer-text --value "Pray for wisdom this week."`, `click --testid prayer-submit`, `wait --testid prayer-result`. `text --testid prayer-result` reads `Thank you. Your prayer request has been posted.`; `text --testid leader-prayer-list` contains `Pray for wisdom this week.`
- **Create a follow-up.** `fill --selector '[data-testid="leader-follow-up-form"] input[name="title"]' --value "Check in with Sam"`, `fill --selector '[data-testid="leader-follow-up-form"] input[name="due_at"]' --value "2026-12-31"`, `check --selector '[data-testid="leader-follow-up-form"] input[name="share_with_pastor"]'`, `click --selector '[data-testid="leader-follow-up-form"] button'`, `wait --text "Check in with Sam"`. `count --text "Check in with Sam"` prints `1`.
- **Follow-up status trail.** For the seeded follow-up `ev-followup-1`: `text --testid follow-up-status-ev-followup-1` prints `Open`; `click --testid follow-up-mark-contacted-ev-followup-1`, `wait --count 1 --testid follow-up-trail-ev-followup-1`. The status now prints `Contacted` and `text --testid follow-up-trail-ev-followup-1` shows `Status history` and `Contacted · Leader Demo (Leader) · <date>`.
- **Confirm persistence and side effects.** In a new batch `goto /leader/care/group-demo`, `click --testid consent-accept --optional`, `wait --testid care-brief`, and confirm the new entries are still shown. Read-only store check: `node -e 'const d=require(process.argv[1]); const ev=d.evidence; console.log(JSON.stringify({checkin:ev.some(e=>e.kind==="checkin"&&e.note==="I need support this week."),support:ev.some(e=>e.kind==="support_request"&&e.message==="Please check in with me this week."),prayer:ev.some(e=>e.kind==="prayer"&&e.body==="Pray for wisdom this week."),followup:ev.some(e=>e.kind==="follow_up"&&e.title==="Check in with Sam")}))' "$VERIFY_RUN_DIR/demo-db.json"` prints all four `true`.
- **Proof.** With the browser on `/leader/care/group-demo` and `care-brief` visible, run these direct commands (the shell quotes the space-containing paths): `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/leader-care.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/leader-care.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`.

## Gotchas

- If a `demo_user` cookie is saved, `/` shows `Welcome back` instead of `demo-leader`. Run `drive.mjs reset` (or sign out from the header) before signing in.
- The consent gate (`consent-gate`, button `consent-accept`) appears on a fresh staff role and again after `Reset demo data`. Always `click --testid consent-accept --optional` before waiting for `group-card` or `care-brief`.
- `Reset demo data` keeps the current sign-in cookie and wipes stored consent, so staff pages show the gate again until accepted.
- The demo leader sees one group card (`group-card` count `1`); `group-demo-2` is not listed for them.
- The support request and follow-up forms are plain forms without testids on their fields; target inputs with CSS under the form's `data-testid`.
- Follow-up status changes are server actions; wait on the `follow-up-trail-<id>` count and the `follow-up-status-<id>` text, not a fixed delay. The seeded follow-up id is `ev-followup-1`; newly created ids are generated and must be read from the `follow-up-row-<id>` testid.
- Free text is PII-scrubbed; the strings above have no names and are stored unchanged. Do not put a person's name in a note if you intend to assert the stored text.
- A member crisis check-in appears here only as a redacted `safety-alert` (no name, note or scores). Do not try to verify the member's text on this page.
