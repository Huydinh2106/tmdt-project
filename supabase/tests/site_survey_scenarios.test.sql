begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'scenario-owner@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'scenario-other@example.test');

insert into public.site_survey_scenarios (owner_id, name, lng, lat, mode, radii_m) values
  ('00000000-0000-4000-8000-0000000000a2', 'Other site', 105.80, 21.02, 'single', array[1000]);

-- Anonymous sessions see nothing and cannot write.
set local role anon;
select throws_ok('select id from public.site_survey_scenarios', '42501', null,
  'Anonymous sessions cannot read scenarios');
select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('x', 105.8, 21.0, 'single', array[500])$q$,
  '42501', null, 'Anonymous sessions cannot save scenarios');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
set local role authenticated;

select lives_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m, category)
     values ('  Hát Môn  ', 105.63156, 21.0763, 'multi', array[5000, 500, 1000, 1000], 'Quán cà phê')$q$,
  'Owner saves a multi-ring scenario');
select is(
  (select radii_m from public.site_survey_scenarios where name = 'Hát Môn'),
  array[500, 1000, 5000],
  'Rings are sorted and de-duplicated; name is trimmed');
select is(
  (select owner_id from public.site_survey_scenarios where name = 'Hát Môn'),
  '00000000-0000-4000-8000-0000000000a1'::uuid,
  'Owner defaults to the signed-in user');
select ok(
  (select st_srid(geom) = 4326 and abs(st_x(geom) - 105.63156) < 1e-9 from public.site_survey_scenarios where name = 'Hát Môn'),
  'Center geometry is a lng/lat point in EPSG:4326');
select lives_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('Hưng Đạo', 105.66138, 20.97971, 'single', array[1700])$q$,
  'Owner saves a single-ring scenario');
select is((select count(*) from public.site_survey_scenarios), 2::bigint,
  'Owner only sees their own scenarios');

select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('bad', 105.6, 21.0, 'single', array[500, 1000])$q$,
  '23514', null, 'Single mode keeps exactly one ring');
select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('bad', 105.6, 21.0, 'multi', array[500, 1000, 2000, 3000, 5000])$q$,
  '23514', null, 'Multi mode keeps two to four rings');
select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('bad', 105.6, 21.0, 'single', array[50])$q$,
  '23514', null, 'Rings stay within 100 m – 25 km');
select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('bad', 2.35, 48.85, 'single', array[500])$q$,
  '23514', null, 'Centers outside Vietnam are rejected');
select throws_ok(
  $q$update public.site_survey_scenarios set radii_m = array[300] where name = 'Hưng Đạo'$q$,
  '42501', null, 'Saved rings cannot be edited, only re-saved');

update public.site_survey_scenarios set name = 'Hưng Đạo – 21B', note = 'Mặt đường' where name = 'Hưng Đạo';
select is((select note from public.site_survey_scenarios where name = 'Hưng Đạo – 21B'), 'Mặt đường',
  'Owner renames and annotates a scenario');

delete from public.site_survey_scenarios where name = 'Other site';
reset role;
select is((select count(*) from public.site_survey_scenarios where owner_id = '00000000-0000-4000-8000-0000000000a2'),
  1::bigint, 'Owner cannot delete another account''s scenario');

-- 50-scenario cap per account (two already saved above).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
set local role authenticated;
insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m)
select 'Bulk ' || g, 105.7, 21.0, 'single', array[500] from generate_series(1, 48) as g;
select throws_ok(
  $q$insert into public.site_survey_scenarios (name, lng, lat, mode, radii_m) values ('51st', 105.7, 21.0, 'single', array[500])$q$,
  '54000', null, 'Each account keeps at most 50 scenarios');
reset role;

select * from finish();
rollback;
