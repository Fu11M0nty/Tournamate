-- Stores organiser interest form submissions.
-- The public form writes through the Next.js API route using the service-role
-- key; no direct client-side insert policy is exposed.

create table if not exists interest_registrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organisation text not null,
  email text not null,
  phone text,
  sport text not null,
  tournament_type text not null,
  expected_format text not null,
  team_count text not null,
  location text,
  expected_date text,
  notes text,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  check (status in ('new', 'contacted', 'closed'))
);

alter table interest_registrations enable row level security;

create index if not exists interest_registrations_created_at_idx
  on interest_registrations (created_at desc);

create index if not exists interest_registrations_status_idx
  on interest_registrations (status);
