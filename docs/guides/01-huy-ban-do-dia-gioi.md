# Hướng dẫn 01: Bản đồ WeMap, Địa giới & Điều phối Dashboard

- **Phụ trách:** Huy (Người 1)
- **Nhánh Git:** `feat/map-admin`
- **Phạm vi yêu cầu:** `MAP-01`–`MAP-06`, `ADM-01`–`ADM-04`
- **Tài liệu gốc cần đọc kèm:** `AGENTS.md`, `docs/product-specification.md`, `docs/TEAM_MODULE_GUIDE.md`

## 1. Khởi tạo môi trường (Supabase Cloud dùng chung)

Cả nhóm dùng chung dự án **Supabase Cloud `tmdt-project` (`ttimfsuhvwvojklwrtbm`)**.

```powershell
git fetch origin
git checkout -b feat/map-admin origin/main

cd frontend
npm ci
# frontend/.env.local trỏ tới NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY của Cloud chung và WEMAP_WEB_TOKEN
npm run dev
```

### Quy trình đẩy migration lên Supabase Cloud (chỉ Huy điều phối)
```powershell
# Kiểm tra đối chiếu migration & chạy thử trước khi ghi vào Cloud
npx --yes supabase@3.4.0 link --project-ref ttimfsuhvwvojklwrtbm
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote

# Sau khi duyệt diff với nhóm:
npx --yes supabase@3.4.0 db push --remote
npx --yes supabase@3.4.0 gen types --lang typescript --schema public --remote |
  Set-Content -Encoding utf8 frontend/src/lib/supabase/database.types.ts
npx --yes oxfmt frontend/src/lib/supabase/database.types.ts
```

## 2. Ranh giới tệp (Anti-Conflict)

### Thư mục sở hữu
- `frontend/src/features/map/` (WeMap provider, `map-canvas.tsx`, `map-workspace.tsx`, `detail-drawer.tsx`, `workspace-contracts.ts`, `use-workspace-data.ts`)
- `frontend/src/features/admin-units/` (`types.ts`, `repository.ts`, `admin-unit-panel.tsx`, `admin-unit-detail.tsx`)
- `frontend/src/features/layers/` (`catalog.ts`, `geojson.ts`, `repository.ts`, `layer-panel.tsx`)
- `frontend/src/features/analytics/` (`repository.ts`, `analytics-panel.tsx`, `analytics-charts.tsx`)
- `frontend/src/stores/` (`map-store.ts`, `filter-store.ts`)
- `python-services/` (ETL nạp địa giới tỉnh/xã)

### KHÔNG tự ý sửa mã nghiệp vụ của nhóm khác
- `frontend/src/features/demographics/` (Người 2)
- `frontend/src/features/poi/` (Người 3)
- `frontend/src/features/h3/` (Minh)
- `frontend/src/features/auth/`, `frontend/src/app/(auth)/`, `frontend/src/features/custom-layers/` (Thư)
- Không sửa các migration cũ trong `supabase/migrations/`.

## 3. Đã hoàn thiện sẵn trên codebase nền

- **WeMap full Việt Nam (`MAP-01`, `MAP-06`):** `wemap-provider.ts` và `map-canvas.tsx` mở phạm vi toàn Việt Nam (`[[101.7, 7.0], [118.4, 24.0]]`, gồm cả Hoàng Sa, Trường Sa) cho khách, người đăng nhập và môi trường thiếu Supabase khi có `WEMAP_WEB_TOKEN`. Nền dự phòng cũng mở toàn Việt Nam. Đã có `setHighlight`, `fitBounds`, `flyTo`, `ResizeObserver`, `choropleth` và Dark Mode rõ chữ.
- **Danh mục lớp & Tổng quan (`MAP-02`–`MAP-05`):** Tìm lớp tiếng Việt có/không dấu, hiện mô tả, mặc định bật `dia-gioi`, chỉ gọi `get_layer_geojson` cho lớp đang bật, nút thử lại từng lớp, nhắc phóng to từ zoom 8 cho H3, nối `get_workspace_summary()`.
- **SQL & UI Địa giới (`ADM-01`–`ADM-04`):** Migration `20261203193844_admin_lookup_and_layer_contracts.sql` đã tạo `public.normalize_vi_search`, `public.search_admin_units`, `public.get_admin_unit_detail` và mở rộng `public.get_layer_geojson`. UI `AdminUnitPanel` và `AdminUnitDetail` đã cắm sẵn vào Dashboard.

## 4. Đầu việc còn lại cần hoàn thiện

1. **Chuẩn bị & nạp dữ liệu địa giới tỉnh/xã theo thời kỳ:**
   - Chọn nguồn hợp lệ, ghi rõ nguồn, thời kỳ, giấy phép (chuẩn `EPSG:4326`, `MultiPolygon`, kinh độ trước vĩ độ).
   - Viết script ETL trong `python-services/` nạp vào `admin_regions`, `admin_units` (đủ `parent_id`, `valid_during` dạng `[bắt đầu, kết thúc)`) và `admin_lineage`.
   - Có tối thiểu 2 mốc thời kỳ thay đổi ranh giới để kiểm thử `AC-04`.
2. **Kiểm thử 4 kịch bản cấu hình (`AC-01`, `AC-02`):**
   - Khách chưa đăng nhập có WeMap; thiếu `WEMAP_WEB_TOKEN` / `WEMAP_MODE=mock`; thiếu cấu hình Supabase nhưng có WeMap; ngắt kết nối WeMap kiểm tra nút *Thử lại* và *Dùng nền dự phòng*.
3. **Nghiệm thu tra cứu địa giới (`AC-04`):**
   - Tìm theo tên có dấu, không dấu, mã ở 2 ngày tham chiếu khác nhau; kiểm tra giữ highlight ranh giới khi đổi zoom qua mốc 8 (Tỉnh ↔ Xã); kiểm tra thông báo và nút đổi ngày khi chọn ngày ngoài phạm vi dữ liệu.
4. **Điều phối ghép PR (`AC-11`):**
   - Duyệt thứ tự ghép PR của Người 2–5, chạy lại `gen types` cập nhật `frontend/src/lib/supabase/database.types.ts` nếu nhiều PR thêm migration, và kiểm thử tích hợp cuối.

## 5. Kiểm tra bắt buộc trước khi mở PR

```powershell
cd frontend
npm run lint
npm run typecheck
npm run build

# Từ thư mục gốc dự án
npx --yes supabase@3.4.0 db push
npx --yes supabase@3.4.0 test db
```

- [ ] Kiểm tra đủ trạng thái loading, error (có retry), empty và thiếu cấu hình.
- [ ] Xác nhận `/api/wemap/...` trả HTTP 200 và không rò `WEMAP_WEB_TOKEN` ở client.
- [ ] Ghi rõ nguồn, thời kỳ, giấy phép dữ liệu tỉnh/xã trong PR.
