# Church Auth and Onboarding Specification

## Purpose

Defines account roles and sign-in across hosted Supabase and offline demo modes: email magic links, auth callback routing, demo sessions, first-time church creation or invite-code joining, and page-level role and group access guards.

## Requirements

### Requirement: Two account roles scoped to a church

Every signed-in application user MUST have role `pastor` or `leader`, belong to exactly one church, and carry an id, email, display name and locale; a hosted auth user without a profile MUST NOT be treated as a signed-in application user.

#### Scenario: Profile maps to an application user

- **WHEN** a hosted user has a profile row with role pastor and a church id
- **THEN** the current user carries that role and church scope

#### Scenario: Missing profile is not signed in

- **WHEN** a hosted auth user exists but has no profile
- **THEN** the repository returns no current user

### Requirement: Hosted magic-link sign-in and callback routing

Email sign-in SHALL validate the address format, require Supabase configuration and request a magic link redirecting to `/auth/callback`; the callback MUST exchange the code for a session, redirect to `/?error=auth` on missing configuration, code, error parameter or exchange failure, and route signed-in users by profile to `/pastor/care` for pastors, `/leader` for leaders, `/onboarding` without a profile or `/ops/pilot` for allowlisted operators without a profile.

#### Scenario: Invalid or unconfigured email sign-in

- **WHEN** a visitor submits an invalid email or sign-in runs without Supabase configured
- **THEN** the action returns the matching error code and sends no link

#### Scenario: Callback rejects bad code

- **WHEN** `/auth/callback` is requested without Supabase configuration or with an error parameter or failed exchange
- **THEN** the response redirects to `/?error=auth`

#### Scenario: Callback routes by profile role

- **WHEN** a leader exchanges a valid magic-link code
- **THEN** the response redirects to `/leader`

#### Scenario: Allowlisted operator without profile routes to ops

- **WHEN** an allowlisted operator exchanges a valid code before having a profile
- **THEN** the response redirects to `/ops/pilot`

### Requirement: Demo sign-in, reset and sign-out stay offline

When Supabase is not configured, demo sign-in SHALL set the `demo_user` cookie to the demo pastor or leader and redirect them to `/pastor/care` or `/leader`; demo reset MUST restore seeded demo data, sign-out MUST clear demo or operator cookies, and all demo-only mutations MUST throw when Supabase is configured.

#### Scenario: Demo pastor signs in

- **WHEN** a visitor uses demo pastor sign-in while Supabase is unconfigured
- **THEN** the demo session cookie is set and the response redirects to `/pastor/care`

#### Scenario: Demo reset restores seed data

- **WHEN** a visitor triggers demo reset
- **THEN** the demo store is reseeded and the response redirects to `/`

#### Scenario: Hosted mode rejects demo sign-in

- **WHEN** demo sign-in is invoked with Supabase configured
- **THEN** the action throws and sets no demo cookie

### Requirement: Onboarding only serves authenticated hosted users without profiles

`/onboarding` SHALL redirect to `/` when Supabase is unconfigured or no hosted auth user exists, and MUST redirect to `/leader` when the user already has an application profile. A valid 1-64 character `pilot_key` matching `[A-Za-z0-9_-]` MUST look up an active pilot church and display its name alongside the onboarding forms.

#### Scenario: Signed-out visitor cannot onboard

- **WHEN** `/onboarding` is opened in demo mode or without a hosted session
- **THEN** the response redirects to `/`

#### Scenario: Existing profile skips onboarding

- **WHEN** a hosted user with a profile opens `/onboarding`
- **THEN** the response redirects to `/leader`

#### Scenario: Pilot key shows the church name

- **WHEN** an unprofiled hosted user opens `/onboarding?pilot_key=demo-pilot-key`
- **THEN** the matching active pilot church name appears in the onboarding notice

### Requirement: Create or join a church with bounded RPC calls

Onboarding actions SHALL reject blank church names or invite codes with `required`, pass locale with the name or code to the Supabase `create_church` or `join_church` RPC, map duplicate-profile and cross-church errors to localized codes and other RPC failures to `create_failed` or `join_failed`; creating MUST redirect to `/pastor/care` and joining MUST redirect to `/leader`.

#### Scenario: Blank fields return required

- **WHEN** a pastor submits a blank church name or a leader submits a blank invite code
- **THEN** the action returns the required error and calls no RPC

#### Scenario: Pastor creates a church

- **WHEN** a hosted user submits a new church name and locale
- **THEN** the church is created with a pastor profile and the response redirects to `/pastor/care`

#### Scenario: Duplicate membership is explained

- **WHEN** an already-profiled user tries to create or join another church
- **THEN** the form shows the localized already-in-church or already-in-other-church error

#### Scenario: Leader joins with invite code

- **WHEN** a hosted user submits a valid church invite code
- **THEN** a leader profile is created for that church and the response redirects to `/leader`

### Requirement: Page guards redirect by session and role

Page loading SHALL redirect unauthenticated visitors to `/` or to `/onboarding` when a hosted auth user lacks a profile, MUST send users with the wrong role away from restricted pages, and MUST treat missing or unauthorized groups as not found. Group access SHALL be allowed only to the group's owning leader or a pastor of the same church.

#### Scenario: Unauthenticated page request redirects to landing

- **WHEN** a signed-out visitor opens a protected page
- **THEN** the response redirects to `/`

#### Scenario: Unprofiled hosted user redirects to onboarding

- **WHEN** a hosted session without a profile opens a protected page
- **THEN** the response redirects to `/onboarding`

#### Scenario: Pastor-only page redirects leaders

- **WHEN** a signed-in leader opens a pastor-only page
- **THEN** the response redirects to `/leader`

#### Scenario: Leader-only page redirects pastors

- **WHEN** a signed-in pastor opens a leader-only page
- **THEN** the response redirects to `/pastor/care`

#### Scenario: Unauthorized group is not found

- **WHEN** a leader requests a group they do not own or a pastor requests a group from another church
- **THEN** the page responds not found
