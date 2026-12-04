# Hướng dẫn 05: Tài khoản (Email OTP / Google) & Lớp cá nhân

- **Phụ trách:** Thư (Người 5)
- **Nhánh Git:** `feat/account-layers`
- **Phạm vi yêu cầu:** `AUTH-01`–`AUTH-04` (+ Google OAuth), `LAYER-01`–`LAYER-05`
- **Tài liệu gốc cần đọc kèm:** `AGENTS.md`, `docs/product-specification.md`, `docs/DEVELOPMENT_GUIDE.md`, `docs/TEAM_MODULE_GUIDE.md`

## 1. Khởi tạo môi trường (Supabase Cloud dùng chung)

Cả nhóm dùng **100% backend Supabase Cloud `tmdt-project` (`ttimfsuhvwvojklwrtbm`)** — không chạy Docker hay Supabase local.

```powershell
git fetch origin
git checkout -b feat/account-layers origin/main

cd frontend
npm ci
# Tạo frontend/.env.local từ .env.example và điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY của Cloud chung + WEMAP_WEB_TOKEN
npm run dev
```

> **Lưu ý Cloud chung:**
> - Migration `20261202000100_custom_layer_import.sql` (chứa RPC `public.import_custom_layer(layer_name, collection)`) **đã có sẵn trên Cloud và trong `main`** — bạn có thể gọi trực tiếp từ `features/custom-layers/repository.ts`.
> - Cấu hình Email OTP template, Custom SMTP và Google OAuth trên Supabase Cloud theo `docs/DEVELOPMENT_GUIDE.md`.
> - KHÔNG sửa bảng/RLS/RPC bằng tay trên Dashboard và KHÔNG tự chạy `db reset --remote`. Nếu cần thêm migration mới, tạo bằng `supabase migration new` và gửi PR để Huy duyệt trước khi `db push --remote`.

## 2. Ranh giới tệp (Anti-Conflict)

### CHỈ sửa / tạo tệp trong phạm vi sau
- **Xác thực:**
  - `frontend/src/features/auth/` (`actions.ts`, `login-form.tsx`, ...)
  - `frontend/src/app/(auth)/` (`login/page.tsx`, có thể thêm `callback/route.ts` cho Google OAuth)
  - `supabase/templates/` và phần `[auth]` trong `supabase/config.jsonc` (nếu cần cấu hình OAuth local)
- **Lớp cá nhân:**
  - `frontend/src/features/custom-layers/` (`types.ts`, `repository.ts`, `custom-layers-panel.tsx`, `custom-layer-detail.tsx`, cộng thêm validator/import form/rename/delete dialog ngay trong thư mục này).
- Nếu cần thêm RPC nhập nguyên tử (atomic import): tạo migration mới `npx --yes supabase@3.4.0 migration new custom_layers_import_rpc` (`SECURITY INVOKER`, kiểm tra `auth.uid()`).

### KHÔNG sửa các tệp dùng chung
- `frontend/src/features/map/components/map-workspace.tsx`
- `frontend/src/features/map/components/map-canvas.tsx`
- `frontend/src/features/map/components/detail-drawer.tsx`
- `frontend/src/features/map/components/map-workspace.css`
- `frontend/src/features/map/providers/wemap-provider.ts`
- `frontend/src/features/layers/layer-panel.tsx`
- Các migration đã tồn tại trong `supabase/migrations/`.

## 3. Hợp đồng tích hợp đã cắm sẵn

- **Lưu ý thay đổi Auth đang có:** Toàn bộ chỉnh sửa Email OTP hiện có và `supabase/templates/magic-link.html` đã được giữ nguyên. Dashboard đã có nút Đăng nhập/Đăng xuất, cô lập React Query cache theo `userId` (`QueryProvider key={userId ?? "guest"}`) và tự reset Zustand stores khi đổi tài khoản/đăng xuất.
- **Đồng bộ danh mục & bản đồ sau mọi thao tác ghi lớp riêng (tạo / đổi tên / xóa):**
  ```ts
  await queryClient.invalidateQueries({ queryKey: ["layers", userId] });
  await queryClient.invalidateQueries({ queryKey: ["custom-layers", userId] });
  await queryClient.invalidateQueries({ queryKey: ["layer-geojson", userId] });

  // Bật ngay lớp vừa nhập trên bản đồ WeMap
  useMapStore.getState().setLayerSetting(createdSlug, { visible: true });
  ```
- **Bảng DB & Storage đã bật RLS theo `auth.uid()`:**
  - `public.layer_catalog` (`kind = 'custom'`, `owner_id = auth.uid()`)
  - `public.custom_layer_features` (`layer_id`, `geom` `Geometry` EPSG:4326, `properties` JSONB)
  - Storage bucket riêng tư `gis-uploads` theo tiền tố `<user-id>/`.
- **Chi tiết đối tượng lớp riêng:** Bấm đối tượng trên bản đồ tự mở `CustomLayerDetail`.

## 4. Đầu việc cần hoàn thiện

| Mã | Đã có sẵn | Cần hoàn thiện |
| --- | --- | --- |
| `AUTH-01`–`04` + Google | Đăng nhập Email OTP 6 số, cookie SSR, đăng xuất, reset state khi đổi phiên. | Kiểm thử đủ luồng Email OTP trực tiếp trên Supabase Cloud (mẫu thư + Custom SMTP) và môi trường triển khai. Hoàn thiện **đăng nhập Google OAuth** (`signInWithOAuth({ provider: "google" })`, route callback đổi `code` lấy SSR session, xử lý lỗi tiếng Việt). |
| `LAYER-01` & `LAYER-02` | Khung `CustomLayersPanel` liệt kê lớp riêng. | Xây biểu mẫu nhập tệp GeoJSON (`FeatureCollection` hỗ trợ `Point`, `LineString`, `Polygon` và `Multi*`), đặt tên + mô tả. Chốt và hiện rõ giới hạn kích thước tệp, số đối tượng, tọa độ WGS84 (`[-180..180]`, `[-90..90]`); nêu rõ lý do/chỉ số đối tượng lỗi; chống tạo lớp trùng khi bấm gửi lại; giữ danh mục nhất quán nếu lỗi giữa chừng. |
| `LAYER-03` & `LAYER-04` | Bật/tắt lớp và xem thuộc tính dạng văn bản. | Bổ sung **đổi tên lớp** và **xóa lớp có xác nhận** (nếu xóa lỗi thì giữ lớp và báo lỗi thử lại). Đảm bảo dữ liệu bền vững sau tải lại và đăng nhập lại. |
| `LAYER-05` | RLS đã bật trên DB & `gis-uploads`. | Nếu tạo RPC nhập nguyên tử, dùng `SECURITY INVOKER` và thêm test chứng minh tài khoản khác không thể đọc/sửa/xóa lớp hay tệp gốc. |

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

- [ ] Nghiệm thu `AC-03`: kiểm thử OTP (mã sai, mã đúng, tải lại giữ phiên, đăng xuất) và đăng nhập Google.
- [ ] Nghiệm thu `AC-08` & `AC-09`: nhập GeoJSON hợp lệ, đổi tên, tải lại, bật/tắt, xóa; kiểm thử tệp sai định dạng / quá giới hạn / gửi lặp không tạo lớp trùng.
- [ ] Nghiệm thu `AC-10`: kiểm thử 2 tài khoản khác nhau, xác nhận tài khoản B bị chặn hoàn toàn khi đọc/ghi lớp và tệp của tài khoản A kể cả qua API/RPC trực tiếp.
- [ ] Không sửa tệp ngoài `features/auth/`, `app/(auth)/` và `features/custom-layers/`.
