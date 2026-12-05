# Phối hợp nhiều AI coding agent

Đọc [AGENTS.md](../AGENTS.md) trước khi bắt đầu. Xác định module và đầu vào cần thay đổi. Dùng nhánh riêng cho các thay đổi song song. Giữ chỉnh sửa trong phạm vi feature để hạn chế xung đột ở layout, migrations và lockfile.

Khi bàn giao thay đổi, ghi rõ đường đi từ UI đến dữ liệu, biến môi trường phát sinh, cách kiểm tra và trạng thái tích hợp. Backend của dự án dùng **100% Supabase Cloud** (`tmdt-project` · `ttimfsuhvwvojklwrtbm`), không cần khởi chạy Docker hay Supabase local. Nếu sửa schema, ghi migration nào thay đổi quyền, kiểm tra đối chiếu với Cloud qua `migration list --remote` / `db push --dry-run --remote`, cập nhật test trong `supabase/tests/` (CI `verify.yml` sẽ chạy tự động trên PR) và sinh lại `database.types.ts` bằng `gen types --remote` sau khi đẩy migration. Khi hai nhánh cùng tạo migration, Huy điều phối thứ tự ghép và kiểm tra `db push --dry-run --remote` trước khi đẩy lên Cloud.

## Quy chuẩn giao diện & Bản đồ vệ tinh

- **Tận dụng điểm vào UI sẵn có:** Trước khi thêm nút nổi hoặc menu mới, kiểm tra các điểm vào hiện hữu (như popover **Lớp bản đồ**, bộ lọc hoặc panel của module) để gộp các tùy chọn cùng nhóm, tránh làm rối thanh công cụ.
- **Văn bản giao diện chuẩn sản phẩm:** Viết nhãn và thông báo ngắn gọn, tự nhiên cho người dùng cuối; không đưa tên SDK/nhà cung cấp (như `WeMap`, `Esri World Imagery`), mô tả giải thích kỹ thuật cho lập trình viên hay nhãn kiểu bản demo vào giao diện. Thông tin nguồn và giấy phép chỉ đặt ở thanh attribution bản đồ và trong `docs/`.
- **Không phủ lớp màu lên ảnh vệ tinh:** Ở chế độ vệ tinh (`hybrid`/`satellite`), ranh giới hành chính (`dia-gioi`) cùng trạng thái hover/highlight chỉ vẽ viền tương phản sắc nét, không phủ lớp màu bán trong suốt làm đục ảnh (vẫn giữ hit-test tương tác cho vùng polygon).

Các tài liệu liên quan nằm ở [kiến trúc](ARCHITECTURE.md), [schema](DATABASE_SCHEMA.md), [quy ước API](API_CONVENTIONS.md), [WeMap](WEMAP_INTEGRATION.md) và [quy trình phát triển](DEVELOPMENT_GUIDE.md).
