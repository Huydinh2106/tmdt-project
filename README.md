# WebGIS Thị trường Việt Nam

Không gian làm việc WebGIS để xem bản đồ Việt Nam, quản lý lớp dữ liệu và theo dõi các chỉ tiêu thị trường. WeMap cung cấp bản đồ nền. Supabase quản lý dữ liệu, xác thực và tệp GIS.

## Chạy frontend

Yêu cầu Node.js 22 trở lên và npm.

```powershell
cd frontend
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Mở [dashboard](http://localhost:3000). Bản đồ hoạt động độc lập khi có `WEMAP_WEB_TOKEN`. Khi biến này trống, khung bản đồ ở chế độ mô phỏng. Khi chưa cấu hình Supabase, danh mục dựng sẵn chỉ hiển thị mô tả lớp và phần chỉ tiêu ở trạng thái trống. Khi cấu hình Supabase và đăng nhập, ứng dụng đọc dữ liệu thật qua RLS.

## Chạy Supabase cục bộ

Từ thư mục gốc, khởi động Docker rồi chạy:

```powershell
npx --yes supabase@3.4.0 start
npx --yes supabase@3.4.0 status
```

Điền URL và publishable key hoặc legacy anon key vào `frontend/.env.local`, rồi khởi động lại Next.js. Nhập một email thử nghiệm trên trang đăng nhập và lấy mã trong [Mailpit](http://localhost:54324). Xem [hướng dẫn phát triển](docs/DEVELOPMENT_GUIDE.md#đăng-nhập-bằng-email-otp) để thiết lập gửi mã từ Supabase Cloud.

## Cấu trúc

```text
frontend/
  src/app/                   Dashboard, đăng nhập và route states
  src/components/            UI, layout và QueryProvider
  src/features/              Auth, WeMap, lớp dữ liệu và tổng quan
  src/lib/                   Cấu hình và Supabase SSR
  src/stores/                Trạng thái lớp hiển thị
supabase/
  migrations/                PostGIS, schema, RLS, Storage và RPC
  tests/                     Kiểm thử quyền và truy vấn
  config.jsonc               Cấu hình Supabase CLI v3
  seed.sql                   Điểm nạp seed cho môi trường cục bộ
python-services/             Môi trường và hướng phát triển GIS offline
docs/                        Kiến trúc, schema, vận hành và tích hợp
.github/workflows/           CI cho frontend và database
AGENTS.md                    Quy tắc làm việc trong repository
```

## Kiểm tra

Trong `frontend/`, chạy `npm run lint`, `npm run typecheck` và `npm run build`. Từ gốc, chạy `npx --yes supabase@3.4.0 test db` khi local stack đang chạy.

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Hướng dẫn chia module không conflict](docs/TEAM_MODULE_GUIDE.md)
- [Schema](docs/DATABASE_SCHEMA.md)
- [Hướng dẫn phát triển](docs/DEVELOPMENT_GUIDE.md)
- [Quy ước API](docs/API_CONVENTIONS.md)
- [Tích hợp WeMap](docs/WEMAP_INTEGRATION.md)
- [Hướng dẫn cho AI agent](docs/AI_AGENT_GUIDE.md)
