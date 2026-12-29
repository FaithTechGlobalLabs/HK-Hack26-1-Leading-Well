---
name: Leading Well
description: "Pulse: a young, modern care workspace with violet-to-fuchsia gradients, aurora washes, bento tiles, and playful micro-interactions."
colors:
  background: "oklch(0.972 0.014 300)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.955 0.02 300)"
  ink: "oklch(0.27 0.045 295)"
  ink-soft: "oklch(0.46 0.035 295)"
  rule: "oklch(0.92 0.025 300)"
  primary: "oklch(0.606 0.25 292)"
  primary-deep: "oklch(0.49 0.24 278)"
  primary-foreground: "oklch(0.99 0.004 300)"
  accent: "oklch(0.955 0.03 300)"
  warning: "oklch(0.52 0.13 65)"
  watch-wash: "oklch(0.965 0.035 88)"
  success: "oklch(0.52 0.145 150)"
  steady-wash: "oklch(0.95 0.035 150)"
  crisis: "oklch(0.577 0.22 27)"
  crisis-wash: "oklch(0.95 0.025 25)"
typography:
  family: "Outfit (display), Rubik (body), PingFang HK / Noto Sans TC, sans-serif"
  compact: "13px / 1.45"
  body: "14px / 1.5"
  prose: "16px / 1.6"
  title: "18px / 1.35"
  heading: "24px / 1.25"
  display: "32px / 1.15"
  masthead: "40px / 1.1 (fluid clamp 32px at narrow widths)"
rounded:
  badge: "full (pill)"
  control: "full (pill) / 14px fields"
  card: "22px"
  tile: "18px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundImage: "gradient(135deg, primary, primary-deep)"
    textColor: "{colors.primary-foreground}"
    rounded: "full"
    height: "44px"
    padding: "0 16px"
  button-primary-hover:
    filter: "brightness(1.1)"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "full"
    height: "44px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "20px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "14px"
    height: "44px"
    padding: "0 12px"
  badge-pill:
    backgroundColor: "{colors.crisis}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.badge}"
    padding: "2px 10px"
---

# Design System: Leading Well — Pulse

## Overview
**North Star: "Pulse — care with energy."**

Leading Well is a church care workspace for members, small-group leaders, and pastors. The Pulse direction makes it feel young and modern without losing pastoral trust: violet-to-fuchsia gradients carry actions and identity, a soft aurora wash (violet → pink → cyan) sits behind the page and inside hero surfaces, white panels float as generously rounded bento tiles, and small, purposeful micro-interactions make the product feel alive.

The system is tuned by role without becoming three products. Members get an aurora hero, a phone-first bottom dock, and a Kanban prayer board. Leaders get a split dashboard with a weekly action list and a bento care brief. Pastors get a tile row, attention queue, and two-column early-warning briefs. Survey, assistant, hub, and planner surfaces share the same tokens and components.

**Key Characteristics:**
- Lilac canvas (`oklch(0.972 0.014 300)`) with a fixed radial aurora wash (pink at top-right, violet at top-left), opaque white panels with large radii.
- Outfit for display headings (semibold/bold, tight `-0.025em` to `-0.045em` tracking) and Rubik for UI and body copy. Traditional Chinese falls back to PingFang HK/TC.
- Violet primary (`oklch(0.606 0.25 292)`) with a violet → indigo gradient for primary buttons, active pills, and icon tiles; fuchsia (`oklch(0.62 0.24 330)`) marks the gradient end and celebration accents.
- Bento tiles: separate rounded-`18px` stat tiles instead of a joined ledger; hairline rings with a soft violet-tinted two-layer shadow.
- Pill badges and pill controls; 22px card radius, 14px input radius.
- Motion is small and tactile: press scale, hover lift, heart pop on pray; nothing decorative loops, and `prefers-reduced-motion` disables it all.

## Colors
### Primary
- **Violet** (`oklch(0.606 0.25 292)`): primary buttons, links, focus rings, active pills, bar fills. Hover deepens with brightness; the gradient runs to **Indigo Deep** (`oklch(0.49 0.24 278)`).
- **Fuchsia** (`oklch(0.62 0.24 330)`): gradient partner for icon tiles, brand mark, and aurora blobs.
- **Accent Wash** (`oklch(0.955 0.03 300)`): lilac wells, selected segments, icon tile fills, highlight surfaces.

### Status
- **Seal Red** (`oklch(0.577 0.22 27)`): crisis stamps, safety alerts, destructive actions; surface tint `oklch(0.95 0.025 25)`.
- **Ochre** (`oklch(0.52 0.13 65)`): watch and concern text and meter fills; surface tint `oklch(0.965 0.035 88)`.
- **Pine Green** (`oklch(0.52 0.145 150)`): steady, allowed, answered states; surface tint `oklch(0.95 0.035 150)`.

Crisis and safety surfaces always stay solid and calm — never gradient-filled, never aurora-backed, and never relying on color alone.

