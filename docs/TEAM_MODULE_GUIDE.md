# Hướng dẫn phát triển song song theo module (Zero-Conflict Guide)

Tài liệu này mô tả ranh giới thư mục, hợp đồng dữ liệu và quy ước phát triển trên codebase nền để **5 thành viên** có thể pull nhánh chung và làm việc độc lập mà **không gây xung đột Git**.

Phân công dưới đây áp dụng cho phần nền ban đầu. Ở [giai đoạn 2](phase-2/README.md), thành viên tự nhận mảng trên bảng tiến độ và dùng năm điểm vào riêng trên bản đồ.

## 1. Phân chia thư mục sở hữu độc lập

| Thành viên | Tính năng | Thư mục sở hữu (chỉ sửa trong đây) | Nhánh đề xuất | Hướng dẫn riêng |
| --- | --- | --- | --- | --- |
| **Huy** (Người 1) | Bản đồ WeMap full VN, tra cứu địa giới (`ADM-01`–`ADM-04`), danh mục lớp (`MAP-01`–`MAP-06`), khung Dashboard | `frontend/src/features/map/`<br>`frontend/src/features/admin-units/`<br>`frontend/src/features/layers/`<br>`frontend/src/features/analytics/`<br>`frontend/src/stores/` | `feat/map-admin` | [01-huy-ban-do-dia-gioi.md](guides/01-huy-ban-do-dia-gioi.md) |
| **Người 2** | Dân số và thu nhập (`DEM-01`–`DEM-04`) | `frontend/src/features/demographics/` | `feat/demographics` | [02-dan-so-thu-nhap.md](guides/02-dan-so-thu-nhap.md) |
| **Người 3** | Điểm quan tâm · POI (`POI-01`–`POI-04`) | `frontend/src/features/poi/` | `feat/poi` | [03-diem-quan-tam-poi.md](guides/03-diem-quan-tam-poi.md) |
| **Minh** (Người 4) | Lưới thị trường H3 (`H3-01`–`H3-04`) | `frontend/src/features/h3/` | `feat/h3` | [04-minh-luoi-h3.md](guides/04-minh-luoi-h3.md) |
| **Thư** (Người 5) | Tài khoản (Email OTP + Google) & Lớp cá nhân (`AUTH-01`–`AUTH-04`, `LAYER-01`–`LAYER-05`) | `frontend/src/features/auth/`<br>`frontend/src/app/(auth)/`<br>`frontend/src/features/custom-layers/` | `feat/account-layers` | [05-thu-tai-khoan-lop-ca-nhan.md](guides/05-thu-tai-khoan-lop-ca-nhan.md) |

## 2. Nguyên tắc tránh conflict bắt buộc

