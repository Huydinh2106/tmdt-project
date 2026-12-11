-- Lớp cá nhân: màu hiển thị riêng cho từng lớp và xuất toàn bộ lớp ra GeoJSON.

-- NULL = dùng màu mặc định theo loại lớp (frontend `layerColors`).
alter table public.layer_catalog
  add column color text check (color is null or color ~ '^#[0-9a-f]{6}$');

comment on column public.layer_catalog.color is
  'Màu hiển thị riêng của lớp (#rrggbb, chữ thường). NULL dùng màu mặc định theo kind.';

-- Chủ lớp được đổi màu; RLS manage_own_custom_layers vẫn giới hạn chỉ lớp custom của chính họ.
grant update (color) on public.layer_catalog to authenticated;

-- Xuất mọi đối tượng của một lớp cá nhân thành FeatureCollection (không giới hạn theo khung nhìn).
-- Security invoker: RLS trên layer_catalog và custom_layer_features quyết định ai được đọc.
create function public.export_custom_layer(target_layer_id uuid)
returns jsonb language sql stable security invoker set search_path = extensions, pg_catalog as $$
  select jsonb_build_object(
    'type', 'FeatureCollection',
    'name', c.name,
    'features', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'type', 'Feature',
          'geometry', st_asgeojson(f.geom)::jsonb,
          'properties', f.properties
        )
        -- Bảng không có cột thứ tự; ctid giữ gần đúng thứ tự lúc nhập (tốt nhất có thể, không bảo đảm).
        order by f.created_at, f.ctid
      ) filter (where f.id is not null),
      '[]'::jsonb
    )
  )
  from public.layer_catalog c
  left join public.custom_layer_features f on f.layer_id = c.id
  where c.id = target_layer_id
    and c.kind = 'custom'
    and c.owner_id = (select auth.uid())
  group by c.id, c.name;
$$;

revoke all on function public.export_custom_layer(uuid) from public, anon, authenticated;
grant execute on function public.export_custom_layer(uuid) to authenticated, service_role;
