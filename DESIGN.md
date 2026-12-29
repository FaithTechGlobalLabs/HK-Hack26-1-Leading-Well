---
name: Leading Well
description: "Care workspace: cool canvas, white panels, indigo accent, icon tiles, and a Kanban prayer board."
colors:
  background: "oklch(0.966 0.005 247)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.948 0.008 247)"
  ink: "oklch(0.275 0.028 255)"
  ink-soft: "oklch(0.45 0.024 255)"
  rule: "oklch(0.916 0.012 250)"
  primary: "oklch(0.55 0.21 263)"
  primary-hover: "oklch(0.48 0.2 263)"
  primary-foreground: "oklch(0.99 0.004 250)"
  accent: "oklch(0.952 0.024 258)"
  warning: "oklch(0.52 0.13 65)"
  watch-wash: "oklch(0.965 0.035 88)"
  success: "oklch(0.52 0.145 150)"
  steady-wash: "oklch(0.95 0.035 150)"
  crisis: "oklch(0.577 0.22 27)"
  crisis-wash: "oklch(0.95 0.025 25)"
typography:
  family: "Hanken Grotesk, PingFang HK, Noto Sans TC, sans-serif"
  compact: "13px / 1.45"
  body: "14px / 1.5"
  prose: "16px / 1.6"
  title: "18px / 1.35"
  heading: "24px / 1.25"
  display: "32px / 1.15"
  masthead: "40px / 1.1 (fluid clamp 32px at narrow widths)"
rounded:
  badge: "6px"
  control: "12px"
  card: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "20px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 12px"
  badge-seal:
    backgroundColor: "{colors.crisis}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
---

# Design System: Leading Well

## Overview
**North Star: "The Care Workspace."**

Leading Well is measured against Planning Center's product craft: a calm, crisp workspace where white panels sit on a cool light canvas, an indigo accent carries actions and focus, icon tiles mark tools, and dense care data stays easy to scan. It keeps Leading Well's own identity: pastoral copy, bilingual English and Traditional Chinese, privacy-first member care, and a warm notice-board prayer wall as the member centrepiece.

The system is tuned by role without becoming three products. Members get a roomy, phone-first page with a Kanban prayer board. Leaders get a focused dashboard with a care brief, this week's actions, prayer board, and group pulse. Pastors get a dense triage overview, a per-group care brief, and a connector workbench. Survey and planner surfaces share the same panels, inputs, and type scale.

It refuses the old warm-paper bulletin look and the generic blue SaaS card wall: no serif display type, no beige paper canvas, no decorative brass, and no wall of identical bordered boxes.

**Key Characteristics:**
- Cool canvas with a faint indigo-to-violet top wash; pure white panels with a 1px hairline and a soft two-layer shadow.
- Hanken Grotesk everywhere, semibold tight-tracked headings, tabular numerals for data, 18px card titles.
- Indigo primary (`oklch(0.55 0.21 263)`) for actions, links, focus rings, and active navigation pills.
- Tinted icon tiles and deterministic monogram tiles (blue, green, amber, violet) for groups, people, and tools.
- Hairline-divided ledger rows inside white panels; status seals in red, amber, and green.
- Kanban notice board for the member prayer wall: New requests, Being prayed for, Answered.

## Colors
### Primary
- **Indigo** (`oklch(0.55 0.21 263)`): primary buttons, links, focus rings, active tab pills, bar fills. Hover uses `oklch(0.48 0.2 263)`.
- **Accent Wash** (`oklch(0.952 0.024 258)`): icon tiles, selected navigation pill, subtle highlight wells.

### Status
- **Seal Red** (`oklch(0.577 0.22 27)`): crisis stamps, safety alerts, destructive actions; surface tint `oklch(0.95 0.025 25)`.
- **Ochre** (`oklch(0.52 0.13 65)`): watch and concern text and meter fills; surface tint `oklch(0.965 0.035 88)`.
- **Pine Green** (`oklch(0.52 0.145 150)`): steady, allowed, answered states; surface tint `oklch(0.95 0.035 150)`.

### Neutral
- **Canvas** (`oklch(0.966 0.005 247)`): page background with a faint radial indigo/violet wash at the top.
- **Card** (`oklch(1 0 0)`): panels and sheets.
- **Muted** (`oklch(0.948 0.008 247)`): wells, insets, hover fills, table heads.
- **Ink** (`oklch(0.275 0.028 255)`): primary text.
- **Ink Soft** (`oklch(0.52 0.024 255)`): secondary text and labels.
- **Rule** (`oklch(0.916 0.012 250)`): hairlines and dividers.

### Named Rules
**The Seal Rule.** Severity is always a compact solid stamp (6px radius): seal red for crisis, ochre on watch wash for watch or concern, green on steady wash for ok. Never a rounded-full pill, never a colored left tab.

**The Tile Rule.** Icons and monograms sit in 8-10px rounded tiles with a soft status/accent fill. Tiles carry decoration, never text alone.

## Typography
**Family:** Hanken Grotesk for all interface and display text, falling through to PingFang HK / Noto Sans TC for Traditional Chinese. Headings are semibold with tight tracking (`-0.01em` to `-0.025em`); body stays at 14-16px.

### Hierarchy
- **Masthead** (fluid clamp 32px to 40px, 1.1, -0.02em): the single page h1 on staff surfaces.
- **Display** (fluid clamp 24px to 32px): member group name and hero copy.
- **Heading** (24px): section titles, card brief titles.
- **Title** (18px): card titles and stat values.
- **Prose** (16px / 1.6): member prayer bodies, survey reading copy.
- **Body** (14px / 1.5): interface copy, forms, buttons.
- **Compact** (13px): metadata, labels, table cells. Nothing renders below 13px.

