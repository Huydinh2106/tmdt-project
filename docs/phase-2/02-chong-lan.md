# CL — Chồng lấn vùng phục vụ

**Kết quả.** Người dùng chọn từ hai cửa hàng, xem phần riêng của từng cửa hàng, vùng có ít nhất hai cửa hàng phục vụ và tổng độ phủ của cả chuỗi.

**Phạm vi.** Làm trong [coverage-overlap](../../frontend/src/features/coverage-overlap/workspace-panel.ts). Tham khảo [so sánh kịch bản](../../frontend/src/features/site-scenarios/README.md) và [các chỉ tiêu vùng bán kính](../../frontend/src/features/buffer/types.ts).

## Năm mốc

- [ ] **Giao diện.** Cho chọn cửa hàng, xem đường biên và bảng diện tích riêng, chung, tỷ lệ trùng. Ghi rõ mỗi tỷ lệ lấy phần chung của cửa hàng chia cho diện tích vùng của chính cửa hàng đó.
- [ ] **Chức năng độc lập.** Dùng [đa giác mẫu](00-hop-dong.md) hoặc dựng vùng từ tâm và bán kính. Tính hợp vùng, phần giao của ít nhất hai vùng và phần riêng. Đo theo km². Kiểm tra vùng rời, lồng nhau, trùng hẳn và giao ba.
- [ ] **Dữ liệu thật.** Dùng PostGIS phân bổ dân số và số hộ theo diện tích giao với địa bàn. Tính thu nhập bình quân đầu người theo trọng số dân số. Ghi kỳ, nguồn, phần thiếu và giới hạn ước lượng. Tính trên vùng hợp để tránh cộng trùng.
- [ ] **Tích hợp.** Nhận danh sách được phép từ [DL](05-nhap-excel.md) và `ServiceArea` từ [VT](01-isochrone.md). Báo vùng bị thiếu. Dùng `canCompareAreas` để kiểm tra mã chi nhánh, nguồn, kỳ và cấu hình trước khi tính. Trả `CoverageSummary` qua `getCoverage` cho [ML](04-toi-uu-mang-luoi.md).
- [ ] **Nghiệm thu.** Đổi thứ tự chọn, tổng diện tích và dân số phải giữ nguyên. Hỏi WebGIS AI “Chi nhánh nào có tỷ lệ trùng cao hơn?” rồi đối chiếu mẫu số. Kiểm tra không đọc được chi nhánh của tài khoản khác.

## Bàn giao sớm

Gửi ML kết quả với hai vùng mẫu và một ca tính tay riêng. Nếu hai vùng có diện tích 2 và 4 km², giao 1 km² thì hợp là 5 km², tỷ lệ trùng lần lượt 50% và 25%. Nếu toàn bộ vùng phục vụ mới nằm trong vùng cũ thì dân số tăng thêm bằng 0 khi đủ dữ liệu. Gửi VT cách tính dân số để hai panel dùng cùng kỳ và cùng phương pháp.

[Quay lại phân công](README.md)
