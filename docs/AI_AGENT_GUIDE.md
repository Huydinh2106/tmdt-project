# Phối hợp nhiều AI coding agent

Đọc [AGENTS.md](../AGENTS.md) trước khi bắt đầu. Xác định module và đầu vào cần thay đổi. Dùng nhánh riêng cho các thay đổi song song. Giữ chỉnh sửa trong phạm vi feature để hạn chế xung đột ở layout, migrations và lockfile.

Khi bàn giao thay đổi, ghi rõ đường đi từ UI đến dữ liệu, biến môi trường phát sinh, cách kiểm tra và trạng thái tích hợp. Backend của dự án dùng **100% Supabase Cloud** (`tmdt-project` · `ttimfsuhvwvojklwrtbm`), không cần khởi chạy Docker hay Supabase local. Nếu sửa schema, ghi migration nào thay đổi quyền, kiểm tra đối chiếu với Cloud qua `migration list --remote` / `db push --dry-run --remote`, cập nhật test trong `supabase/tests/` (CI `verify.yml` sẽ chạy tự động trên PR) và sinh lại `database.types.ts` bằng `gen types --remote` sau khi đẩy migration. Khi hai nhánh cùng tạo migration, Huy điều phối thứ tự ghép và kiểm tra `db push --dry-run --remote` trước khi đẩy lên Cloud.

Các tài liệu liên quan nằm ở [kiến trúc](ARCHITECTURE.md), [schema](DATABASE_SCHEMA.md), [quy ước API](API_CONVENTIONS.md), [WeMap](WEMAP_INTEGRATION.md) và [quy trình phát triển](DEVELOPMENT_GUIDE.md).
