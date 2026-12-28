---
name: Leading Well
description: "The Weekly Bulletin: warm paper, deep pine ink, serif headlines, and a pastor's care ledger."
colors:
  paper: "oklch(0.956 0.014 84.6)"
  card: "oklch(0.991 0.010 87.5)"
  paper-deep: "oklch(0.921 0.023 84.6)"
  ink: "oklch(0.251 0.014 163.6)"
  ink-soft: "oklch(0.480 0.014 153.4)"
  rule: "oklch(0.857 0.026 84.6)"
  primary: "oklch(0.373 0.055 169.8)"
  primary-hover: "oklch(0.322 0.046 170.7)"
  primary-foreground: "oklch(0.988 0.008 91.5)"
  brass: "oklch(0.649 0.116 79.8)"
  brass-ink: "oklch(0.484 0.092 79.7)"
  crisis: "oklch(0.494 0.155 28.1)"
  crisis-wash: "oklch(0.914 0.026 38.5)"
  warning: "oklch(0.474 0.093 74.9)"
  watch-wash: "oklch(0.928 0.037 86.2)"
  steady-wash: "oklch(0.927 0.015 158.2)"
typography:
  display:
    fontFamily: "Spectral, Songti TC, Songti SC, Noto Serif TC, serif"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Hanken Grotesk, PingFang HK, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  badge: "6px"
  control: "10px"
  card: "14px"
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
    padding: "24px"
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
**Creative North Star: "The Weekly Bulletin"**

Leading Well should read like a well-set church bulletin paired with a pastor's care ledger. The page is warm paper, the type is ink-dark and confident, and the eye moves down ruled rows instead of through a stack of interchangeable SaaS cards. Serif headlines carry the weekly rhythm; the interface stays quiet and legible for a leader checking their phone between meetings.

The system is tuned by role without becoming three different products. Members and survey respondents get the warmest, most spacious reading column. Leaders get an action-first ledger with the care snapshot and weekly list ahead of administration. Pastors get a denser workbench with a numeric strip, an attention queue, and a dated church timeline. In every role the same paper, pine, brass, and seal-red vocabulary applies.

It refuses the cool blue SaaS-card look: no default `#FDFCF9` canvas, no blue primary, no wall of identical `rounded-lg border shadow-sm` cards, and no admin form placed ahead of care.

**Key Characteristics:**
- Warm paper canvas with pine ink and hairline rules.
- Spectral serif display and headings; Hanken Grotesk interface text.
- Ledger rows, tabular numerals, and one row-level action.
- Letterpress stamps for severity: seal red, ochre, and pine.
- Role-tuned density inside one shared shell and token set.

## Colors
The palette is drawn from stationery and church print: warm paper, deep pine ink, brass for decoration, and seal red for crisis.

### Primary
- **Pine Ink** (`oklch(0.373 0.055 169.8)`): primary actions, links, focus rings, need bars, and steady-state text. Hover uses `oklch(0.322 0.046 170.7)`.
- **Brass** (`oklch(0.649 0.116 79.8)`): decorative accent only, used for progress fills and bullet markers. Never use brass for text. Use **Brass Ink** (`oklch(0.484 0.092 79.7)`) when accent-colored text is needed.

### Tertiary
- **Seal Red** (`oklch(0.494 0.155 28.1)`): crisis stamps, safety alerts, and destructive actions. Its surface tint is **Crisis Wash** (`oklch(0.914 0.026 38.5)`).
- **Ochre** (`oklch(0.474 0.093 74.9)`): watch and concern text and warning fills. Its surface tint is **Watch Wash** (`oklch(0.928 0.037 86.2)`).

### Neutral
- **Paper** (`oklch(0.956 0.014 84.6)`): page canvas.
- **Card** (`oklch(0.991 0.010 87.5)`): cards and sheets.
- **Paper Deep** (`oklch(0.921 0.023 84.6)`): wells, insets, and hover fills.
- **Ink** (`oklch(0.251 0.014 163.6)`): primary text.
- **Ink Soft** (`oklch(0.480 0.014 153.4)`): secondary text and placeholders.
- **Rule** (`oklch(0.857 0.026 84.6)`): hairlines and dividers.

### Named Rules
**The Seal Rule.** Severity is always a compact solid stamp: seal red for crisis, ochre on watch wash for watch or concern, pine on steady wash for ok. Never encode severity with a soft rounded pill or a colored left tab.

**The Brass Is Decoration Rule.** Brass never carries text. Use Brass Ink when an accent-colored label is required.

## Typography
**Display / Body / Label-Mono Fonts:** Spectral for display and headings, falling through to Songti TC for Traditional Chinese; Hanken Grotesk for interface and prose, falling through to PingFang HK and Noto Sans TC for CJK. Spectral gives the product its bulletin voice; Hanken keeps forms and ledgers clear at 13 to 16px.

