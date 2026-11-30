-- AZ Player Passport: badges given by clubs and the AZCL admin, plus award requests from clubs.
-- Run once in the Supabase SQL editor. Safe to run again.
--
-- badge_key values
--   Club recognition for players (clubs or admin): pom, fundraising-legend, helpful-hands
--   Vendor recognition (clubs or admin):           vom, event-sponsor, fundraiser-supporter, community-partner
--   Admin only:                                    azcl-partner (vendors), hall-of-fame, azscc, copper-club, fpi,
--                                                  player-oty, woman-oty, junior-oty, senior-oty, amateur-oty
-- Club collector and 2027 milestone badges are not stored here: they come from the AZCL Scoreholio seasons.

create table if not exists public.badge_awards (
  id         uuid primary key default gen_random_uuid(),
  badge_key  text not null check (badge_key in (
               'pom','fundraising-legend','helpful-hands',
               'vom','event-sponsor','fundraiser-supporter','community-partner','azcl-partner',
               'hall-of-fame','azscc','copper-club','fpi','player-oty','woman-oty','junior-oty','senior-oty','amateur-oty')),
  player_id  uuid references public.players(id) on delete cascade,
  vendor_id  uuid references public.vendors(id) on delete cascade,
  club_id    uuid references public.clubs(id) on delete set null,   -- the club that gave it; empty = given by the AZCL
  year       int check (year between 1990 and 2100),
  month      int check (month between 1 and 12),
  note       text check (char_length(note) <= 300),
  created_by text default lower(coalesce(auth.jwt() ->> 'email', '')),
  created_at timestamptz not null default now(),
  check ((player_id is null) <> (vendor_id is null))
);
-- One Player of the Month and one Vendor of the Month per club per month
create unique index if not exists badge_awards_one_per_month
  on public.badge_awards (club_id, badge_key, year, month) where badge_key in ('pom','vom');
create index if not exists badge_awards_player on public.badge_awards (player_id);
create index if not exists badge_awards_vendor on public.badge_awards (vendor_id);

alter table public.badge_awards enable row level security;
drop policy if exists "anyone sees badges" on public.badge_awards;
drop policy if exists "admins give badges" on public.badge_awards;
drop policy if exists "clubs give club badges" on public.badge_awards;
drop policy if exists "admins edit badges" on public.badge_awards;
drop policy if exists "admins remove badges" on public.badge_awards;
create policy "anyone sees badges" on public.badge_awards for select using (true);
create policy "admins give badges" on public.badge_awards for insert to authenticated with check (public.is_admin());
-- Club directors give their club's badges. They can't edit or remove them: they ask the AZCL admin instead.
create policy "clubs give club badges" on public.badge_awards for insert to authenticated with check (
  club_id is not null and public.is_club_manager(club_id) and (
    (player_id is not null and badge_key in ('pom','fundraising-legend','helpful-hands')) or
    (vendor_id is not null and badge_key in ('vom','event-sponsor','fundraiser-supporter','community-partner'))
  )
);
create policy "admins edit badges"   on public.badge_awards for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins remove badges" on public.badge_awards for delete to authenticated using (public.is_admin());
grant select on public.badge_awards to anon, authenticated;
grant insert, update, delete on public.badge_awards to authenticated;

-- Requests from club directors: Hall of Fame nominations, new club badge ideas, badge removals, special requests
create table if not exists public.award_requests (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid references public.clubs(id) on delete set null,
  kind       text not null check (kind in ('hall-of-fame','new-badge','remove-badge','special')),
  subject    text check (char_length(subject) <= 120),   -- the player or vendor it's about, if any
  details    text not null check (char_length(details) between 1 and 2000),
  created_by text default lower(coalesce(auth.jwt() ->> 'email', '')),
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.award_requests enable row level security;
drop policy if exists "clubs send award requests" on public.award_requests;
drop policy if exists "clubs see own award requests" on public.award_requests;
drop policy if exists "admins update award requests" on public.award_requests;
drop policy if exists "admins delete award requests" on public.award_requests;
create policy "clubs send award requests" on public.award_requests for insert to authenticated
  with check (handled = false and club_id is not null and public.is_club_manager(club_id));
create policy "clubs see own award requests" on public.award_requests for select to authenticated
  using (public.is_admin() or (club_id is not null and public.is_club_manager(club_id)));
create policy "admins update award requests" on public.award_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete award requests" on public.award_requests for delete to authenticated using (public.is_admin());
grant select, insert, update, delete on public.award_requests to authenticated;
