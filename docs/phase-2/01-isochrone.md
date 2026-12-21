# VT — Vùng di chuyển theo thời gian

**Kết quả.** Người dùng chọn cửa hàng và xem vùng khách có thể đi **đến** đó trong thời gian đã chọn. Hai mảng [Chồng lấn](02-chong-lan.md) và [Mạng lưới](04-toi-uu-mang-luoi.md) dùng lại cùng một vùng.

**Phạm vi.** Làm trong [isochrone](../../frontend/src/features/isochrone/workspace-panel.ts). Tham khảo [cách chọn điểm của Bán kính](../../frontend/src/features/buffer/buffer-panel.tsx) và [hướng dẫn bản đồ](../WEMAP_INTEGRATION.md).

## Năm mốc

- [ ] **Giao diện.** Cho chấm điểm trực tiếp, chọn phương tiện, chiều đi và mốc 5, 10, 15 hoặc 30 phút. Nêu rõ chiều đi bên cạnh kết quả.
- [ ] **Chức năng độc lập.** Trong kiểm thử, dùng hai đa giác của [mẫu cục bộ](00-hop-dong.md) rồi thêm ca `MultiPolygon` có hai phần rời. Khi đổi điểm, bỏ phản hồi cũ đến muộn. Kiểm tra sớm nguồn định tuyến, phương tiện được hỗ trợ, quyền sử dụng và hạn mức.
- [ ] **Dữ liệu thật.** Tính theo mạng đường có hướng. [Lớp đường Hà Nội](../../python-services/etl/hanoi_roads.py) chỉ giữ cấp đường và hình học, thiếu chiều đi và thời gian. Kiểm tra đường một chiều và vị trí hai bên sông. Khi nguồn định tuyến chưa sẵn sàng, báo cho nhóm và giữ chế độ bán kính riêng.
- [ ] **Tích hợp.** Nhận `Branch` từ [Nhập Excel](05-nhap-excel.md) hoặc gán mã tạm cho điểm khảo sát. Triển khai `getServiceArea` trả `ServiceArea` cho từng điểm. Trả `null` khi không có tuyến, báo lỗi truy vấn khi dịch vụ hỏng. Đối chiếu dân số, số hộ, thu nhập và số điểm kinh doanh theo vùng với nguồn và kỳ tương ứng.
- [ ] **Nghiệm thu.** Thử đổi phương tiện, chiều đi, tài khoản và lỗi mất tuyến. Vùng cũ phải biến mất khi mất quyền hoặc tính thất bại. Hỏi WebGIS AI “Trong 10 phút đi đến cửa hàng này có khoảng bao nhiêu người?” và so với bảng cùng bộ lọc.

## Bàn giao sớm

Gửi cho CL và ML hai mã chi nhánh, cùng phương tiện, chiều đến cửa hàng, mốc 10 phút và cách gọi lại trên nhánh. CL kiểm tra hai đường biên. ML thử tính vùng cho một điểm ứng viên khi chưa có mã từ Excel. Nếu một điểm lỗi, ghi rõ điểm đó để bên nhận biết kết quả chưa đủ.

[Quay lại phân công](README.md)
