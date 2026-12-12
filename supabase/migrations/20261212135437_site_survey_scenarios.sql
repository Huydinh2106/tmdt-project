-- Saved radius-survey scenarios (single ring or 2–4 concentric rings) for comparing 2–3 candidate sites.
-- Rows are private to their owner; comparisons recompute metrics live through
-- analyze_buffer_zone / analyze_multi_ring_buffer, so `summary` is only a preview captured at save time.

create table public.site_survey_scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  place_label text check (place_label is null or char_length(place_label) <= 200),
  lng double precision not null check (lng between 100 and 118),
  lat double precision not null check (lat between 6 and 24),
  geom extensions.geometry(Point, 4326)
    generated always as (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)) stored,
  mode text not null check (mode in ('single', 'multi')),
  radii_m integer[] not null,
  ring_metric_mode text not null default 'band' check (ring_metric_mode in ('band', 'cumulative')),
  category text check (category is null or char_length(category) between 1 and 80),
  as_of_date date not null default current_date,
  summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(summary) = 'object' and octet_length(summary::text) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_survey_scenarios_ring_count check (
    (mode = 'single' and cardinality(radii_m) = 1)
    or (mode = 'multi' and cardinality(radii_m) between 2 and 4)
  ),
  constraint site_survey_scenarios_radius_range check (100 <= all (radii_m) and 25000 >= all (radii_m))
);

comment on table public.site_survey_scenarios is
  'Private radius-survey scenarios (center, single or multi-ring radii, POI category) saved per user for site comparison.';

create index site_survey_scenarios_owner_idx on public.site_survey_scenarios (owner_id, updated_at desc);
create index site_survey_scenarios_geom_gix on public.site_survey_scenarios using gist (geom);

-- Sort and de-duplicate rings before the check constraints run, and cap each account at 50 scenarios.
create function private.prepare_site_survey_scenario()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.radii_m := (
    select array_agg(distinct r order by r)
    from unnest(new.radii_m) as r
    where r is not null
  );
  if new.radii_m is null then
    raise exception 'Scenario needs at least one radius' using errcode = '22023';
  end if;
  new.name := btrim(new.name);

  if tg_op = 'INSERT' and (
    select count(*) from public.site_survey_scenarios s where s.owner_id = new.owner_id
  ) >= 50 then
    raise exception 'Scenario limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke execute on function private.prepare_site_survey_scenario() from public;

create trigger prepare_site_survey_scenario
before insert or update on public.site_survey_scenarios
for each row execute function private.prepare_site_survey_scenario();

create trigger set_updated_at
before update on public.site_survey_scenarios
for each row execute function private.set_updated_at();

alter table public.site_survey_scenarios enable row level security;
revoke all on public.site_survey_scenarios from public, anon, authenticated;
grant all on public.site_survey_scenarios to service_role;

grant select, delete on public.site_survey_scenarios to authenticated;
grant insert (name, note, place_label, lng, lat, mode, radii_m, ring_metric_mode, category, as_of_date, summary)
  on public.site_survey_scenarios to authenticated;
-- The site itself (center, rings, category) is the scenario's identity; only labels and the preview refresh.
grant update (name, note, ring_metric_mode, as_of_date, summary)
  on public.site_survey_scenarios to authenticated;

create policy manage_own_site_survey_scenarios on public.site_survey_scenarios
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