### Neutral
- **Canvas** (`oklch(0.972 0.014 300)`): page background with the fixed aurora wash.
- **Card** (`oklch(1 0 0)`): panels and sheets.
- **Muted** (`oklch(0.955 0.02 300)`): wells, insets, hover fills, table heads.
- **Ink** (`oklch(0.27 0.045 295)`): primary text.
- **Ink Soft** (`oklch(0.46 0.035 295)`): secondary text and labels.
- **Rule** (`oklch(0.92 0.025 300)`): hairlines and dividers.

### Named Rules
**The Solid Crisis Rule.** Crisis banners, safety alerts, and redaction notices keep solid `crisis-wash` fills, `crisis` text, and no decoration. Gradients are for brand, actions, and calm surfaces only.

**The Gradient Rule.** Gradients appear only on brand marks, primary buttons, active navigation pills, icon tiles, and decorative aurora blobs. Body text always sits on an opaque or near-opaque surface with 4.5:1 contrast.

## Typography
**Family:** Outfit for all display and heading text; Rubik for body, labels, and forms. Both are bundled locally as variable `.woff2` files (OFL) in `src/app/fonts/`. Traditional Chinese falls through to PingFang HK / PingFang TC / Noto Sans TC.

### Hierarchy
- **Masthead** (fluid clamp 32px to 40px, 1.1, `-0.035em`): the single page h1 on staff surfaces.
- **Display** (fluid clamp 24px to 32px): member group name and landing hero.
- **Heading** (24px): section titles, card brief titles.
- **Title** (18px): card titles and stat values.
- **Prose** (16px / 1.6): member prayer bodies, survey reading copy.
- **Body** (14px / 1.5): interface copy, forms, buttons.
- **Compact** (13px): metadata, labels, table cells. Nothing renders below 13px.

Traditional Chinese body copy uses 1.75 line-height on `zh-Hant`, with slight positive heading tracking.

## Layout
- Staff shell: 1200px max width, 16px mobile / 24px desktop padding, 20-24px section gaps.
- Page mastheads sit above a hairline rule; actions sit right-aligned and wrap below the title on narrow screens.
- Leader home: 8/4 twelve-column grid on wide screens with the "New group" card sticky in the side rail.
- Leader care and pastor group care: 8/4 twelve-column grid on desktop with the main column first on mobile (cards reorder with CSS order, DOM stays rail-first for landmark reading). Pastor overview puts early-warning briefs in two columns on wide screens.
- Member care is a 1120px page: aurora hero card, support lines, privacy notice, a two-column form row on desktop, then the full-width Kanban prayer board. On mobile the forms stack, the board columns stack, and a floating bottom dock links to Share a prayer, One-minute check-in, and Group prayer board; the page reserves bottom padding so the dock never hides content.
- The header is sticky with a translucent card fill, one row at 320px (wordmark becomes screen-reader-only below `sm`), a pill nav with a gradient active pill, and the EN/繁中 toggle.
- Spacing follows the 4, 8, 16, 24, 32px rhythm.

## Elevation & Depth
Panels are flat white sheets with a 1px ring hairline and a soft two-layer violet-tinted shadow (`0 1px 2px rgba(46,16,101,.04), 0 18px 40px -20px rgba(46,16,101,.3)`). Stat and well tiles use a tighter shadow (`0 12px 28px -18px`). Wells are Muted/lilac fills without borders. Popovers and the mobile menu use one larger shadow. The prayer board sits on a muted well; its cards lift 2px on hover (`pulse-lift`).

### Named Rules
**The Calm Surface Rule.** Inside group cards, care briefs, share panels, care timelines, and recommendation cards, avoid additional bordered boxes and rounded-full pills. Use tinted wells, rings, or hairline dividers instead (enforced by unit tests for the care brief and wells).

**The Aurora Rule.** Aurora gradients are allowed on the member hero, the care-brief header, the landing stage, and the fixed page wash. Text on them is always Ink in light mode and near-white in dark mode.

## Shapes
Cards use 22px radius; bento stat tiles and feature cards use 18px; icon tiles and QR panels use 14px; inputs and selects use 14px; buttons, navigation pills, badges, and the member dock links use pill (`rounded-full`) shapes. Segmented scales are a joined ledger block with a single 1px rule ring and hairline dividers, with the selected segment on Accent Wash and a violet inset ring. List choices are rounded 10px rows with a 24px custom checkbox. `prefers-color-scheme: dark` swaps to a deep violet-black canvas, charcoal-violet cards, brighter violet primary, and darker status washes.

