-- AZCL: 2027 Arizona State Cornhole Championships confirmed
-- Adds a "Pre-party" partner role, fills in the championship card,
-- and lists Harrah's Ak-Chin (venue) and Dukes Roadhouse (pre-party).

alter table public.season_sponsors drop constraint if exists season_sponsors_role_check;
alter table public.season_sponsors add constraint season_sponsors_role_check
  check (role in ('Title sponsor','Presenting sponsor','Venue','Pre-party','Trophy sponsor','Sponsor','Vendor'));

update public.season_events set
  status      = 'set',
  title       = '2027 Arizona State Cornhole Championships',
  dates_text  = 'July 16–18, 2027',
  venue       = 'Harrah''s Ak-Chin Casino',
  city        = 'Maricopa',
  blurb       = 'The season finale of the Arizona Cornhole League. Kick off the weekend at the pre-party at Dukes Roadhouse on Thursday, July 15.',
  logo_path   = 'assets/state-champs-2027-save-the-date.jpg',
  starts_at   = '2027-07-16 09:00:00-07',
  theme_bg = '#0B0B0B', theme_text = '#F3E5B5', theme_accent = '#D4AF37', theme_highlight = '#D4AF37'
where slot = 7;

insert into public.season_sponsors (slot, role, name)
select 7, 'Venue', 'Harrah''s Ak-Chin Casino'
where not exists (select 1 from public.season_sponsors where slot = 7 and role = 'Venue');

insert into public.season_sponsors (slot, role, name)
select 7, 'Pre-party', 'Dukes Roadhouse · July 15'
where not exists (select 1 from public.season_sponsors where slot = 7 and role = 'Pre-party');
