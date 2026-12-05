# Hướng dẫn 02: Module Dân số và Thu nhập

- **Phụ trách:** Người 2
- **Nhánh Git:** `feat/demographics`
- **Phạm vi yêu cầu:** `DEM-01`, `DEM-02`, `DEM-03`, `DEM-04`
- **Tài liệu gốc cần đọc kèm:** `AGENTS.md`, `docs/product-specification.md`, `docs/TEAM_MODULE_GUIDE.md`

## 1. Khởi tạo môi trường (Supabase Cloud dùng chung)

Cả nhóm dùng **100% backend Supabase Cloud `tmdt-project` (`ttimfsuhvwvojklwrtbm`)** — không chạy Docker hay Supabase local.

```powershell
git fetch origin
git checkout -b feat/demographics origin/main

cd frontend
npm ci
# Tạo frontend/.env.local từ .env.example và điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY của Cloud chung + WEMAP_WEB_TOKEN
npm run dev
```

> **Quy tắc Cloud chung:** KHÔNG sửa schema/RLS/RPC trực tiếp trên Supabase Dashboard và KHÔNG tự chạy `db push --remote` hay `db reset --remote`. Nếu cần thêm RPC mới, tạo tệp migration mới (`npx --yes supabase@3.4.0 migration new demographics_<mo_ta>`), bổ sung test vào `supabase/tests/` (CI GitHub Actions tự chạy `supabase test db` trên PR) rồi gửi PR để Huy duyệt và đẩy lên Cloud chung.

## 2. Ranh giới tệp (Anti-Conflict)

### CHỈ sửa / tạo tệp trong phạm vi sau
- `frontend/src/features/demographics/`:
  - `types.ts`
  - `repository.ts`
  - `demographics-panel.tsx`
  - `demographics-detail.tsx`
  - Có thể tạo thêm component con (vd. `demographics-chart.tsx`), store cục bộ (`store.ts`) hoặc CSS riêng (`demographics.css`) ngay trong thư mục này.
- Nếu cần thêm RPC mới: tạo migration mới bằng `npx --yes supabase@3.4.0 migration new demographics_<mo_ta>`, viết test trong `supabase/tests/`, rồi cập nhật `frontend/src/lib/supabase/database.types.ts`.

### KHÔNG sửa các tệp dùng chung
- `frontend/src/features/map/components/map-workspace.tsx`
- `frontend/src/features/map/components/map-canvas.tsx`
- `frontend/src/features/map/components/detail-drawer.tsx`
- `frontend/src/features/map/components/map-workspace.css`
- `frontend/src/features/map/providers/wemap-provider.ts`
- `frontend/src/features/layers/layer-panel.tsx`
- Các migration đã tồn tại trong `supabase/migrations/`.

## 3. Hợp đồng tích hợp đã cắm sẵn

- **Props của `DemographicsPanel` (`FeaturePanelProps`):**
  - `userId: string | null`, `configured: boolean`, `viewport`, `selectedAdminUnit: SelectedAdminUnit | null`, `referenceDate: string`, `onNavigateTab`
  - `selectedAdminUnit.id` chính là `admin_units.id` (UUID phiên bản địa bàn).
- **Đồng bộ lớp bản đồ `dan-so`:**
  ```ts
  useFilterStore.getState().setDemographicsFilter({ periodStart, source, metric });
  useMapStore.getState().setLayerSetting("dan-so", { visible: true });
  ```
  `useWorkspaceData` tự động truyền `periodStart` và `source` xuống `get_layer_geojson` của lớp `dan-so`.
- **Chi tiết trên bản đồ:** Khi bấm vùng thuộc lớp `dan-so`, `DetailDrawer` tự mở `DemographicsDetail`.
- **Bảng DB liên quan:** `public.demographics_timeseries` (`admin_unit_id`, `period_start`, `period_end`, `source`, `population`, `households`, `income_per_capita_monthly_vnd`), `public.admin_units`, `public.admin_lineage`.

## 4. Đầu việc cần hoàn thiện

| Mã | Đã có sẵn | Cần hoàn thiện |
| --- | --- | --- |
| `DEM-01` | Đọc `selectedAdminUnit.id`, truy vấn `demographics_timeseries`, chọn kỳ & nguồn cơ bản. | Mặc định chọn kỳ mới nhất khi đổi địa bàn; hiển thị rõ `period_start`, `period_end` và `source`. |
| `DEM-02` | Định dạng số tiếng Việt, phân biệt `null`. | Hiển thị rõ đơn vị: dân số (`người`), số hộ (`hộ`), thu nhập (`VND/người/tháng`). Giá trị `0` hiện là `0`; `null` hiện *Chưa có số liệu*. |
| `DEM-03` | Chưa có biểu đồ chuỗi thời gian. | Dùng `recharts` vẽ biểu đồ sắp kỳ theo thời gian, ghi đơn vị của chỉ tiêu đang xem (cho chuyển đổi giữa dân số / số hộ / thu nhập). Khi cùng kỳ có nhiều nguồn, phân biệt rõ theo nguồn. Thể hiện khoảng trống dữ liệu (`connectNulls={false}`). |
| `DEM-04` | Mới đọc 1 `admin_unit_id`. | Đọc thêm `admin_lineage` (hoặc gọi `getAdminUnitDetail` từ `features/admin-units/repository.ts`) để đánh dấu mốc thay đổi địa giới trong ngữ cảnh số liệu; không tự cộng gộp giữa các phiên bản địa bàn nếu chưa có quy tắc được duyệt. |

**Quy tắc dữ liệu:** Khoảng ngày dùng `[period_start, period_end)`. Giá trị số >= 0, thiếu giữ `NULL`. Phối hợp Huy (Người 1) để gắn đúng `admin_unit_id` theo phiên bản địa bàn và ghi rõ nguồn, thời kỳ, giấy phép.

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

- [ ] Nghiệm thu `AC-05`: kiểm thử bản ghi có giá trị `0`, giá trị `NULL`, nhiều kỳ và nhiều nguồn; biểu đồ và chi tiết thống nhất nguồn.
- [ ] Kiểm tra đủ 4 trạng thái: loading, error (có retry), empty (chưa chọn địa bàn / chưa có bản ghi), khách chưa đăng nhập.
- [ ] Không sửa tệp ngoài `frontend/src/features/demographics/`.
