# Hướng dẫn phát triển

## Backend dùng chung (100% Supabase Cloud)

Dự án dùng **100% Supabase Cloud** (`tmdt-project` · project ref `ttimfsuhvwvojklwrtbm`) cho toàn bộ backend (PostgreSQL/PostGIS, Auth, RLS, Data API, RPC và Storage). **Không yêu cầu cài đặt hay bật Docker / Supabase local trên máy phát triển.**

Yêu cầu máy cá nhân: **Node.js 22+** và npm.

```powershell
npm ci --prefix mcp-server
npm run build --prefix mcp-server
cd frontend
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
# Điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (của Cloud chung) và WEMAP_WEB_TOKEN
npm run dev
```

Chỉ dùng publishable key (hoặc legacy anon key) ở frontend. Giữ `service_role` key, mật khẩu DB, access token CLI và credentials ETL trong môi trường server/CLI riêng, tuyệt đối không đưa vào `.env.local` frontend hay commit lên Git.

## Đăng nhập bằng email OTP và Google OAuth

Người dùng nhập email để yêu cầu mã 6 chữ số hoặc đăng nhập qua Google OAuth. Phiên được lưu bằng cookie qua client Supabase SSR.

- **Email OTP trên Supabase Cloud.** Trong **Authentication → Sign In / Providers**, bật đăng ký người dùng mới, bật nhà cung cấp Email và xác nhận email, rồi chọn OTP 6 chữ số. Trong **Authentication → Email Templates**, đặt cả hai mẫu **Confirm sign up** và **Magic Link** theo `supabase/templates/magic-link.html`, với tiêu đề **Mã đăng nhập WebGIS** (biến `{{ .Token }}` được Supabase thay bằng mã).
- **Gửi thư ra ngoài tổ chức.** Trong **Authentication → SMTP Settings**, bật **Custom SMTP** và nhập host, port, username, password cùng địa chỉ người gửi đã xác minh. SMTP mặc định của Supabase chỉ gửi tới thành viên trong tổ chức. [Hướng dẫn SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- **Google OAuth.** Bật nhà cung cấp Google trong **Authentication → Sign In / Providers** và khai báo redirect callback `/callback` cho cả `http://localhost:3000/callback` lẫn domain triển khai.

Sau khi đăng nhập, dashboard hiển thị nút **Đăng xuất**. Tải lại trang để kiểm tra cookie vẫn giữ phiên.

## Quy trình migration & đồng bộ Supabase Cloud

Duy trì toàn bộ lịch sử schema, RLS, RPC và bucket qua thư mục `supabase/migrations/` trong Git. **Không sửa schema/RLS/RPC bằng tay trên Supabase Dashboard** và **không chạy `db reset --remote`**.

```powershell
# Liên kết CLI với Supabase Cloud chung (chỉ cần chạy một lần)
npx --yes supabase@3.4.0 login
npx --yes supabase@3.4.0 link --project-ref ttimfsuhvwvojklwrtbm

# Tạo migration mới khi cần thay đổi schema/RPC
npx --yes supabase@3.4.0 migration new <ten_migration>

# Kiểm tra đối chiếu migration giữa Git và Cloud (chỉ đọc)
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote
```

Sau khi nhóm duyệt diff, người phụ trách điều phối (Huy) đẩy migration lên Cloud và sinh lại kiểu TypeScript:

```powershell
npx --yes supabase@3.4.0 db push --remote
npx --yes supabase@3.4.0 gen types --lang typescript --schema public --remote |
  Set-Content -Encoding utf8 frontend/src/lib/supabase/database.types.ts
npx --yes oxfmt frontend/src/lib/supabase/database.types.ts
```

- **Kiểm thử tự động `supabase/tests/`:** Bộ test pgTAP trong `supabase/tests/rls.test.sql` được GitHub Actions (`.github/workflows/verify.yml`) tự động chạy trên môi trường CI mỗi khi push nhánh hoặc mở PR — thành viên không cần chạy Docker trên máy cá nhân. Khi thêm RPC/policy mới, bổ sung test case vào `supabase/tests/` để CI xác minh.
- Nếu phát hiện lệch schema giữa Cloud và Git, xác định bằng thao tác chỉ đọc (`migration list --remote`, `db push --dry-run --remote`) và đưa bản sửa thành migration được duyệt.

## Triển khai frontend

Vercel dùng `frontend/` làm Root Directory. Cho phép truy cập tệp ngoài thư mục gốc để dùng bộ tính toán chung trong `mcp-server/`. Đặt Install Command là `npm ci --prefix ../mcp-server && npm ci` và Build Command là `npm run build --prefix ../mcp-server && npm run build`. Khai báo các biến môi trường tương ứng với dự án Supabase Cloud (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `WEMAP_WEB_TOKEN`). Các biến `NEXT_PUBLIC_*` được đóng vào bundle lúc build. Thiết lập Site URL và redirect allowlist của Supabase Auth cho domain thật trước khi dùng các luồng email OTP và Google OAuth.

- [Supabase CLI — Quản lý dự án Cloud](https://supabase.com/docs/guides/local-development/local-and-hosted-projects)
- [Next.js App Router](https://nextjs.org/docs/app/getting-started/installation)
