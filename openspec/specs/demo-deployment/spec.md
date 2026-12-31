# demo-deployment Specification

## Purpose

Defines how the hosted offline demonstration runs safely on serverless platforms without external credentials or durable shared storage, while preserving care privacy, navigation budgets, and clear operator boundaries.

## Requirements

### Requirement: Hosted offline demonstration serves core roles without external service credentials

The hosted demonstration deployment SHALL serve member, leader, and pastor demo flows end to end in offline demo mode with mock AI enabled and with external database, AI provider, and messaging credentials unset.

#### Scenario: Core demo flows run without external service secrets

- **WHEN** the hosted demonstration starts with offline demo mode and mock AI enabled and external database, AI, and messaging variables unset
- **THEN** member care link actions, leader outreach confirmation, weekly digest copy, leader resource library, and pastor care overview and hub flows complete without server errors

#### Scenario: Health endpoint reports demo and mock mode accurately

- **WHEN** an operator or health probe requests the health endpoint on the unconfigured hosted demonstration deployment
- **THEN** it responds with HTTP 200 reporting healthy status, demo storage, and mock AI

### Requirement: Demonstration state is ephemeral per serverless instance and safely resettable

On a serverless demonstration platform the offline demo store SHALL use platform temporary storage rather than the application working directory, SHALL seed built-in fixtures when the temporary store file is absent or stale, and SHALL support resetting demo data to fresh fixtures. Operators SHALL be informed that state is ephemeral per warm instance and is neither shared nor durable across cold starts.

#### Scenario: Cold-start instance seeds temporary storage

- **WHEN** a fresh hosted demonstration instance starts with no explicit demo data file override and no existing temporary store file
- **THEN** it creates a seeded store inside platform temporary storage with the current demo data version and serves the two seeded demo groups

#### Scenario: Warm-instance state resets cleanly and concurrent requests do not corrupt it

- **WHEN** concurrent requests read and mutate demo records and a user invokes the reset demo data action
- **THEN** every response completes without parse or corruption errors and subsequent reads observe the reset seed data

### Requirement: Unconfigured external integrations degrade safely

When optional messaging or assistant provider configuration is absent, the deployment SHALL still boot, pass health checks, and render affected staff panels and cards with clear not-configured status and no secret values. Messaging webhooks SHALL refuse processing with an HTTP 503 JSON response and make zero outbound network requests while unconfigured.

#### Scenario: Messaging variables unset returns 503 and clean UI states

- **WHEN** required messaging webhook variables are unset and a client calls the messaging webhook with a GET or POST request
- **THEN** both requests return HTTP 503 with a JSON body reporting `not_configured` with zero outbound network calls, the health endpoint continues returning HTTP 200, and the pastor hub card and leader link panel render clean not-configured status without secret values

#### Scenario: Assistant provider key unset returns clean service unavailable and stays out of primary navigation

- **WHEN** the optional assistant provider key is unset and a signed-in consenting staff member requests an assistant completion or views staff navigation
- **THEN** the assistant API responds with a clean error status such as HTTP 503 rather than an unhandled crash and standalone assistant chat is absent from the primary staff header

### Requirement: Demonstration preserves navigation and mobile task-flow budgets

Across demonstration flows primary staff header navigation SHALL remain at most four links per role and omit standalone assistant chat. Newly touched leader and pastor demonstration surfaces SHALL complete primary tasks at a 390px viewport width with zero horizontal overflow and zero uncaught page errors.

#### Scenario: Staff surfaces keep link cap and 390px reflow

- **WHEN** a leader or pastor navigates the leader care and resource library pages and pastor care and hub pages at 390px viewport width
- **THEN** primary staff header links number at most four per role, document width does not exceed viewport width, and no uncaught page error occurs
