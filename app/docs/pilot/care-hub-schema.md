# Care hub schema

The care hub has two tables in `app/supabase/migrations/20261218010000_care_hub.sql` and `20261218010100_care_hub_rls.sql`.

## Tables

- `care_links`: member capability links. `token` is the primary key, with `church_id`, `group_id`, `active` and `created_at`. Only active links resolve through RPCs.
- `care_evidence`: one row per evidence item keyed by `(church_id, dedupe_key)`. `kind` is checked against `checkin`, `prayer`, `care_note`, `support_request`, `event`, `attendance`, `follow_up`. Typed details live in `payload`, while `author_role`, `crisis`, `visibility`, `share_with_leader`, `share_with_pastor`, `status`, `completed_at`, `resolved_at`, `prayed_count` and `consent_version` are indexed query columns. `source` stores the native or import provenance.

## Row level security

- `care_evidence` has no direct select policy and no select grant for `anon` or `authenticated`. Reads happen only through the redacted SECURITY DEFINER RPCs below.
- `care_links` and `connector_runs` keep their select policies for authenticated staff.
- Authenticated users cannot insert or update `care_evidence` directly. Writes go through validated RPCs or the service role.

## Member-link RPCs

- `get_care_link(token)` returns only an active link, plus its group name and locale for the zero-login member page.
- `list_group_prayers(token)` returns only group-visible, non-crisis prayers for the link group; the member page reads the board through it.
- `submit_care_prayer(token, payload)` and `submit_care_checkin(token, payload)` reject unknown or inactive tokens, scope rows to the link church and group, store privacy flags and `consent_version`, and are executable only by `service_role`.
- `increment_prayed(prayer_id, token)` increments a group-visible non-crisis prayer in the link group.

## Redacted read paths

- `evidence_for_leader(group_id)` returns a group leader's rows for a group in the caller's church. An anonymous member crisis or contact check-in is reduced to a flag row with null note, default scores, and null name. Unshared non-crisis member check-ins and other leaders' check-ins are hidden.
- `evidence_for_pastor(church_id)` returns a pastor's own-church rows with the same redaction rules for unshared crisis check-ins and prayers, and hides other unshared personal rows (including unshared leader prayers and check-ins).

The app also runs `projectForViewer` after loading rows, so privacy is enforced at both the database boundary and the projection layer.