1. **Backend dùng 100% Supabase Cloud (`tmdt-project` · `ttimfsuhvwvojklwrtbm`) — không dùng Docker / Supabase local:**
   - Mọi thành viên điền cùng `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (của dự án Cloud chung) và `WEMAP_WEB_TOKEN` vào `frontend/.env.local`, sau đó chỉ cần chạy `cd frontend && npm ci && npm run dev`.
   - **KHÔNG** sửa schema/RLS/RPC bằng tay trên Supabase Dashboard và **KHÔNG** tự chạy `db push --remote` hay `db reset --remote` khi chưa duyệt diff.
   - Giữ `service_role` key và mật khẩu DB ở phía vận hành/server, tuyệt đối không đưa vào `.env.local` frontend hay commit lên Git.
2. **Không sửa file vỏ dùng chung** khi phát triển tính năng riêng:
   - `frontend/src/features/map/components/map-workspace.tsx`
   - `frontend/src/features/map/components/map-canvas.tsx`
   - `frontend/src/features/map/components/detail-drawer.tsx`
   - `frontend/src/features/map/components/map-workspace.css`
   - `frontend/src/features/map/providers/wemap-provider.ts`
   - `frontend/src/features/layers/layer-panel.tsx`
3. **CSS riêng theo module**: Mỗi người có thể dùng các biến CSS có sẵn (`--gis-bg`, `--gis-panel`, `--gis-field`, `--gis-border`, `--gis-text`, `--gis-muted`, `--gis-accent`, `--gis-danger`), Tailwind CSS, hoặc tạo file CSS riêng ngay trong thư mục tính năng của mình (ví dụ `features/poi/poi.css`) và import trong panel của mình.
4. **State cục bộ riêng theo module**: Nếu cần thêm state UI nội bộ ngoài các lát cắt đã có trong `useMapStore` / `useFilterStore`, tạo store riêng trong `features/<module>/store.ts`.
5. **Migration bất biến**: Không bao giờ sửa các file migration đã tồn tại trong `supabase/migrations/`. Khi cần thêm RPC/chỉ mục cho tính năng của mình, tạo migration mới bằng:
   ```powershell
   npx --yes supabase@3.4.0 migration new <ten_tinh_nang>_<mo_ta>
   ```
   Bổ sung test case vào `supabase/tests/` (CI GitHub Actions `.github/workflows/verify.yml` sẽ tự động chạy `supabase test db` trên PR) và commit vào PR. Sau khi duyệt diff, Huy (Người 1) chạy `db push --dry-run --remote` → `db push --remote` lên Supabase Cloud và chạy lại `gen types --remote` cập nhật `frontend/src/lib/supabase/database.types.ts`.

## 3. Hợp đồng tích hợp đã cắm sẵn

Mỗi tab tính năng trong Dashboard tự động nhận `FeaturePanelProps` (khai báo tại `frontend/src/features/map/types/workspace-contracts.ts`) và mỗi chi tiết đối tượng nhận `FeatureDetailProps`:

- **Địa bàn đang chọn (`selectedAdminUnit`)**: chứa `id` (`admin_units.id`), `code`, `name`, `level`, `validFrom`, `validTo`, `bounds`. Người 2 dùng `selectedAdminUnit.id` để truy vấn `demographics_timeseries`; Người 3 dùng để lọc POI theo địa bàn.
- **Điều khiển camera bản đồ (`useMapStore`)**:
  - `focusPoint([lng, lat], zoom?)`: đưa bản đồ tới tọa độ điểm (POI / đối tượng).
  - `focusBounds([west, south, east, north], { maxZoom })`: đưa ranh giới vùng vào khung nhìn.
  - `setLayerSetting(slug, { visible, opacity })`: bật/tắt lớp từ bất kỳ tab nào.
  - `setLayerChoropleth("h3", scale)`: Minh cập nhật dải màu và chú giải H3 trực tiếp trên WeMap.
- **Bộ lọc dùng chung (`useFilterStore`)**:
  - `demographics` (`periodStart`, `source`, `metric`) → tự động truyền xuống `get_layer_geojson` của lớp `dan-so`.
  - `poi` (`query`, `category`, `scope`) → tự động truyền xuống `get_layer_geojson` của lớp `poi` (kèm `adminUnitId` khi đang chọn địa bàn).
  - `h3` (`periodStart`, `resolution`, `source`, `metric`) → tự động truyền xuống `get_layer_geojson` của lớp `h3` (tự trích xuất `metricValue` để tô màu và phân biệt `0` vs `null`).
- **Đồng bộ sau thao tác ghi lớp cá nhân (Thư)**:
  - Sau khi nhập/đổi tên/xóa lớp trong `layer_catalog` hoặc `custom_layer_features`, gọi:
    - `queryClient.invalidateQueries({ queryKey: ["layers", userId] })`
    - `queryClient.invalidateQueries({ queryKey: ["custom-layers", userId] })`
    - `queryClient.invalidateQueries({ queryKey: ["layer-geojson", userId] })`

## 4. Kiểm tra trước khi mở PR

```powershell
cd frontend
npm run lint
npm run typecheck
npm run build
```

Nếu có thay đổi SQL/migration (đối chiếu với Supabase Cloud; `supabase test db` chạy tự động trên GitHub Actions CI khi mở PR):

```powershell
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote
```
