begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

select has_column('public', 'pois', 'sector', 'pois.sector exists');
select has_column('public', 'pois', 'attributes', 'pois.attributes exists');
select col_type_is('public', 'pois', 'attributes', 'jsonb', 'pois.attributes is jsonb');

select throws_ok(
  $$insert into public.pois (name, category, source, external_id, geom, sector)
    values ('x', 'Nhà hàng', 'test', 'bad-sector', extensions.st_setsrid(extensions.st_makepoint(105.85, 21.03), 4326), 'F&B')$$,
  '23514',
  null,
  'sector rejects values outside the lowercase code format'
);

select throws_ok(
  $$insert into public.pois (name, category, source, external_id, geom, attributes)
    values ('x', 'Nhà hàng', 'test', 'bad-attrs', extensions.st_setsrid(extensions.st_makepoint(105.85, 21.03), 4326), '[]'::jsonb)$$,
  '23514',
  null,
  'attributes must be a JSON object'
);

select * from finish();
rollback;
