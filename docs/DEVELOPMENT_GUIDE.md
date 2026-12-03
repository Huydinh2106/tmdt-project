# Hướng dẫn phát triển

## Môi trường local

Cài Node 22 và Docker. Chạy lệnh Supabase từ gốc dự án.

```powershell
npx --yes supabase@3.4.0 start
npx --yes supabase@3.4.0 status
npx --yes supabase@3.4.0 test db
```

Supabase CLI 3.4.0 dùng `supabase/config.jsonc`. PostgreSQL local dùng major 17. Kiểm tra major và vị trí PostGIS của DEV khi chọn môi trường dùng chung. CLI dựng schema và bucket từ migrations. Seed cục bộ giữ trống dữ liệu thị trường. Có thể đăng nhập bằng tài khoản do quản trị viên tạo trong Studio.

Chạy `npm ci` trong `frontend/`. Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` và `WEMAP_WEB_TOKEN` ở `.env.local`, rồi chạy `npm run dev`. Chỉ publishable key hoặc legacy anon key được dùng ở frontend. Giữ service-role key, mật khẩu DB, access token CLI và credentials ETL trong môi trường riêng.

## Đăng nhập bằng email OTP

Người dùng nhập email để yêu cầu mã 6 chữ số. Supabase tạo tài khoản cho email mới và xác nhận quyền sở hữu email khi người dùng nhập đúng mã. Phiên được lưu qua cookie SSR.

- **Local.** Supabase CLI dùng `supabase/templates/magic-link.html` cho email xác nhận tài khoản mới và đăng nhập. Khởi động lại stack sau khi sửa cấu hình Auth. Dùng một email thử nghiệm và đọc mã trong [Mailpit](http://localhost:54324).
- **Cloud.** Trong **Authentication → Sign In / Providers**, bật đăng ký người dùng mới, bật nhà cung cấp Email và xác nhận email, rồi chọn OTP 6 chữ số. Trong **Authentication → Email Templates**, đặt cả hai mẫu **Confirm sign up** và **Magic Link** thành mẫu HTML trong repo, với tiêu đề **Mã đăng nhập WebGIS**. Biến `{{ .Token }}` được Supabase thay bằng mã.
- **Gửi thư ra ngoài tổ chức.** Trong **Authentication → SMTP Settings**, bật **Custom SMTP** và nhập host, port, username, password cùng địa chỉ người gửi đã được nhà cung cấp xác minh. Cấu hình SMTP mặc định của Supabase chỉ gửi tới thành viên trong tổ chức. [Hướng dẫn SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Sau khi nhập mã, dashboard hiển thị nút **Đăng xuất**. Tải lại trang để kiểm tra cookie vẫn giữ phiên.

## Khi pull code hoặc thay đổi schema

```powershell
# Áp dụng migration đang chờ vào cơ sở dữ liệu cục bộ.
npx --yes supabase@3.4.0 db push
npx --yes supabase@3.4.0 test db

# Tạo migration khi cần thay đổi schema.
npx --yes supabase@3.4.0 migration new <ten_migration>

# Sau khi áp dụng migration, cập nhật kiểu TypeScript (PowerShell).
npx --yes supabase@3.4.0 gen types --lang typescript --schema public |
  Set-Content -Encoding utf8 frontend/src/lib/supabase/database.types.ts
npx --yes oxfmt frontend/src/lib/supabase/database.types.ts
```

`db reset` tạo lại database local từ migrations và seed, đồng thời xóa dữ liệu local đã nhập. Dùng khi cần chạy sạch trên bản sao cục bộ. Kiểm tra thay đổi schema và các vai trò qua kiểm thử trước khi mở PR.

## Supabase DEV dùng chung

Tổ chức cấp project ref, quyền truy cập dashboard/CLI, URL và publishable key. Thiết lập Auth và tạo tài khoản cho các thành viên nếu DEV vận hành theo hình thức mời.

```powershell
npx --yes supabase@3.4.0 login
npx --yes supabase@3.4.0 link --project-ref <dev-project-ref>
npx --yes supabase@3.4.0 migration list --remote
npx --yes supabase@3.4.0 db push --dry-run --remote
```

Sau khi nhóm duyệt đợt thay đổi, người phụ trách áp dụng bằng `npx --yes supabase@3.4.0 db push --remote` và xác nhận đúng DEV. Duy trì lịch sử migration qua Git. Nếu có lệch schema, xác định thay đổi bằng thao tác chỉ đọc và đưa bản sửa thành migration được duyệt.

## Triển khai frontend

Vercel có thể dùng `frontend/` làm Root Directory và chạy `npm ci` cùng `npm run build`. Khai báo các biến môi trường tương ứng với dự án Supabase mục tiêu. Các biến `NEXT_PUBLIC_*` được đóng vào bundle lúc build. Thiết lập Site URL và redirect allowlist của Supabase Auth cho domain thật trước khi dùng các luồng cần chuyển hướng email.

- [Local development với Supabase](https://supabase.com/docs/guides/local-development)
- [Chọn môi trường CLI](https://supabase.com/docs/guides/local-development/local-and-hosted-projects)
- [Next.js App Router](https://nextjs.org/docs/app/getting-started/installation)
