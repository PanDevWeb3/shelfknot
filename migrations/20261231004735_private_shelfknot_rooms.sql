-- The Next server is the only database client. Invitations grant access
-- through the room API, never through PostgREST or a publishable key.
create table public.swap_rooms (
  code text primary key check (char_length(code) = 12),
  revision integer not null check (revision >= 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  expires_at timestamptz not null
);
create index swap_rooms_expiry on public.swap_rooms (expires_at);

alter table public.swap_rooms enable row level security;
revoke all privileges on public.swap_rooms from public, anon, authenticated;
grant select, insert, update, delete on public.swap_rooms to amplify_admin;
create policy "No client access to private rooms" on public.swap_rooms
  as restrictive for all to anon, authenticated using (false) with check (false);
