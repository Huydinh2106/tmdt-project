create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_regions (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  valid_during daterange not null check (not isempty(valid_during) and not lower_inf(valid_during)),
  source text not null,
  geom extensions.geometry(MultiPolygon, 4326),
  unique (code, valid_during)
);

create table public.admin_units (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  level text not null check (level in ('province', 'district', 'commune')),
  parent_id uuid references public.admin_units(id),
  region_id uuid references public.admin_regions(id),
  valid_during daterange not null check (not isempty(valid_during) and not lower_inf(valid_during)),
  source text not null,
  geom extensions.geometry(MultiPolygon, 4326) not null,
  check (parent_id is distinct from id),
  unique (level, code, valid_during)
);

create table public.admin_lineage (
  from_unit_id uuid not null references public.admin_units(id),
  to_unit_id uuid not null references public.admin_units(id),
  effective_on date not null,
  change_type text not null check (change_type in ('merged', 'split', 'renamed', 'reclassified', 'boundary_adjustment')),
  area_fraction numeric check (area_fraction between 0 and 1),
  source text not null,
  primary key (from_unit_id, to_unit_id, effective_on),
  check (from_unit_id <> to_unit_id)
);

create table public.pois (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  admin_unit_id uuid references public.admin_units(id),
  source text not null,
  external_id text not null,
  geom extensions.geometry(Point, 4326) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, external_id)
);

create table public.demographics_timeseries (
  id uuid primary key default gen_random_uuid(),
  admin_unit_id uuid not null references public.admin_units(id),
  period_start date not null,
  period_end date not null check (period_end > period_start),
  source text not null,
  population bigint check (population >= 0),
  households bigint check (households >= 0),
  income_per_capita_monthly_vnd numeric check (income_per_capita_monthly_vnd >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (admin_unit_id, period_start, period_end, source)
);

create table public.h3_market_grid (
  id uuid primary key default gen_random_uuid(),
  h3_index text not null check (h3_index ~ '^[0-9a-f]{15}$'),
  resolution smallint not null check (resolution between 0 and 15),
  period_start date not null,
  source text not null,
  geom extensions.geometry(MultiPolygon, 4326) not null,
  metrics jsonb not null default '{}' check (jsonb_typeof(metrics) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (h3_index, period_start, source)
);

create table public.layer_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('admin', 'demographics', 'poi', 'h3', 'custom')),
  owner_id uuid references auth.users(id) on delete cascade,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'custom') = (owner_id is not null)),
  unique (slug)
);

create table public.custom_layer_features (
  id uuid primary key default gen_random_uuid(),
  layer_id uuid not null references public.layer_catalog(id) on delete cascade,
  geom extensions.geometry(Geometry, 4326) not null,
  properties jsonb not null default '{}' check (jsonb_typeof(properties) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sdss_scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  model text not null check (model in ('ahp', 'huff', 'e2sfca', 'isochrone')),
  parameters jsonb not null default '{}' check (jsonb_typeof(parameters) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create index admin_regions_geom_gix on public.admin_regions using gist (geom);
create index admin_units_geom_gix on public.admin_units using gist (geom);
create index admin_units_valid_gix on public.admin_units using gist (valid_during);
create index admin_units_parent_idx on public.admin_units (parent_id);
create index admin_units_region_idx on public.admin_units (region_id);
create index admin_lineage_to_idx on public.admin_lineage (to_unit_id, effective_on);
create index pois_geom_gix on public.pois using gist (geom);
create index pois_admin_idx on public.pois (admin_unit_id);
create index demographics_latest_idx on public.demographics_timeseries (admin_unit_id, period_end desc, period_start desc, source);
create index h3_market_grid_geom_gix on public.h3_market_grid using gist (geom);
create index layer_catalog_owner_idx on public.layer_catalog (owner_id, sort_order);
create index custom_layer_features_geom_gix on public.custom_layer_features using gist (geom);
create index custom_layer_features_layer_idx on public.custom_layer_features (layer_id);
create index sdss_scenarios_owner_idx on public.sdss_scenarios (owner_id, updated_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);

create function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'pois', 'demographics_timeseries', 'h3_market_grid',
    'layer_catalog', 'custom_layer_features', 'sdss_scenarios'
  ] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', table_name);
  end loop;
end;
$$;

create function private.create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.create_profile() from public;
create trigger webgis_create_profile after insert on auth.users
for each row execute function private.create_profile();

insert into public.profiles (id)
select id from auth.users on conflict (id) do nothing;

insert into public.layer_catalog (slug, name, description, kind, sort_order) values
  ('dia-gioi', 'Địa giới hành chính', 'Ranh giới tỉnh và xã theo thời kỳ.', 'admin', 10),
  ('dan-so', 'Dân số và thu nhập', 'Chỉ tiêu dân số, hộ và thu nhập gần nhất theo địa giới.', 'demographics', 20),
  ('poi', 'Điểm quan tâm', 'Cửa hàng, doanh nghiệp và địa điểm.', 'poi', 30),
  ('h3', 'Lưới thị trường H3', 'Chỉ số thị trường theo ô lục giác.', 'h3', 40);
