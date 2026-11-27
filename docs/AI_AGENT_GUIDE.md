# Phối hợp nhiều AI coding agent

Đọc [AGENTS.md](../AGENTS.md) trước khi bắt đầu. Xác định module và đầu vào cần thay đổi. Dùng nhánh riêng cho các thay đổi song song. Giữ chỉnh sửa trong phạm vi feature để hạn chế xung đột ở layout, migrations và lockfile.

Khi bàn giao thay đổi, ghi rõ đường đi từ UI đến dữ liệu, biến môi trường phát sinh, cách kiểm tra và trạng thái tích hợp. Nếu sửa schema, ghi migration nào thay đổi quyền và cách xác minh trên local hoặc DEV. Sinh lại kiểu database cùng migration khi hợp đồng đổi. Khi hai nhánh cùng tạo migration, ghép và kiểm thử thứ tự thực thi trên database cục bộ sạch trước khi đồng bộ DEV.

Các tài liệu liên quan nằm ở [kiến trúc](ARCHITECTURE.md), [schema](DATABASE_SCHEMA.md), [quy ước API](API_CONVENTIONS.md), [WeMap](WEMAP_INTEGRATION.md) và [quy trình phát triển](DEVELOPMENT_GUIDE.md).
