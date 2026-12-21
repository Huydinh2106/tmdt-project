# TM — Thương hiệu, chuỗi và tuyến đường thương mại

**Kết quả.** Người dùng so sánh các chuỗi trong một khu vực, chọn hai tuyến phố để xem số cửa hàng mỗi km và nhận biết đối thủ cùng ngành.

**Phạm vi.** Dùng [brands](../../frontend/src/features/brands/workspace-panel.ts) làm điểm vào. Đặt xử lý tuyến ở `frontend/src/features/commercial-streets/`. Xem [module POI](../../frontend/src/features/poi/README.md) và [nguồn dữ liệu đường](../DATA_SOURCES.md#đường-giao-thông-hà-nội).

## Năm mốc

- [ ] **Giao diện.** Cho lọc theo địa bàn, ngành, thương hiệu và khoảng cách tới tuyến. Hiện tên đoạn đường, chiều dài, số điểm, cơ cấu ngành và mật độ.
- [ ] **Chức năng độc lập.** Dùng POI hiện có. Giữ tên gốc, nhóm các tên đã xác minh, tách điểm chưa rõ thương hiệu. Thử hai đường cùng tên và một cửa hàng gần giao lộ. Tính mỗi điểm một lần trên mỗi tuyến, kể cả khi tuyến gồm nhiều đoạn.
- [ ] **Dữ liệu thật.** [Lớp đường hiện có](../../python-services/etl/hanoi_roads.py) chưa giữ mã và tên tuyến. Tách quy trình đọc các trường này từ nguồn gốc có giấy phép. Đo chiều dài đoạn được chọn và loại đoạn dài 0 m. Đếm POI đủ phạm vi theo quyền người dùng, tránh lấy số ghim đang vẽ làm tổng. Trong khi chờ dữ liệu tuyến, tiếp tục thống kê theo chuỗi và ô.
- [ ] **Tích hợp.** Đối chiếu mã thương hiệu với [DL](05-nhap-excel.md). Chốt `CompetitionQuery` cùng [ML](04-toi-uu-mang-luoi.md), gồm mã ô H3, cấp lưới, nguồn, kỳ, ngành và chuỗi cần loại. Trả danh sách `CompetitionCell` qua `getCompetition` theo [hợp đồng](00-hop-dong.md).
- [ ] **Nghiệm thu.** Đổi thương hiệu rồi hỏi WebGIS AI “Tuyến nào có nhiều đối thủ mỗi km hơn?”. So danh sách, thứ hạng và câu trả lời trên cùng bộ lọc. Đổi tài khoản để kiểm tra bộ lọc không lộ chuỗi riêng.

## Bàn giao sớm

Gửi ML kết quả ba ô mẫu cùng cấp. Bên nhận kiểm tra 3 đối thủ, 0 đối thủ và thiếu dữ liệu được giữ tách biệt. Khi thử riêng mật độ tuyến, 6 cửa hàng trên 2 km phải xếp sau 4 cửa hàng trên 1 km theo mật độ giảm dần.

[Quay lại phân công](README.md)
