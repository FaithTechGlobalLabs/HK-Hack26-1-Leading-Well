# Mobile navigation

Below the `sm` breakpoint the header's desktop navigation is hidden and a `Menu` button opens a
popover/dropdown list of the signed-in role's links; choosing a link navigates and closes the
menu.

## Sub-features

- `mobile-menu-open` opens the role's navigation panel from the header menu button at phone width.
- `mobile-menu-links` lists the signed-in role's links (`My groups` for a leader; `Care overview`, `Hub`, `Catalog` for a pastor).
- `mobile-menu-navigate` follows a link and closes the panel.

## How to get to it (user POV)

- Sign in on a phone-width viewport (`Continue as a leader` or `Continue as a pastor`); the header shows a `Menu` button with the desktop nav hidden.
- Choose `Menu`, then a link (`My groups`, `Care overview`, `Hub`, `Catalog`).

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`), fresh seed or `Reset demo data`.
- Use a phone-width viewport: pass `--viewport 390x844` before the command or `batch`.
- Clear saved staff cookies with `drive.mjs reset` before signing in.

- **Leader menu.** Run a batch with `node .claude/skills/verify-leading-well/scripts/drive.mjs --viewport 390x844 batch`: `goto /`, `click --testid demo-leader`, `wait --url /leader$`, `click --testid consent-accept --optional`, `wait --testid group-card`, `click --role button --name "Menu"`, `wait --testid mobile-nav-panel`, `text --testid mobile-nav-panel` prints `My groups`. `click --selector '[data-testid="mobile-nav-panel"] a:has-text("My groups")'` follows the link to `/leader` and closes the panel.
- **Panel closes after a link.** Run `node .claude/skills/verify-leading-well/scripts/drive.mjs --viewport 390x844 aria --path "$PROOF/leader-closed.aria.txt" > /dev/null`; the snapshot contains no `My groups` node (the closed popover leaves the accessibility tree). The panel element stays in the DOM, so `count --testid mobile-nav-panel` still prints `1`.
- **Pastor menu.** Reset cookies (still `--viewport 390x844`): `goto /`, `click --testid demo-pastor`, `wait --url /pastor/care$`, `click --testid consent-accept --optional`, `wait --testid pastor-care-page`, `click --role button --name "Menu"`, `wait --testid mobile-nav-panel`, `text --testid mobile-nav-panel` prints `Care overview`, `Hub`, `Catalog`. `click --selector '[data-testid="mobile-nav-panel"] a:has-text("Hub")'`, `wait --url /pastor/hub$`, `wait --testid hub-page`.
- **Proof.** With the mobile viewport on `/pastor/hub`, run `node .claude/skills/verify-leading-well/scripts/drive.mjs --viewport 390x844 screenshot --path "$PROOF/mobile-hub.png"` and the matching `aria --path ...`; keep the batch transcript as `$PROOF/journey.log`.

## Gotchas

- The desktop nav is `hidden sm:flex` and the mobile menu is `sm:hidden`: at the default 1280x900 viewport the `Menu` button is absent, so pass `--viewport 390x844`.
- The menu button has no testid; use `--role button --name "Menu"` (the label is localized with `--locale`). The panel has `data-testid="mobile-nav-panel"`; links are plain anchors inside it.
- The popover panel stays in the DOM after closing, so prove closure with an ARIA snapshot or screenshot, not `count --testid mobile-nav-panel`.
- At phone width the header demo badge renders the short `Demo` label and sign-out is an icon button (`aria-label="Sign out"`).
