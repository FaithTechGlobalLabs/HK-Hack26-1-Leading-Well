---
version: 1
slug: "app-src-app-page-tsx"
primary_target: "app/src/app/page.tsx"
related_targets: ["app/src/app/care/[token]/page.tsx","app/src/app/leader/page.tsx","app/src/app/leader/care/[groupId]/page.tsx","app/src/app/leader/seasons/[id]/page.tsx","app/src/app/pastor/care/page.tsx","app/src/app/pastor/care/[groupId]/page.tsx","app/src/app/pastor/hub/page.tsx","app/src/app/pastor/page.tsx","app/src/app/s/[token]/page.tsx"]
---

# Surface Brief: The Weekly Bulletin (Leading Well)

**THESIS** Leading Well reads like a well-set church bulletin and a pastor's care ledger: warm paper, deep pine ink, serif headlines, ruled ledger rows, tabular numerals, letterpress severity seals. One system, tuned per role. It refuses the cool blue SaaS-card look.

**OWN-WORLD** Paper canvas + pine/brass/seal-red tokens; Spectral display + Hanken Grotesk UI with Songti TC / PingFang HK CJK fallthrough; 14px cards with rule hairlines and a 1px letterpress shadow; severity shown as a solid seal-red / ochre / pine stamp.

**AUDIENCE / ROLE TUNING**
- Member and survey: warmest, single-column, 16px prose, 44px touch targets. Member page 640px; survey 600px.
- Leader: action-first ledger. Staff shell 1140px; care page uses a 7/5 desktop split with the rail first in DOM.
- Pastor: dense workbench. Stat strip, attention queue hero, compact hub with two-column imports and dated timeline + rail.

**PALETTE** `--paper #F5F0E6`, `--card #FFFCF5`, `--paper-deep #ECE4D4`, `--ink #1C2420`, `--ink-soft #58605A`, `--rule #D8CFBD`, `--primary #1E4A3C`, `--primary-hover #173B30`, `--primary-foreground #FDFBF5`, `--brass #B4862E` (decorative only), `--brass-ink #7A5814`, `--destructive/--crisis #A8322A`, `--crisis-wash #F3DDD6`, `--warning/--watch #7A5310`, `--watch-wash #F2E6CC`, `--success/--accent #1E4A3C`, `--steady-wash` soft pine. Semantic legend: crisis = seal-red stamp; watch/concern = ochre on watch wash; steady/ok = pine on steady wash; demo chip = brass wash + ink.

**TYPE** Display: Spectral 500/600/700, self-hosted latin woff2, CJK falls through to Songti TC / Songti SC / Noto Serif TC. UI/body: Hanken Grotesk 400/500/600, CJK falls through to PingFang HK / PingFang TC / Noto Sans TC / Microsoft JhengHei. Pinned scale tokens remain compact 13, body 14, prose 16, title 18, heading 24, display 32; add masthead 40px. zh-Hant uses 1.75 body leading and slight heading tracking.

**LAYOUT & SHAPES** Cards 14px radius, 1px rule hairline, `0 1px 0 rgba(28,36,32,.05)` letterpress shadow. Ledger rows use hairline dividers, right-aligned tabular numerals, one row-level action. Fields 10px radius, 44px height. Seal badges 6px radius.

**MOTION** `cubic-bezier(.2,.7,.2,1)`; 150ms hover/press, 240–500ms state and bar fills. Masthead fade+rise 420ms once per page. No per-card stagger. Global reduced-motion kill-switch retained. 2px pine focus ring.

**CONSTRAINTS** Copy and i18n keys unchanged; all `data-testid` preserved; privacy projection, PII scrub, imports, engine and API routes untouched. No new runtime dependencies. Avoid `.border` descendants inside `group-card`, `care-brief`, `member-share-link`, `leader-care-timeline` and `recommendation-card`; use wells, rings, and dividers instead.
