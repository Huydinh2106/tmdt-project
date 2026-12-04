# Hướng dẫn 04: Module Lưới thị trường H3

- **Phụ trách:** Minh (Người 4)
- **Nhánh Git:** `feat/h3`
- **Phạm vi yêu cầu:** `H3-01`, `H3-02`, `H3-03`, `H3-04`
- **Tài liệu gốc cần đọc kèm:** `AGENTS.md`, `docs/product-specification.md`, `docs/TEAM_MODULE_GUIDE.md`

## 1. Khởi tạo môi trường (Supabase Cloud dùng chung)

Cả nhóm dùng **100% backend Supabase Cloud `tmdt-project` (`ttimfsuhvwvojklwrtbm`)** — không chạy Docker hay Supabase local.

```powershell
git fetch origin
git checkout -b feat/h3 origin/main

cd frontend
npm ci
# Tạo frontend/.env.local từ .env.example và điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY của Cloud chung + WEMAP_WEB_TOKEN
npm run dev
```

> **Quy tắc Cloud chung:** KHÔNG sửa schema/RLS/RPC trực tiếp trên Supabase Dashboard và KHÔNG tự chạy `db push --remote` hay `db reset --remote`. Khi cần thêm RPC mới (`npx --yes supabase@3.4.0 migration new h3_dataset_metadata`), bổ sung test vào `supabase/tests/` (CI GitHub Actions tự chạy `supabase test db` trên PR) rồi gửi PR để Huy duyệt và đẩy lên Cloud chung.

## 2. Ranh giới tệp (Anti-Conflict)

### CHỈ sửa / tạo tệp trong phạm vi sau
- `frontend/src/features/h3/`:
  - `types.ts`
  - `repository.ts`
  - `h3-panel.tsx`
  - `h3-detail.tsx`
  - Có thể tạo thêm component chú giải/bộ lọc con, store cục bộ (`store.ts`) hoặc CSS riêng (`h3.css`) ngay trong thư mục này.
- Nếu cần thêm RPC lấy metadata kỳ/độ phân giải/nguồn (`SELECT DISTINCT` thay cho query `limit 500` khi dữ liệu lớn): tạo migration mới bằng `npx --yes supabase@3.4.0 migration new h3_dataset_metadata` (`SECURITY INVOKER`, chỉ `grant execute` cho `authenticated, service_role`).

### KHÔNG sửa các tệp dùng chung
- `frontend/src/features/map/components/map-workspace.tsx`
- `frontend/src/features/map/components/map-canvas.tsx`
- `frontend/src/features/map/components/detail-drawer.tsx`
- `frontend/src/features/map/components/map-workspace.css`
- `frontend/src/features/map/providers/wemap-provider.ts`
- `frontend/src/features/layers/layer-panel.tsx`
- Các migration đã tồn tại trong `supabase/migrations/`.

## 3. Hợp đồng tích hợp đã cắm sẵn

- **Quy tắc zoom >= 8:** `get_layer_geojson`, `LayerPanel` và `MapCanvas` đã tự chặn tải ô H3 dưới zoom 8 và hiện hướng dẫn phóng to.
- **Đồng bộ bộ lọc H3 xuống WeMap:**
  ```ts
  useFilterStore.getState().setH3Filter({ periodStart, resolution, source, metric });
  useMapStore.getState().setLayerSetting("h3", { visible: true });
  ```
  RPC `get_layer_geojson` tự lọc đúng **1 kỳ duy nhất** (mặc định kỳ mới nhất nếu chưa chọn), 1 độ phân giải, 1 nguồn và trích sẵn `metricValue` (kiểu số hoặc `null`) ra top-level property.
- **Tùy biến thang màu & chú giải trực tiếp trên WeMap mà không sửa `wemap-provider.ts`:**
  ```ts
  useMapStore.getState().setLayerChoropleth("h3", {
    property: "metricValue",
    stops: [[0, "#204d4c"], [5, "#28766c"], [20, "#35a38a"], [50, "#77f2c7"]],
    fallbackColor: "#2c3d46", // màu cho ô thiếu dữ liệu (null)
    label: "Số POI theo ô",
    unit: "POI",
  });
  ```
- **Chi tiết ô H3:** Bấm vào một ô trên bản đồ sẽ tự mở `H3Detail`.
- **Bảng DB liên quan:** `public.h3_market_grid` (`h3_index` hex 15 ký tự, `resolution` 0..15, `period_start`, `source`, `geom` `MultiPolygon` EPSG:4326, `metrics` JSONB).

## 4. Đầu việc cần hoàn thiện

| Mã | Đã có sẵn | Cần hoàn thiện |
| --- | --- | --- |
| `H3-01` | Kiểm tra `viewport.zoom >= 8`, nút bật lớp H3 và thang màu cơ bản. | Hoàn thiện chú giải giải thích ý nghĩa chỉ số, đơn vị, khoảng giá trị và phân biệt mức zoom bản đồ với độ phân giải H3. |
| `H3-02` | Chọn chỉ số, kỳ và độ phân giải. | Thêm chọn `source` (nguồn/bộ dữ liệu), đảm bảo mỗi lần hiển thị chỉ dùng đúng 1 chỉ số + 1 kỳ + 1 độ phân giải + 1 nguồn; mặc định chọn kỳ mới nhất khả dụng. |
| `H3-03` | `H3Detail` hiện mã H3, giá trị, độ phân giải, kỳ, nguồn. | Bổ sung diễn giải ý nghĩa chỉ số và phạm vi tính (ví dụ: tổng số POI trên toàn ô theo tập dữ liệu công bố, kể cả khi khung nhìn chỉ chứa một phần ô). |
| `H3-04` | Phân biệt cơ bản `metricValue === 0` với `null`. | Phân biệt rõ trong cả màu sắc, chú giải và chi tiết giữa **ô giá trị `0`** (đã được quan sát) với **vùng chưa có dữ liệu (`null`)**. Khi không có bộ dữ liệu khớp lựa chọn, báo tình trạng thiếu dữ liệu và gợi ý lựa chọn đang có sẵn. |

**Quy tắc dữ liệu:** Chốt chỉ số khởi đầu cùng Người 3 (đề xuất `poiCount` = số POI theo ô). Xác thực `h3_index` và `resolution` bằng thư viện H3 trước khi nạp DB.

## 5. Kiểm tra bắt buộc trước khi mở PR

```powershell
cd frontend
npm run lint
npm run typecheck
npm run build

# Nếu thêm migration SQL (đối chiếu với Supabase Cloud; CI tự chạy `supabase test db` trên PR)
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote
```

- [ ] Nghiệm thu `AC-07`: bật H3 dưới zoom 8 (thấy nhắc phóng to) → zoom >= 8 → đổi kỳ → bấm 1 ô; xác nhận ô, chú giải và chi tiết thống nhất kỳ, nguồn và chỉ số.
- [ ] Xác nhận ô giá trị `0` phân biệt rõ với ô thiếu dữ liệu (`null`).
- [ ] Không sửa tệp ngoài `frontend/src/features/h3/`.
