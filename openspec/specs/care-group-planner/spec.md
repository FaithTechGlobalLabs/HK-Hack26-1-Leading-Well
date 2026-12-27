# Care Group Planner Specification

## Purpose

Defines the anonymous Care Group Planner flow: season lifecycle, open survey submission privacy, aggregate needs computation, deterministic recommendations and session planning.

## Requirements

### Requirement: Season access and lifecycle

Season planning SHALL be accessible only to the owning leader or a pastor of the group's church; the owning leader MUST be able to create seasons, set status draft, open or closed, update target weeks from 1 to 52 and edit leader observations, and unauthorized access MUST fail with access or not-found behavior.

#### Scenario: Owner opens a season dashboard
- **WHEN** a leader opens a season belonging to a group they lead
- **THEN** the dashboard renders the survey link, needs, recommendations and session plans sections

#### Scenario: Another leader is denied
- **WHEN** a leader opens a season belonging to another leader's group
- **THEN** the page is not found and no season data is returned

#### Scenario: Target weeks are clamped
- **WHEN** a leader sets target weeks to 99
- **THEN** the stored target weeks is 52

### Requirement: Survey link only serves open seasons

The public survey route `/s/<token>` SHALL render the survey form only when the token matches the 1-64 character format and refers to a season with open status; a closed season MUST show the closed message and an unknown token the not-found message, and the route MUST disable search indexing and following.

#### Scenario: Open season renders survey
- **WHEN** a member opens a valid token for an open season
- **THEN** the survey form renders with the group and season names

#### Scenario: Closed season is refused
- **WHEN** the season status is closed
- **THEN** the page shows the closed title and body and no form

#### Scenario: Survey page is not indexed
- **WHEN** the survey page is served
- **THEN** its metadata disables indexing and following

### Requirement: Survey submission validates answers

Survey submission SHALL validate locale, bounded context strings, confidence and practice ratings, quiz answers, events, emotions, up to three interests, optional format, depth and preparation minutes, free text up to 2000 characters, sharing flag and display name; invalid payloads MUST return invalid and non-open seasons MUST return closed.

#### Scenario: Invalid rating is rejected
- **WHEN** a submission contains a confidence or practice value outside the allowed range
- **THEN** the result is not ok with error invalid and no response is stored

#### Scenario: Unknown values are filtered
- **WHEN** events, emotions or interests contain values outside the allowed vocabulary
- **THEN** stored answers keep only allowed values and report invalid only when structural limits are exceeded

#### Scenario: Closed season submission is rejected
- **WHEN** a submission targets a closed season
- **THEN** the result is not ok with error closed

### Requirement: Survey free text is scrubbed and crisis-checked

Survey free text SHALL be trimmed and scrubbed before any analysis or storage; only scrubbed text may be sent to the analysis model or stored, the keyword crisis check MUST run on the original text as a safety net, and empty text MUST store null free text with no crisis and no tags.

#### Scenario: Identifiers are removed before storage
- **WHEN** free text contains an email address or phone number
- **THEN** the stored free text and model input contain neither identifier

#### Scenario: Keyword crisis overrides missed analysis
- **WHEN** free text contains crisis keywords but the analysis reports no crisis
- **THEN** the stored response is flagged crisis

#### Scenario: Empty free text stores null
- **WHEN** free text is blank or whitespace only
- **THEN** stored free text is null with no crisis flag and no free-text tags

### Requirement: Survey sharing requires an explicit display name

A survey response SHALL be shared with the leader only when both the sharing flag is enabled and a non-empty trimmed display name is supplied; otherwise the response MUST store sharing false and display name null, while the crisis flag is stored independently.

#### Scenario: Sharing with name stores both
- **WHEN** a respondent enables sharing and supplies a display name
- **THEN** the response stores sharing true and that display name

#### Scenario: Sharing without name is dropped
- **WHEN** sharing is enabled but the display name is empty
- **THEN** the response stores sharing false and display name null

### Requirement: Season dashboard enforces k-anonymity and aggregate-only results

The season dashboard SHALL show group needs only when at least 3 responses exist and MUST show the k-guard message and disable recommendation generation below that threshold; group percentages MUST show counts instead until at least 5 responses exist, and the dashboard MUST expose aggregate counts, needs and recommendations with no member name, display name or raw free text.

#### Scenario: Below three responses hides breakdown
- **WHEN** a season has two responses
- **THEN** the needs panel shows the k-guard message, the generate button is disabled and no needs breakdown is rendered

#### Scenario: Below five responses shows counts
- **WHEN** a season has three or four responses
- **THEN** need shares render as counts rather than percentages

#### Scenario: Projection carries no member data
- **WHEN** season results are projected for the dashboard
- **THEN** the result contains response and crisis counts, the need profile and recommendations, with no display names or free text fields

### Requirement: Needs profile, hidden needs and leader observations

