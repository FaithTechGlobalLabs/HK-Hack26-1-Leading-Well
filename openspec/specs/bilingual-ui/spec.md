# Bilingual UI Specification

## Purpose

Defines request-scoped English and Traditional Chinese UI: locale resolution without route segments, message catalog parity and usage checks, the language toggle, localized care text and copy hygiene.

## Requirements

### Requirement: Request-scoped locale resolution without locale routes

The application SHALL support only `en` and `zh-Hant`, resolve locale per request from a valid `locale` cookie first, then the first supported `Accept-Language` tag, and fall back to `en`; it MUST map English tags to `en` and Chinese tags to `zh-Hant`, ignore unsupported values and MUST NOT expose a `[locale]` route segment.

#### Scenario: Locale cookie wins

- **WHEN** the `locale` cookie is `zh-Hant` and the browser sends `Accept-Language: en`
- **THEN** the resolved locale is `zh-Hant`

#### Scenario: Accept-Language maps base languages

- **WHEN** no locale cookie is present and the browser sends `Accept-Language: zh-HK, en;q=0.8`
- **THEN** the resolved locale is `zh-Hant`

#### Scenario: Unsupported input falls back to English

- **WHEN** the cookie and Accept-Language header contain no supported locale
- **THEN** the resolved locale is `en`

#### Scenario: Pages stay outside locale-prefixed routes

- **WHEN** routes are enumerated under `app/src/app`
- **THEN** no dynamic `[locale]` segment exists and pages render at their normal paths

### Requirement: Root layout and forms use the resolved locale and Hong Kong timezone

The root layout SHALL set the document language, provide the resolved locale and message catalog to client components, and the request configuration MUST load the matching catalog with timezone `Asia/Hong_Kong` while falling back to English for unsupported locales.

#### Scenario: Document language follows the locale

- **WHEN** a request resolves to `zh-Hant`
- **THEN** the root HTML language is `zh-Hant` and both server and client components translate through next-intl

#### Scenario: Hong Kong timezone is configured

- **WHEN** date formatting uses the request configuration
- **THEN** the timezone is `Asia/Hong_Kong`

### Requirement: Message catalogs keep identical keys and cover every used key

The English and Traditional Chinese catalogs at `messages/en.json` and `messages/zh-Hant.json` MUST have identical flattened key trees, and every literal translation key passed to a namespace-bound translator in source MUST exist in the catalog; new UI strings MUST be added to both files.

#### Scenario: Catalog key parity is enforced

- **WHEN** one catalog gains a key missing from the other
- **THEN** the messages test fails listing the mismatch

#### Scenario: Missing source key is detected

- **WHEN** a component calls a literal translation key absent from both catalogs
- **THEN** the messages test fails with the missing key

#### Scenario: Template keys resolve as wildcards

- **WHEN** a component calls a dynamic template key such as `tagStatus.${status}`
- **THEN** the test accepts it when a matching prefixed key exists in the namespace

### Requirement: Language toggle switches and persists locale

The header language toggle SHALL present English and Traditional Chinese choices with pressed state, invoke the locale action to store the normalized choice in the `locale` cookie for one year with path `/` and lax same-site policy, revalidate the layout and refresh the view.

#### Scenario: Toggle shows the active language

- **WHEN** the current locale is `en`
- **THEN** the English button is pressed and the Chinese button is not

#### Scenario: Switching locale persists the choice

- **WHEN** a user selects Traditional Chinese
- **THEN** the `locale` cookie is set to `zh-Hant`, the layout revalidates and the page refreshes in Chinese

#### Scenario: Unsupported toggle value falls back

- **WHEN** the locale action receives an unsupported value
- **THEN** it stores `en`

### Requirement: Care-domain text uses localized English and Chinese pairs

Care-domain localized content SHALL use the shape `{ en: string; zh: string }`; deterministic summaries, signal labels and suggestion labels MUST hold both English and Traditional Chinese text, with UI copy choosing by active locale while persisted rows keep both variants.

#### Scenario: Summary stores both languages

- **WHEN** a care group analysis is produced
- **THEN** its summary contains non-empty `en` and `zh` strings

#### Scenario: Chinese UI selects the Chinese variant

- **WHEN** the active locale is `zh-Hant`
- **THEN** rendered care labels and summaries use the `zh` field

### Requirement: Copy hygiene bans dashes, filler and legacy wording

Catalogs, TSX files, consent copy, survey questions and catalog parsing text MUST avoid em dashes, spaced en dashes, filler or marketing words, fake live or scroll cues and legacy pilot or engineering-demo headings, and the privacy notice and survey share hint MUST keep their required phrasing about group totals only.

#### Scenario: Em dash in a catalog value fails

- **WHEN** English or Chinese copy contains an em dash
- **THEN** the copy hygiene test fails naming the file and key

#### Scenario: Filler or legacy demo wording fails

- **WHEN** a TSX component or catalog contains banned filler or legacy pilot wording
- **THEN** the copy hygiene test fails

#### Scenario: Share hint remains consistent

- **WHEN** the copy hygiene tests inspect the messages
- **THEN** the English share hint says sharing is group totals only and does not promise name-based sharing
