-- Film roll access requests and grants. One row per email.
-- Applied by scripts/db-migrate.mjs (safe to re-run).
-- Statements are separated by ";" and a blank line (see scripts/db-migrate.mjs).

do $$ begin
  create type film_access_status as enum ('pending', 'approved', 'denied', 'revoked');
exception when duplicate_object then null;
end $$;

create table if not exists film_access (
  email        text primary key
               check (email = lower(btrim(email)) and email like '%@%'),
  name         text,               -- Apple sends a name only on first sign-in
  provider     text not null
               check (provider in ('google', 'apple', 'manual', 'env_import')),
  status       film_access_status not null,
  note         text check (char_length(note) <= 280),
  requested_at timestamptz,        -- null for manual and imported grants
  decided_at   timestamptz,
  notified_at  timestamptz,        -- when this request was emailed to Clay
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists film_access_pending_idx
  on film_access (requested_at) where status = 'pending';
