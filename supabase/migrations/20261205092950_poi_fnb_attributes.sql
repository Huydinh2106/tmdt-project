-- POI module (Người 3): sector and descriptive attributes for venues collected from WeMap.
-- Phase 1 loads F&B venues in Hà Nội (source = 'wemap', external_id = WeMap gid).
-- See docs/guides/03-the-poi-fnb-tien-do.md.

alter table public.pois
  add column if not exists sector text,
  add column if not exists attributes jsonb not null default '{}'::jsonb;

alter table public.pois
  add constraint pois_sector_format check (sector is null or sector ~ '^[a-z_]{2,32}$'),
  add constraint pois_attributes_object check (jsonb_typeof(attributes) = 'object');

comment on column public.pois.sector is 'Business sector code, e.g. fnb (food & beverage).';
comment on column public.pois.attributes is
  'Source attributes: address, housenumber, street, label, wemap_categories, osm_id, fetched_at, data_licence.';

create index if not exists pois_sector_category_idx on public.pois (sector, category);
