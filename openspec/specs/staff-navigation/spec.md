# staff-navigation Specification

## Purpose

Staff navigation keeps weekly care and grouped resources obvious for leaders and pastors without letting standalone AI chat tabs or prayer engagement counters crowd out care follow-through.

## Requirements

### Requirement: Primary header respects role link budget and omits standalone assistant chat

The primary staff header SHALL render at most four navigation links for pastors and at most four for leaders, MUST NOT render a link to `/assistant` among primary header links, and SHALL preserve existing header `data-testid` attributes.

#### Scenario: Leader header stays within budget

- **WHEN** a signed-in leader views the primary header
- **THEN** at most four primary links render and none points to `/assistant`

#### Scenario: Pastor header omits standalone assistant tab

- **WHEN** a signed-in pastor views the primary header
- **THEN** `/assistant` is absent from primary header links and at most four primary links render

### Requirement: Primary care KPI strips omit engagement counters

Primary care KPI strips on leader and pastor views SHALL NOT display prayer emoji reaction counts or member seen counts as headline metrics, while weekly care and outreach metrics remain unchanged.

#### Scenario: KPI strip shows care metrics only

- **WHEN** a pastor or leader opens a primary care overview
- **THEN** no KPI strip item displays reaction or seen counters

### Requirement: Navigation copy exists in both message catalogs

Every new or changed primary navigation label SHALL exist in both `en.json` and `zh-Hant.json` under an identical key tree, with English mirrored into `zh-Hant` for this milestone and copy hygiene rules respected.

#### Scenario: Catalog key parity holds

- **WHEN** message catalog and copy hygiene tests run
- **THEN** all navigation keys exist in both files with identical trees and pass copy hygiene checks