### Hierarchy
- **Masthead** (Spectral, 600, 40px desktop / 32px mobile, 1.1 line-height, -0.015em): page h1 on staff surfaces.
- **Display** (Spectral, 600, 32px, 1.15 line-height): member group name and large numerals.
- **Heading** (Spectral, 600, 24px, 1.25 line-height): section and care brief titles.
- **Title** (Spectral, 600, 18px, 1.35 line-height): card titles and stat values.
- **Prose** (Hanken Grotesk, 400, 16px, 1.6 line-height): member prayer bodies and survey reading copy.
- **Body** (Hanken Grotesk, 400 or 500, 14px, 1.5 line-height): interface copy and forms.
- **Compact** (Hanken Grotesk, 400 or 500, 13px, 1.45 line-height): metadata, labels, and table cells. Nothing rendered below 13px.

Traditional Chinese body copy uses 1.75 line-height on `zh-Hant`, with slight positive heading tracking so Songti TC headings keep their rhythm.

## Layout
The staff shell is 1140px with a 12-column grid at large sizes. The leader care page and pastor group care page use a 7-column main and 5-column rail on desktop, with the rail first in DOM order. The member care link is a 640px single column; the survey is 600px. Member and survey touch controls are at least 44px tall.

Spacing follows a 4, 8, 16, 24, 32px rhythm. Group related controls tightly and separate sections generously. Page mastheads sit above a hairline rule; cards use 14px radius, 1px rule hairline, and a single 1px letterpress shadow. Ledger rows use top or bottom hairlines and right-aligned tabular numerals.

## Elevation & Depth
Depth is flat with letterpress cues rather than floating shadows: cards sit on paper with a 1px rule and `0 1px 0 rgba(28,36,32,.05)`. Wells use Paper Deep without a border. Mobile navigation uses one soft shadow (`0 4px 16px rgba(28,36,32,.12)`) because it floats above the page.

### Named Rules
**The Calm Surface Rule.** Inside group cards, care briefs, share panels, care timelines, and recommendation cards, avoid additional bordered boxes. Use Paper Deep wells, 1px rings, or hairline dividers instead.

## Shapes
Cards use 14px radius. Inputs, selects, and buttons use 10px radius. Badges and severity seals use 6px radius. Small controls such as paper pill buttons and URL chips use 8px radius. Segmented scales are a joined ledger block with a single 1px rule ring and hairline cell dividers. List choices are rounded 10px rows with a 24px native checkbox or radio and a pine wash when selected.

## Components
**Buttons** are 44px tall by default with 10px radius and pine fill for the primary action. Outline buttons use Card fill, a rule hairline, and Paper Deep hover. Secondary buttons use a soft pine wash. Ghost buttons are quiet until hovered. All variants share an explicit disabled state of Paper Deep fill and Ink Soft text rather than opacity reduction. Pressed buttons translate down 1px.

**Cards** are paper sheets with a hairline, 14px radius, and 1px letterpress shadow. Card titles use Spectral at the title step; descriptions use Hanken Grotesk at the body step in Ink Soft.

**Inputs and selects** are 44px tall, Card-filled, rule-bordered, and 10px radius with a faint inset shadow. Focus shows a 2px pine ring. Labels sit above the field in 14px medium Ink.

**ChoiceGroup** provides joined segmented scales and list rows for surveys and pulse forms. Segmented cells fill pine when selected and keep a sr-only native radio. Multi-select rows use 24px checkboxes.

**SeverityBadge** is the seal stamp used across care briefs, the attention queue, and group lists. It maps ok to steady, watch and concern to ochre watch wash, and crisis to solid seal red.

**PulseTrend** renders weekly averages as ruled rows with a tabular date, a pine or ochre bar, and a right-aligned numeric summary.

**Care brief and stat strip** summarize deterministic care signals. The staff strip is a hairline-divided numeric row; inside restricted panels the same data uses border-free Paper Deep wells.

**Ledger rows** are the product's signature list pattern: hairline dividers, a left metadata column or top metadata row, the care item in the middle, and one right-aligned action with tabular numerals.

## Do's and Don'ts
### Do:
- **Do** use Spectral for page mastheads, card titles, and big numerals.
- **Do** use Paper, Card, and Paper Deep for all surfaces and Rule for hairlines.
- **Do** keep one h1 and one `.page-enter` masthead per page.
- **Do** use 44px touch targets and 24px native checkboxes on member, survey, and staff forms.
- **Do** preserve every existing `data-testid` and all en / zh-Hant copy keys.
- **Do** show crisis support lines before thank-you copy and keep crisis surfaces in Crisis Wash.

### Don't:
- **Don't** use blue SaaS primary colors, pure white card walls, or uniform shadowed `rounded-lg border` stacks.
- **Don't** use brass for text or warning ochre as a body text color.
- **Don't** add `.border` descendants inside the calm-surface panels; use wells, rings, or dividers.
- **Don't** use rounded-full pills for severity or status stamps.
- **Don't** add per-card entrance animations; only the masthead fades and rises once.
- **Don't** change copy, message keys, privacy projection, PII scrubbing, import validation, or engine behavior as part of a visual pass.
