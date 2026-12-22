create table if not exists public.custom_airport_charts (
 id uuid primary key default gen_random_uuid(),
 icao text not null check (icao ~ '^[A-Z]{4}$'),
 airport_name text not null,
 iata text,
 title text not null,
 category text not null,
 url text not null check (url ~ '^https?://'),
 created_at timestamptz not null default now()
);
alter table public.custom_airport_charts enable row level security;
drop policy if exists "Staff can manage custom airport charts" on public.custom_airport_charts;
create policy "Staff can manage custom airport charts" on public.custom_airport_charts for all to authenticated using (public.has_staff_access()) with check (public.has_staff_access());
drop policy if exists "Authenticated users can view custom airport charts" on public.custom_airport_charts;
create policy "Authenticated users can view custom airport charts" on public.custom_airport_charts for select to authenticated using (true);