Traditional Chinese body copy uses 1.75 line-height on `zh-Hant`, with slight positive heading tracking.

## Layout
- Staff shell: 1200px max width, 16px mobile / 24px desktop padding, 20-24px section gaps.
- Page mastheads sit above a hairline rule; actions sit right-aligned and wrap below the title on narrow screens.
- Leader care and pastor group care use an 8/4 twelve-column grid on desktop with the main column first on mobile (cards reorder with CSS order, DOM stays rail-first for landmark reading).
- Leader home and hub use a content column plus a 320-340px side rail on wide screens.
- Member care is a 1120px page: compact header, quick actions, support lines, privacy notice, a two-column form row on desktop, then the full-width Kanban prayer board. On mobile the forms stack and the board columns stack vertically.
- The header is sticky, white with blur, one row at 320px (wordmark becomes screen-reader-only below `sm` so brand mark, demo badge, menu, language toggle, and sign out fit).
- Spacing follows the 4, 8, 16, 24, 32px rhythm.

## Elevation & Depth
Panels are flat white sheets with a 1px rule hairline and a soft two-layer shadow (`0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.04)`). Wells are Muted fills without borders. Popovers and the mobile menu use one larger shadow (`0 8px 24px rgba(16,24,40,.12)`). The prayer board sits on a muted well; its cards carry a single soft shadow and lift slightly on hover.

### Named Rules
**The Calm Surface Rule.** Inside group cards, care briefs, share panels, care timelines, and recommendation cards, avoid additional bordered boxes. Use paper-deep wells, 1px rings, or hairline dividers instead (enforced by e2e).

## Shapes
Cards use 18px radius with a 1px ring and layered shadow (no hairline border). Inputs, selects, and buttons use 12px radius. Badges and severity seals use 6px radius. Navigation pills and the member Pray button are rounded-full. Segmented scales are a joined ledger block with a single 1px rule ring and hairline cell dividers, with the selected segment on Accent Wash and an indigo inset ring. List choices are rounded 10px rows with a 24px custom checkbox and an accent wash when selected. The page canvas is flat in both themes; the landing stage carries the gradient and dot-grid texture. `prefers-color-scheme: dark` swaps the token set to a near-black canvas, deep charcoal cards, brighter indigo primary, and darker status washes.

## Components
- **Buttons** are 44px tall by default with 12px radius and an indigo-to-violet gradient (`.btn-primary`) for the primary action on a flat indigo fill fallback. Outline buttons use Card fill, a rule hairline, and Muted hover. Secondary buttons use Accent Wash with indigo text. Ghost buttons stay quiet until hovered. Disabled state is Muted fill with Ink Soft text.
- **Header** has a gradient indigo-to-violet brand tile with a heart-handshake icon, white wordmark, amber demo pill, pill navigation tabs with an Accent Wash active state, segmented EN/繁中 toggle, and a ghost sign-out button.
- **Cards** are white sheets with 18px semibold titles, 14px Ink Soft descriptions, and generous 20px padding.
- **Inputs and selects** are 44px tall, Card-filled, rule-bordered, and 12px radius; selects draw their own chevron where `appearance: base-select` is unsupported. The landing hero adds a faint indigo dot-grid texture over its lavender-to-peach gradient. Focus shows a 2px indigo ring. Labels sit above the field in 14px medium Ink.
- **ChoiceGroup** provides joined segmented scales and list rows for surveys and pulse forms. Segmented cells fill indigo when selected and keep a sr-only native radio. Multi-select rows use 24px checkboxes.
- **SeverityBadge** is the 6px seal stamp used across care briefs, attention queues, and group lists.
- **Attention queue** rows pair a severity seal, the group or follow-up title and reason, and one right-aligned outline "Open group care" action.
- **Group and member tiles** use deterministic pastel monogram squares (blue, green, amber, violet) or initials circles for people.
- **Prayer board** is a Kanban notice board on a muted well: three columns (New requests, Being prayed for, Answered) with tinted headers, counts, and white prayer cards carrying the Pray heart button and seen count. A prayer moves from New to Being prayed for on the first pray and to Answered when marked answered. Columns stack on mobile so there is never horizontal page scroll.
- **Group journey** shows a horizontally scrollable row of week cards on narrow containers and a full table with sticky week column from `@2xl` up.
- **Ledger rows** are hairline-divided rows with a metadata line, the care item, and one right-aligned action with tabular numerals.

## Do's and Don'ts
### Do:
- Use Hanken Grotesk for mastheads, card titles, numerals, and body; use tabular numerals for all data.
- Use Canvas, Card, Muted, Accent Wash, and Rule for surfaces; indigo for action and focus.
- Keep one h1 and one `.page-enter` masthead per page.
- Keep 44px touch targets, 24px native checkboxes, and 13px minimum text.
- Preserve every existing `data-testid` and en / zh-Hant copy key.
- Show crisis support lines before thank-you copy and keep crisis surfaces in Crisis Wash.
- Keep `prefers-reduced-motion` disabling all transitions and animations.

### Don't:
- Don't use serif display type, brass text, warm beige paper fills, or blue-as-everything card walls.
- Don't use rounded-full pills for severity stamps.
- Don't add `.border` descendants inside the calm-surface panels; use wells, rings, or dividers.
- Don't add per-card entrance animations; only mastheads fade and rise once.
- Don't change privacy projection, PII scrubbing, import validation, or engine behavior as part of a visual pass.