## Components
- **Buttons** are pill, 44px tall by default, with a violet → indigo gradient and violet glow for primary actions. Outline buttons use Card fill with a rule hairline; secondary buttons use Accent Wash with violet text; ghost buttons stay quiet until hovered. Disabled buttons drop the gradient, fill with Muted, and show Ink Soft. All buttons press-scale to 0.97.
- **Header** has a rounded-11px violet-to-fuchsia brand tile with a heart-handshake icon, Outfit bold wordmark, lilac demo pill, pill navigation tabs with a gradient active pill, segmented EN/繁中 toggle, and a ghost round sign-out button.
- **Cards** are white sheets with Outfit headings, Rubik body, and 20px padding.
- **Inputs and selects** are 44px tall, Card-filled, rule-bordered, and 14px radius; focus shows a 2px violet ring. Labels sit above the field in 14px medium Ink.
- **ChoiceGroup** provides joined segmented scales and list rows for surveys and pulse forms. Segmented cells fill lilac when selected and keep a sr-only native radio; multi-select rows use 24px checkboxes.
- **Badge / SeverityBadge** render as pills (OpenUI Tag) in red, amber, and green; they remain the only way severity is labeled.
- **StatStrip** renders bento tiles in both variants: separate rounded-18px white tiles with 18px gaps and hover lift. The `wells` variant stays border-free for use inside care briefs.
- **SectionNav** is a sticky blurred strip of pill anchor chips; the active chip uses the gradient with white text.
- **Attention queue** sits on a soft violet-wash gradient card; rows pair a tinted icon tile, severity pill, title/reason, and one right-aligned outline "Open care group" pill.
- **Group and member tiles** use deterministic gradient monogram squares (violet/fuchsia, teal, amber, indigo) or gradient initials circles for people.
- **Prayer board** is a Kanban notice board on a muted well: three columns (New requests, Being prayed for, Answered) with tinted headers, counts, and white prayer cards with a pill Pray heart button (heart-pop micro-interaction) and seen count. Columns stack on mobile so there is never horizontal page scroll.
- **Member dock** is a floating pill glass bar on mobile with three anchors (Share a prayer, One-minute check-in, Group prayer board).
- **Group journey** shows a horizontally scrollable row of week cards on narrow containers and a full table with sticky week column from `@2xl` up.
- **Landing stage** is a large aurora gradient panel with a dot grid, fluid gradient headline, a live prayer-board preview card, and four bento feature cards.

## Motion
- Mastheads fade and rise once (`page-enter`, 280ms).
- Buttons press-scale (`pulse-press`, 120ms); tiles and cards lift 2px (`pulse-lift`, 180ms, disabled on touch pointers).
- Re-centering a prayer triggers `heart-pop` on the heart icon (360ms) and the count updates after refresh.
- Section-nav active pills transition color/shadow (150ms).
- Everything is disabled under `prefers-reduced-motion`, including hover lift and press scale.

## OpenUI integration
The app is themed and partly built on OpenUI (`@openuidev/react-ui`). `src/app/globals.css` imports `@openuidev/react-ui/layered/styles/index.css` right after Tailwind. `src/components/openui-provider.tsx` wraps the root layout in OpenUI's `ThemeProvider` and maps Leading Well tokens onto OpenUI roles: canvas and card surfaces, ink text, primary/accent actions, status washes and borders, 13/14/16px typography with Rubik body and Outfit headings, radii, and a violet/fuchsia chart palette. `useSystemThemeMode()` keeps light and dark in step with `prefers-color-scheme`.

OpenUI components used across the static UI:
- **Tag** for `Badge` (pill severity seals, status) and for catalog tags, care-brief signals, pastor signals and hidden-needs chips.
- **Button** inside the app `Button` primitive (default → primary, outline/secondary → secondary, ghost/link → tertiary, destructive → primary destructive); icon-only buttons stay plain.
- **BarChartCondensed** for the Group Journey two-series chart and the Pulse Trend chart, through `src/components/charts/openui-chart.tsx`.
- **Table** primitives for the three scorecard tables, with the container set to `!overflow-visible !rounded-none !border-0` so the app's focusable scroll region keeps horizontal keyboard scrolling.
- **Accordion** for hub data-source connectors, **Steps** for care-brief next steps, **Callout** for the season crisis banner.
- **AgentInterface** on `/assistant` with `openuiChatLibrary`, `fetchLLM` against `/api/assistant`, and `disableThemeProvider` so the single root provider owns theming.

## Do's and Don'ts
### Do:
- Use Outfit for mastheads, card titles, and stat numerals; use Rubik for body and form text; use tabular numerals for all data.
- Use Canvas, Card, Muted, Accent Wash, and Rule for surfaces; violet gradients for brand/actions/active pills.
- Keep one h1 and one `.page-enter` masthead per page.
- Keep 44px touch targets, 24px native checkboxes, and 13px minimum text.
- Preserve every existing `data-testid` and en / zh-Hant copy key.
- Show crisis support lines before thank-you copy and keep crisis surfaces solid in Crisis Wash.
- Keep `prefers-reduced-motion` disabling all transitions, animations, hover lift, and press scale.

### Don't:
- Don't put aurora or gradients behind crisis/safety content or body text.
- Don't add decorative looping animations or per-card entrance animations; only mastheads fade and rise once.
- Don't add bordered boxes or `rounded-full` pills inside the care brief; use wells, rings, or dividers instead.
- Don't rely on color alone for status; keep the severity pill text.
- Don't use fonts or icons that add new network requests; bundle local `.woff2` files and use Lucide SVG icons.
