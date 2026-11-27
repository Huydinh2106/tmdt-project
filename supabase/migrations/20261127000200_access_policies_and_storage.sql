do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'admin_regions', 'admin_units', 'admin_lineage', 'pois',
    'demographics_timeseries', 'h3_market_grid', 'layer_catalog',
    'custom_layer_features', 'sdss_scenarios', 'audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
  end loop;

  foreach table_name in array array[
    'admin_regions', 'admin_units', 'admin_lineage', 'pois', 'demographics_timeseries', 'h3_market_grid'
  ] loop
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy read_reference on public.%I for select to authenticated using (true)', table_name);
  end loop;
end;
$$;

grant select, update (display_name) on public.profiles to authenticated;
create policy read_own_profile on public.profiles for select to authenticated
using (id = (select auth.uid()));
create policy edit_own_profile on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, delete, insert (slug, name, description, kind, owner_id, sort_order),
  update (name, description, sort_order) on public.layer_catalog to authenticated;
create policy read_allowed_layers on public.layer_catalog for select to authenticated
using (owner_id is null or owner_id = (select auth.uid()));
create policy manage_own_custom_layers on public.layer_catalog for all to authenticated
using (kind = 'custom' and owner_id = (select auth.uid()))
with check (kind = 'custom' and owner_id = (select auth.uid()));

grant select, delete, insert (layer_id, geom, properties),
  update (geom, properties) on public.custom_layer_features to authenticated;
create policy manage_own_features on public.custom_layer_features for all to authenticated
using (exists (
  select 1 from public.layer_catalog c where c.id = layer_id and c.owner_id = (select auth.uid())
)) with check (exists (
  select 1 from public.layer_catalog c where c.id = layer_id and c.owner_id = (select auth.uid())
));

grant select, delete, insert (name, model, parameters),
  update (name, model, parameters) on public.sdss_scenarios to authenticated;
create policy manage_own_scenarios on public.sdss_scenarios for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public) values
  ('gis-uploads', 'gis-uploads', false),
  ('report-exports', 'report-exports', false);

create policy manage_own_uploads on storage.objects for all to authenticated
using (
  bucket_id = 'gis-uploads' and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'gis-uploads' and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy read_own_exports on storage.objects for select to authenticated
using (bucket_id = 'report-exports' and (storage.foldername(name))[1] = (select auth.uid())::text);
