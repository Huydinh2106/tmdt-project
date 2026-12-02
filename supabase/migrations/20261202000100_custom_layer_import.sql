-- Import a GeoJSON FeatureCollection as a private custom layer in one transaction.
-- Security invoker keeps the layer_catalog and custom_layer_features RLS policies in force.
create function public.import_custom_layer(layer_name text, collection jsonb)
returns jsonb language plpgsql volatile security invoker set search_path = extensions, pg_catalog as $$
declare
  current_user_id uuid := (select auth.uid());
  clean_name text := btrim(coalesce(layer_name, ''));
  feature_count integer;
  new_layer public.layer_catalog%rowtype;
  extent box2d;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(clean_name) not between 1 and 80 then
    raise exception 'Layer name must contain 1 to 80 characters' using errcode = '22023';
  end if;
  if collection is null or jsonb_typeof(collection) <> 'object'
    or collection->>'type' is distinct from 'FeatureCollection'
    or jsonb_typeof(collection->'features') is distinct from 'array' then
    raise exception 'GeoJSON must be a FeatureCollection' using errcode = '22023';
  end if;

  feature_count := jsonb_array_length(collection->'features');
  if feature_count not between 1 and 5000 then
    raise exception 'FeatureCollection must contain 1 to 5000 features' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(collection->'features') f
    where jsonb_typeof(f) <> 'object' or f->>'type' is distinct from 'Feature'
      or jsonb_typeof(f->'geometry') is distinct from 'object'
  ) then
    raise exception 'Every feature needs a geometry object' using errcode = '22023';
  end if;

  insert into public.layer_catalog (slug, name, description, kind, owner_id, sort_order)
  values ('u-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16), clean_name,
    'Lớp riêng nhập từ GeoJSON.', 'custom', current_user_id, 200)
  returning * into new_layer;

  begin
    insert into public.custom_layer_features (layer_id, geom, properties)
    select new_layer.id,
      st_setsrid(st_geomfromgeojson((f->'geometry')::text), 4326),
      case when jsonb_typeof(f->'properties') = 'object' then f->'properties' else '{}'::jsonb end
    from jsonb_array_elements(collection->'features') f;
  exception when others then
    raise exception 'Invalid GeoJSON geometry: %', sqlerrm using errcode = '22023';
  end;

  select st_extent(geom) into extent from public.custom_layer_features where layer_id = new_layer.id;
  if st_xmin(extent) < -180 or st_xmax(extent) > 180 or st_ymin(extent) < -90 or st_ymax(extent) > 90 then
    raise exception 'Coordinates must be WGS84 longitude/latitude (EPSG:4326)' using errcode = '22023';
  end if;

  return jsonb_build_object('id', new_layer.id, 'slug', new_layer.slug, 'name', new_layer.name,
    'features', feature_count,
    'bbox', jsonb_build_array(st_xmin(extent), st_ymin(extent), st_xmax(extent), st_ymax(extent)));
end;
$$;

revoke all on function public.import_custom_layer(text, jsonb) from public, anon, authenticated;
grant execute on function public.import_custom_layer(text, jsonb) to authenticated, service_role;
