-- WhatsApp leader sender bindings. Append-only; code authored under task 1.1 approval.
-- Applying to any database remains a separate human operator gate.
-- Deny-default RLS: zero anon/authenticated/public policies; service-role server access only.

create table whatsapp_leader_bindings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  church_id uuid not null references churches (id) on delete cascade,
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  pending_code text check (pending_code is null or length(pending_code) between 6 and 10),
  pending_expires_at timestamptz,
  verified_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint whatsapp_leader_bindings_state_check check (
    (phone_e164 is not null and verified_at is not null and pending_code is null)
    or (phone_e164 is null and pending_code is not null and pending_expires_at is not null)
  )
);

create unique index whatsapp_leader_bindings_active_phone_idx
  on whatsapp_leader_bindings (phone_e164)
  where revoked_at is null and phone_e164 is not null;

create unique index whatsapp_leader_bindings_active_user_idx
  on whatsapp_leader_bindings (user_id)
  where revoked_at is null and phone_e164 is not null;

create unique index whatsapp_leader_bindings_pending_code_idx
  on whatsapp_leader_bindings (pending_code)
  where pending_code is not null and revoked_at is null;

create index whatsapp_leader_bindings_user_idx on whatsapp_leader_bindings (user_id);

alter table whatsapp_leader_bindings enable row level security;
revoke all on table public.whatsapp_leader_bindings from anon, authenticated;
