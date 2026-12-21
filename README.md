# WebGIS Thị trường Hà Nội

Không gian nghiên cứu thị trường Hà Nội (mã 01) gồm 51 phường và 75 xã từ 01/07/2025. Bản đồ, tìm kiếm, xếp hạng và WebGIS AI tập trung vào Hà Nội. Cơ sở dữ liệu dùng chung vẫn lưu địa giới và dân số nền 34 tỉnh, thành phố cùng các phiên bản lịch sử. WeMap cung cấp bản đồ nền. Supabase quản lý dữ liệu, xác thực và tệp GIS.

**Giai đoạn 2** — [Chọn mảng, chạy kiểm thử mẫu và bàn giao cho nhóm](docs/phase-2/README.md).

## Chạy frontend

Yêu cầu Node.js 22 trở lên và npm.

```powershell
npm ci --prefix mcp-server
npm run build --prefix mcp-server
cd frontend
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Mở [dashboard](http://localhost:3000). Bản đồ hoạt động độc lập khi có `WEMAP_WEB_TOKEN`. Khi biến này trống, khung bản đồ ở chế độ mô phỏng. Khi chưa cấu hình Supabase, danh mục dựng sẵn chỉ hiển thị mô tả lớp và phần chỉ tiêu ở trạng thái trống. Khi cấu hình Supabase và đăng nhập, ứng dụng đọc dữ liệu thật qua RLS.

## Backend (100% Supabase Cloud)

Toàn bộ backend (PostgreSQL/PostGIS, Auth Email OTP/Google, RLS, RPC và Storage) chạy trên dự án **Supabase Cloud dùng chung `tmdt-project` (`ttimfsuhvwvojklwrtbm`)** — **không cần chạy Docker hay Supabase local**.

Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` của Cloud chung và `WEMAP_WEB_TOKEN` vào `frontend/.env.local`, rồi khởi động lại Next.js. Xem [hướng dẫn phát triển](docs/DEVELOPMENT_GUIDE.md) để biết quy trình đồng bộ migration và sinh kiểu TypeScript từ Cloud.

## Cấu trúc

```text
frontend/
  src/app/                   Dashboard, đăng nhập và route states
  src/components/            UI, layout và QueryProvider
  src/features/              Auth, WeMap, lớp dữ liệu và tổng quan
  src/lib/                   Cấu hình và Supabase SSR
  src/stores/                Trạng thái lớp hiển thị
mcp-server/                  Máy chủ MCP chỉ đọc theo RLS cấp công cụ dữ liệu cho WebGIS AI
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

Trong `frontend/`, chạy `npm run lint`, `npm run typecheck` và `npm run build`. Với thay đổi SQL/migration, kiểm tra đối chiếu với Supabase Cloud bằng `npx --yes supabase@3.4.0 migration list --remote` và `npx --yes supabase@3.4.0 db push --dry-run --remote`; bộ kiểm thử `supabase/tests/` chạy tự động trên GitHub Actions (`.github/workflows/verify.yml`) khi đẩy nhánh hoặc mở PR.

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Hướng dẫn chia module không conflict](docs/TEAM_MODULE_GUIDE.md)
- [Schema](docs/DATABASE_SCHEMA.md)
- [Hướng dẫn phát triển](docs/DEVELOPMENT_GUIDE.md)
- [Quy ước API](docs/API_CONVENTIONS.md)
- [Tích hợp WeMap](docs/WEMAP_INTEGRATION.md)
- [Tích hợp & mở rộng WebGIS AI](docs/WEBGIS_AI_INTEGRATION.md)
- [Hướng dẫn cho AI agent](docs/AI_AGENT_GUIDE.md)