Needs SHALL be computed from member mastery (shrunk quiz accuracy blended 0.7/0.3 with confidence), practices, emotions, situations and free-text tags, aggregating tag need as 0.5 prevalence + 0.3 mean + 0.2 urgency; a tag at or above 0.45 MUST be listed as hidden when interest share is below 20% or the leader estimate is at least 0.3 below need, and leader observations on a 0-4 scale MUST map to the profile.

#### Scenario: Low-interest high-need tag is hidden
- **WHEN** a tag has need at least 0.45 and fewer than 20% of members selected it as an interest
- **THEN** it appears in hidden needs with reason low_interest

#### Scenario: Leader underestimate is hidden
- **WHEN** a tag has need at least 0.45 and the leader estimate is at least 0.3 lower
- **THEN** it appears in hidden needs with reason leader_underestimate

#### Scenario: Observations update leader estimates
- **WHEN** a leader saves an observation of 3 out of 4 for a tag
- **THEN** the recomputed profile records a leader estimate of 0.75 for that tag

### Requirement: Depth, tiering and format profiling

The group profile SHALL derive prayer depth from median member mastery blended with preferred depth, enable tiered questions when mastery spread is at least 0.35 or standard deviation exceeds 0.15, and record format shares and median preparation minutes from supplied member preferences.

#### Scenario: Mixed mastery enables tiered questions
- **WHEN** member mastery spread is at least 0.35
- **THEN** the profile enables tiered questions and the session plan carries tiered question tracks

#### Scenario: Depth target blends mastery and preference
- **WHEN** median mastery implies depth 1 and the average preferred depth is 3
- **THEN** the blended depth target is 2

### Requirement: Recommendations require minimum responses and respect catalog filters

Recommendation generation SHALL return insufficient_responses with no rows when fewer than 3 responses exist; eligible resources MUST be allowed in the church catalog, satisfy subscription access for the group, fit within the season target weeks, exclude recently used resources, and prefer the group's language while relaxing that filter when fewer than 3 matches exist.

#### Scenario: Fewer than three responses yields insufficient code
- **WHEN** a season has fewer than three responses
- **THEN** recommendation generation returns no recommendations and code insufficient_responses

#### Scenario: Blocked or inaccessible resources are excluded
- **WHEN** a resource is blocked, requires a subscription the group lacks, or exceeds target weeks
- **THEN** it never appears in recommendations

#### Scenario: Language filter relaxes when too narrow
- **WHEN** fewer than three allowed resources match the group locale
- **THEN** eligible resources in other languages are included

### Requirement: Recommendations rank, diversify and persist

Recommendation scoring SHALL fuse tag-overlap and vector rankings with reciprocal rank fusion at k=60, weight coverage 0.4, depth fit 0.15, interest 0.15, priority 0.15, format fit 0.1 and subtract repetition 0.05, then select up to 4 diverse resources; persisted rows MUST keep rank, score and breakdown, and rationale text MUST fall back to deterministic templates when AI is off or fails.

#### Scenario: Four ranked recommendations are stored
- **WHEN** generation succeeds for an eligible group
- **THEN** four or fewer recommendations are persisted with sequential ranks, scores and breakdowns

#### Scenario: Repeated coverage is penalised
- **WHEN** a candidate shares many tags previously covered by picked resources
- **THEN** its repetition penalty lowers its score

#### Scenario: Vector failure still yields recommendations
- **WHEN** vector ranking fails or is unavailable
- **THEN** the tag-only ranking still produces recommendations with template rationales

### Requirement: Picking, dismissing and rating recommendations

Picking a recommendation SHALL record picked feedback and save a session plan for that resource and the group profile in the selected or group locale; dismissing MUST record dismissed feedback, rating MUST clamp to 1-5 with an optional comment up to 1000 characters, and all actions MUST require access to the recommendation's season.

#### Scenario: Pick creates session plan
- **WHEN** a leader picks a recommendation
- **THEN** picked feedback is stored and a session plan for that resource appears in the plans section

#### Scenario: Dismiss marks the recommendation
- **WHEN** a leader dismisses a recommendation
- **THEN** dismissed feedback is stored on that recommendation

#### Scenario: Rating and comment are bounded
- **WHEN** a leader submits rating 9 and an oversized comment
- **THEN** the stored rating is 5 and the comment is truncated to 1000 characters

#### Scenario: Unauthorized feedback is rejected
- **WHEN** a user without access to the season tries to rate or pick a recommendation
- **THEN** the action fails and nothing is stored

### Requirement: Session plan generation uses deterministic fallback

Session plan generation SHALL produce title, opener, scripture references, tiered beginner, growing and mature questions, application and prayer focus for the resource and profile; when AI is disabled or fails, it MUST return the deterministic template plan in the requested locale.

#### Scenario: Plan respects locale and tiers
- **WHEN** a leader picks a resource with locale zh-Hant and tiered questions enabled
- **THEN** the saved plan is written in that locale with all three question tiers

#### Scenario: AI failure falls back to template
- **WHEN** AI plan generation throws or AI is disabled
- **THEN** the deterministic template plan is saved instead
