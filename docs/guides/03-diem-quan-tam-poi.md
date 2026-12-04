# Hướng dẫn 03: Module Điểm quan tâm (POI)

- **Phụ trách:** Người 3
- **Nhánh Git:** `feat/poi`
- **Phạm vi yêu cầu:** `POI-01`, `POI-02`, `POI-03`, `POI-04`
- **Tài liệu gốc cần đọc kèm:** `AGENTS.md`, `docs/product-specification.md`, `docs/TEAM_MODULE_GUIDE.md`

## 1. Khởi tạo môi trường (Supabase Cloud dùng chung)

Cả nhóm dùng **100% backend Supabase Cloud `tmdt-project` (`ttimfsuhvwvojklwrtbm`)** — không chạy Docker hay Supabase local.

```powershell
git fetch origin
git checkout -b feat/poi origin/main

cd frontend
npm ci
# Tạo frontend/.env.local từ .env.example và điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY của Cloud chung + WEMAP_WEB_TOKEN
npm run dev
```

> **Quy tắc Cloud chung:** KHÔNG sửa schema/RLS/RPC trực tiếp trên Supabase Dashboard và KHÔNG tự chạy `db push --remote` hay `db reset --remote`. Khi tạo migration RPC mới (`npx --yes supabase@3.4.0 migration new poi_search_and_stats`), bổ sung test vào `supabase/tests/` (CI GitHub Actions tự chạy `supabase test db` trên PR) rồi gửi PR để Huy duyệt và đẩy lên Cloud chung.

## 2. Ranh giới tệp (Anti-Conflict)

### CHỈ sửa / tạo tệp trong phạm vi sau
- `frontend/src/features/poi/`:
  - `types.ts`
  - `repository.ts`
  - `poi-panel.tsx`
  - `poi-detail.tsx`
  - Có thể tạo thêm component con (vd. `poi-list.tsx`, `poi-stats.tsx`), store cục bộ (`store.ts`) hoặc CSS riêng (`poi.css`) ngay trong thư mục này.
- Tạo migration mới cho RPC tìm kiếm & thống kê POI: `npx --yes supabase@3.4.0 migration new poi_search_and_stats` (dùng `SECURITY INVOKER`, chỉ `grant execute` cho `authenticated, service_role`, có thể tái sử dụng hàm `public.normalize_vi_search(text)` đã có sẵn trong DB).

### KHÔNG sửa các tệp dùng chung
- `frontend/src/features/map/components/map-workspace.tsx`
- `frontend/src/features/map/components/map-canvas.tsx`
- `frontend/src/features/map/components/detail-drawer.tsx`
- `frontend/src/features/map/components/map-workspace.css`
- `frontend/src/features/map/providers/wemap-provider.ts`
- `frontend/src/features/layers/layer-panel.tsx`
- Các migration đã tồn tại trong `supabase/migrations/`.

## 3. Hợp đồng tích hợp đã cắm sẵn

- **Props của `PoiPanel` (`FeaturePanelProps`):**
  - `userId`, `configured`, `viewport`, `selectedAdminUnit`, `onSelectFeature`.
- **Quy tắc phạm vi v1:** Khi có `selectedAdminUnit` và `poi.scope !== "viewport"` → lọc trong địa bàn đang chọn; khi chưa chọn địa bàn → lọc theo `viewport` bản đồ.
- **Đồng bộ lớp bản đồ `poi`:**
  ```ts
  useFilterStore.getState().setPoiFilter({ query, category, scope });
  ```
  RPC `get_layer_geojson` của lớp `poi` đã hỗ trợ sẵn `query` (tiếng Việt không dấu), `category`, và `adminUnitId` (có fallback `ST_Intersects` khi `pois.admin_unit_id IS NULL`).
- **Chọn 1 dòng kết quả để đưa bản đồ tới điểm và mở `PoiDetail`:**
  ```ts
  useMapStore.getState().setLayerSetting("poi", { visible: true });
  useMapStore.getState().focusPoint([lng, lat], 14);
  onSelectFeature({ layerId: "poi", feature: poiGeoJsonFeature, at: [lng, lat] });
  ```
- **Bảng DB liên quan:** `public.pois` (`id`, `name`, `category`, `admin_unit_id`, `source`, `external_id`, `geom` `Point` EPSG:4326).

## 4. Đầu việc cần hoàn thiện

| Mã | Đã có sẵn | Cần hoàn thiện |
| --- | --- | --- |
| `POI-01` | Biểu mẫu nhập từ khóa, chọn nhóm, chọn phạm vi và nhãn phạm vi. | Đảm bảo tìm tiếng Việt có/không dấu đồng bộ giữa danh sách, thống kê và bản đồ; xóa bộ lọc đặt lại cả 3 phần. |
| `POI-02` | `PoiDetail` hiện nhóm, địa bàn, nguồn, mã ngoài. | Xây danh sách kết quả POI; bấm 1 dòng gọi `focusPoint` + `onSelectFeature` mở đúng cùng chi tiết như bấm điểm trên bản đồ. |
| `POI-03` | Lớp bản đồ đã lọc POI trong khung nhìn (tối đa 250 điểm). | Viết RPC `search_pois` (phân trang `page`/`page_size`) và `get_poi_stats` đếm số POI theo nhóm trên **toàn bộ tập kết quả** của phạm vi & bộ lọc (độc lập giới hạn 250 điểm vẽ trên bản đồ). Báo rõ khi chạm giới hạn hiển thị 250 điểm. |
| `POI-04` | Trạng thái cơ bản. | Thông báo kết quả rỗng gắn đúng phạm vi đang chọn kèm nút đổi nhóm/từ khóa/phạm vi. Khi tra cứu lỗi, giữ nguyên điều kiện đã nhập để thử lại. |

**Quy tắc dữ liệu:** Tọa độ `Point` EPSG:4326 (kinh độ trước, vĩ độ sau), cặp `(source, external_id)` định danh ổn định. Phối hợp Minh (Người 4) nếu dùng tập POI chuẩn hóa làm chỉ số cho lưới H3.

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

- [ ] Nghiệm thu `AC-06`: lọc POI trong địa bàn → xóa địa bàn và di chuyển bản đồ; thống kê chuyển đúng phạm vi và đếm đúng tổng kể cả khi bản đồ chỉ vẽ tối đa 250 điểm.
- [ ] Bổ sung test RLS/quyền cho RPC mới trong `supabase/tests/`.
- [ ] Không sửa tệp ngoài `frontend/src/features/poi/`.
