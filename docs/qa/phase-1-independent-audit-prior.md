# Kiểm thử độc lập Giai đoạn 1 · Nghiên cứu mặt bằng Hà Nội

**NOT READY** · Kiểm thử ngày 21/12/2026 theo giờ Hà Nội · Git `cc3e3e3416d1` cùng các thay đổi chưa commit. [Thư mục bằng chứng](../../output/qa/phase-1/).

## A. Tóm tắt điều hành

Chưa dùng kết quả để chốt thuê, quyết định vốn hoặc đề xuất tự động. **Công thức xếp hạng khớp đối chiếu độc lập trên lưới đủ dữ liệu**, nhưng đầu vào vị trí, cách nhập tiền và lựa chọn công cụ AI có thể làm thay đổi kết luận. Một điểm ngoài Hà Nội 192,61 m vẫn được chấm. Với đúng mẫu tài chính, gõ giá đơn `45.000` thay cho `45000` làm giao diện báo 85.471 thay vì 86 đơn/ngày. Sáu câu yêu cầu phân tích vị trí không gọi công cụ xếp hạng chuyên dụng trong lần chạy provider thật với dịch vụ dữ liệu mô phỏng.

**355 ca** gồm **295 PASS**, **45 FAIL**, **10 BLOCKED** và **5 NOT TESTED**. Đã thực thi 340/355 ca, độ bao phủ trên danh mục **95,8%**. Tỷ lệ thành công trên các ca đã thực thi là **86,8%**. Đây là độ bao phủ ca, không đo độ bao phủ dòng mã. Một ca có thể kiểm tra nhiều đại lượng. Các biến thể dữ liệu, điểm và màn hình được tính riêng khi có dòng riêng ở mục C. Tám test TAP hiện có được tính chung trong một ca chạy lệnh.

**21 lỗi phân biệt** gồm **0 P0**, **5 P1**, **12 P2**, **4 P3**. Nhiều ca có thể cùng nguyên nhân. Việc checkout HEAD thiếu tệp là rủi ro đóng gói riêng. Một ca FAIL về gọi công cụ có thể vẫn trả số đúng. Các lỗi chỉ tái hiện khi làm hỏng đầu vào cần phân biệt với lỗi xuất hiện trên dữ liệu gốc. Không có bằng chứng mất dữ liệu. Phân quyền liên tài khoản chưa được xác nhận.

### Phạm vi bằng chứng

- **Thật** Chạy mã đang có trên Windows, Node 22.18.0, Next 16.4.6, trình duyệt Chromium qua Playwright, bản đồ WeMap, endpoint khách, SQL và RPC Cloud chỉ đọc. Dùng dev sẵn có trên cổng 3000 và tự khởi chạy production trên 3211. Ảnh khách không thay danh tính. Lần nhấp đầu khi dev đang khởi động vượt 12 giây, chờ canvas rồi thử lại thành công.
- **Kết hợp** Chặn yêu cầu trình duyệt với Supabase, thay userId ở HTML cho ca cần trạng thái đăng nhập, phát lại dữ liệu tham chiếu Cloud và fixture. Thử riêng provider thật với API cô lập, SSR và REST giả lập. Dùng SSE mô phỏng để kiểm tra điều khiển bản đồ, hội thoại và phát lại. Không có chuỗi đầu cuối đã xác minh bằng JWT người dùng thật.
- **Giới hạn** Không ghi dữ liệu chung, không thay đổi schema, không áp dụng migration, không chạy Docker. Các ca trạng thái phiên mô phỏng không chứng minh cách ly tài khoản. Một lần trả lời AI chỉ phản ánh lần thử đó. Lỗi React 418 khi thay HTML không được tính là lỗi hydration sản phẩm.
- **Tái lập** [Trạng thái Git](../../output/qa/phase-1/core/status.txt), [mã kiểm thử](../../output/qa/phase-1/core/), [dữ liệu và GIS](../../output/qa/phase-1/gis/), [trình duyệt](../../output/qa/phase-1/ui/), [AI](../../output/qa/phase-1/ai/). Tất cả đường dẫn bằng chứng ngắn dưới đây tính từ `output/qa/phase-1/`. Ảnh có hậu tố exception hoặc mục slow-exception ghi lần thử tự động trước khi sửa bộ chọn, kết quả cuối dùng ca chạy lại có tên tương ứng.

## B. Kết quả theo tính năng

| Tính năng | Tổng | PASS | FAIL | BLOCKED | NOT TESTED | Nhận xét |
| --- | --- | --- | --- | --- | --- | --- |
| Dữ liệu Cloud | 14 | 10 | 4 | 0 | 0 | Tách dữ liệu thật khỏi fixture hỏng |
| Chấm điểm | 52 | 43 | 9 | 0 | 0 | Sai ô sát biên và ngoài phạm vi |
| Mẫu ngành | 19 | 19 | 0 | 0 | 0 | Năm bộ mặc định |
| Thiếu cung | 19 | 18 | 1 | 0 | 0 | Xem điều kiện trọng số |
| Tương đồng | 15 | 15 | 0 | 0 | 0 | Đối chiếu RMS và loại ô mẫu |
| Vùng vẽ | 36 | 34 | 2 | 0 | 0 | Tâm ô khác POI thực |
| Tài chính | 79 | 72 | 6 | 1 | 0 | Hai lỗi P1 |
| UI/UX | 13 | 9 | 3 | 0 | 1 | Tám kích thước |
| Hồi quy | 30 | 20 | 3 | 7 | 0 | Ghi và tài khoản thật bị chặn |
| Stress UI | 9 | 8 | 0 | 0 | 1 | Xem phạm vi ở mục C |
| WebGIS AI / MCP | 41 | 27 | 12 | 2 | 0 | Xem phạm vi ở mục C |
| Build và CI | 9 | 8 | 1 | 0 | 0 | Kiểm tra cả tệp ngoài Git |
| Runtime | 2 | 2 | 0 | 0 | 0 | Xem phạm vi ở mục C |
| Bất thường | 14 | 10 | 4 | 0 | 0 | HTTP và mất mạng mô phỏng |
| Phạm vi khác | 3 | 0 | 0 | 0 | 3 | Xem phạm vi ở mục C |
| **Tổng** | 355 | 295 | 45 | 10 | 5 |  |

## C. Danh sách ca kiểm thử

FIN-01 dùng mẫu 800 / 25 / 35 / 15 triệu, 45.000 đ, 35%, 150 đơn và 30 ngày. Các dòng FIN còn lại ghi trường thay đổi so với mẫu. None nghĩa là không có giá trị hợp lệ. Mỗi dòng tra được trong JSON theo ID hoặc bước tương ứng.

### Dữ liệu Cloud

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G001 | Dữ liệu Cloud | SQL chỉ đọc vai trò authenticated | So danh mục, bảng gốc và bốn dải | 4223 | 4223 | PASS | [gis/stats.json](../../output/qa/phase-1/gis/stats.json) |
| G002 | Dữ liệu Cloud | Bốn dải | Gộp mã H3, kiểm tra tổng POI theo ngành | {'anchor': 2706, 'education': 2411, 'finance': 1841, 'fnb': 73805, 'health': 755, 'retail': 2825} | 209 trùng, 84343 điểm | PASS | [gis/stats.json](../../output/qa/phase-1/gis/stats.json) |
| G003 | Dữ liệu Cloud | Phường xã | Đối chiếu số hình học RPC, SQL | 126 | 126 | PASS | [gis/stats.json](../../output/qa/phase-1/gis/stats.json) |
| G004 | Dữ liệu Cloud | Cùng snapshot | Đọc lại danh mục và dải đầu | Như lần đầu | True | PASS | [gis/stats.json](../../output/qa/phase-1/gis/stats.json) |
| G005 | Dữ liệu Cloud | RPC không chia dải | Truy vấn khung Hà Nội H3, F&B | 2000 mỗi lớp | [2000, 2000] | PASS | [gis/stats.json](../../output/qa/phase-1/gis/stats.json) |
| G006 | Dữ liệu Cloud | Fixture truncated | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | Dữ liệu vùng chưa đầy đủ. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G007 | Dữ liệu Cloud | Fixture omitted | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | Lưới thị trường chưa tải đủ. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G008 | Dữ liệu Cloud | Fixture missingSupply | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | Ô thị trường không hợp lệ. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G009 | Dữ liệu Cloud | Fixture wrongPeriod | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | Ô thị trường không hợp lệ. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G010 | Dữ liệu Cloud | Fixture oldMeta | Biến đổi cache, loadMarketGrid | Kỳ 13/12/2026 | ['2026-12-13', 4223, 202] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G011 | Dữ liệu Cloud | Fixture invalidId | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | ['2026-12-13', 4223, 202] | FAIL | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G012 | Dữ liệu Cloud | Fixture inconsistent | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | ['2026-12-13', 4223, 202] | FAIL | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G013 | Dữ liệu Cloud | Fixture wrongGeometry | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | ['2026-12-13', 4223, 202] | FAIL | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G014 | Dữ liệu Cloud | Fixture duplicate | Biến đổi cache, loadMarketGrid | Chặn đầu vào sai | ['2026-12-13', 4223, 9999999] | FAIL | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |

### Chấm điểm

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G015 | Chấm điểm | Cloud P1 (105.85200000,21.02800000) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G016 | Chấm điểm | Cloud P2 (105.82800000,21.04500000) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4a7fffff · Phường Tây Hồ · 69.8516 | 88415cb4a7fffff · Phường Tây Hồ · 69.8516 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G017 | Chấm điểm | Cloud P3 (105.77500000,21.01300000) | H3 Python, Shapely, pandas so research và wardAt | 8841436941fffff · Phường Từ Liêm · 72.9488 | 8841436941fffff · Phường Từ Liêm · 72.9488 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G018 | Chấm điểm | Cloud P4 (105.83100000,20.95000000) | H3 Python, Shapely, pandas so research và wardAt | 88415cb699fffff · Xã Đại Thanh · 72.6081 | 88415cb699fffff · Xã Đại Thanh · 72.6081 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G019 | Chấm điểm | Cloud P5 (105.74200000,21.10100000) | H3 Python, Shapely, pandas so research và wardAt | 88415ca6a9fffff · Phường Thượng Cát · 67.3588 | 88415ca6a9fffff · Phường Thượng Cát · 67.3588 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G020 | Chấm điểm | Cloud P6 (105.48000000,21.10900000) | H3 Python, Shapely, pandas so research và wardAt | 88415dd547fffff · Phường Tùng Thiện · 59.8708 | 88415dd547fffff · Phường Tùng Thiện · 59.8708 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G021 | Chấm điểm | Cloud P7 (105.83500000,21.21000000) | H3 Python, Shapely, pandas so research và wardAt | 88415cae57fffff · Xã Sóc Sơn · 48.8723 | 88415cae57fffff · Xã Sóc Sơn · 48.8723 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G022 | Chấm điểm | Cloud P8 (105.75000000,20.71000000) | H3 Python, Shapely, pandas so research và wardAt | 88414370e9fffff · Xã Hồng Sơn · 40.4458 | 88414370e9fffff · Xã Hồng Sơn · 40.4458 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G023 | Chấm điểm | Cloud P9 (105.91100000,21.04500000) | H3 Python, Shapely, pandas so research và wardAt | 88415cb557fffff · Phường Phúc Lợi · 62.1623 | 88415cb557fffff · Phường Phúc Lợi · 62.1623 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G024 | Chấm điểm | Cloud P10 (105.88900000,21.10000000) | H3 Python, Shapely, pandas so research và wardAt | 88415ca2d7fffff · Xã Đông Anh · 59.1516 | 88415ca2d7fffff · Xã Đông Anh · 59.1516 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G025 | Chấm điểm | Cloud P11 (106.70000000,10.80000000) | H3 Python, Shapely, pandas so research và wardAt | ngoài lưới · ngoài địa giới · — | ngoài lưới · ngoài địa giới · — | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G026 | Chấm điểm | Cloud P12 (105.65786531,20.96972100) | H3 Python, Shapely, pandas so research và wardAt | 88414368c3fffff · Xã Hưng Đạo · 49.24 | 88414368c3fffff · Xã Hưng Đạo · 49.24 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G027 | Chấm điểm | Cloud P13 (105.74792632,21.03122300) | H3 Python, Shapely, pandas so research và wardAt | 8841436903fffff · Phường Xuân Phương · 63.1297 | 8841436903fffff · Phường Xuân Phương · 63.1297 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G028 | Chấm điểm | Cloud P14 (105.66849836,21.09447750) | H3 Python, Shapely, pandas so research và wardAt | 88415dd305fffff · Xã Đan Phượng · 54.1048 | 88415dd305fffff · Xã Đan Phượng · 54.1048 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G029 | Chấm điểm | Cloud P15 (105.74882018,21.08681100) | H3 Python, Shapely, pandas so research và wardAt | 88415ca6e3fffff · Phường Thượng Cát · 59.705 | 88415ca6e3fffff · Phường Thượng Cát · 59.705 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G030 | Chấm điểm | Cloud P16 (105.81663523,21.02611450) | H3 Python, Shapely, pandas so research và wardAt | 88415cb487fffff · Phường Giảng Võ · 74.3181 | 88415cb487fffff · Phường Giảng Võ · 74.3181 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G031 | Chấm điểm | Cloud P17 (105.68382622,20.78152050) | H3 Python, Shapely, pandas so research và wardAt | 8841436239fffff · Xã Phúc Sơn · 43.1273 | 8841436239fffff · Xã Phúc Sơn · 43.1273 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G032 | Chấm điểm | Cloud P18 (105.85150290,21.00146600) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4cdfffff · Phường Bạch Mai · 74.5722 | 88415cb4cdfffff · Phường Bạch Mai · 74.5722 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G033 | Chấm điểm | Cloud P19 (105.89621360,20.97609900) | H3 Python, Shapely, pandas so research và wardAt | 88415cb637fffff · Phường Lĩnh Nam · 70.322 | 88415cb637fffff · Phường Lĩnh Nam · 70.322 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G034 | Chấm điểm | Cloud P20 (105.45820757,21.12304200) | H3 Python, Shapely, pandas so research và wardAt | 88415dd539fffff · Phường Tùng Thiện · 48.8813 | 88415dd539fffff · Phường Tùng Thiện · 48.8813 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G035 | Chấm điểm | Cloud P21 (105.84988438,21.24548200) | H3 Python, Shapely, pandas so research và wardAt | 88415cae21fffff · Xã Sóc Sơn · 56.046 | 88415cae21fffff · Xã Sóc Sơn · 56.046 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G036 | Chấm điểm | Cloud P22 (105.75342665,20.61991600) | H3 Python, Shapely, pandas so research và wardAt | 8841430d33fffff · Xã Hương Sơn · 27.0662 | 8841430d33fffff · Xã Hương Sơn · 27.0662 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G037 | Chấm điểm | Cloud P23 (105.84758784,21.03792821) | H3 Python, Shapely, pandas so research và wardAt | 88415cb5dbfffff · Phường Hoàn Kiếm · 74.7645 | 88415cb5dbfffff · Phường Hoàn Kiếm · 74.7645 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G038 | Chấm điểm | Cloud P24 (105.81641144,21.01171784) | H3 Python, Shapely, pandas so research và wardAt | 88415cb48bfffff · Phường Đống Đa · 74.5296 | 88415cb48bfffff · Phường Đống Đa · 74.5296 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G039 | Chấm điểm | Cloud P25 (105.72269136,20.63830318) | H3 Python, Shapely, pandas so research và wardAt | 8841430da5fffff · Xã Mỹ Đức · 32.4159 | 8841430da5fffff · Xã Mỹ Đức · 32.4159 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G040 | Chấm điểm | Cloud P26 (105.85940797,20.97607808) | H3 Python, Shapely, pandas so research và wardAt | 88415cb6a9fffff · Phường Hoàng Mai · 79.681 | 88415cb6a9fffff · Phường Hoàng Mai · 79.681 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G041 | Chấm điểm | Cloud P27 (105.67589479,20.68200238) | H3 Python, Shapely, pandas so research và wardAt | 884143773dfffff · ngoài địa giới · — | 884143773dfffff · ngoài địa giới · — | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G042 | Chấm điểm | Cloud P28 (105.46128757,20.95070795) | H3 Python, Shapely, pandas so research và wardAt | 8841436c91fffff · Xã Yên Xuân · — | 8841436c91fffff · Xã Yên Xuân · — | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G043 | Chấm điểm | Cloud P29 (105.68303751,20.70379209) | H3 Python, Shapely, pandas so research và wardAt | 884143754dfffff · Xã Hồng Sơn · 34.9183 | 884143754dfffff · Xã Hồng Sơn · 34.9183 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G044 | Chấm điểm | Cloud P30 (105.85573900,21.02683500) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4edfffff · Phường Hoàn Kiếm · 74.8143 | 88415cb4edfffff · Phường Hoàn Kiếm · 74.8143 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G045 | Chấm điểm | Cloud P31 (105.85601900,21.02931350) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G046 | Chấm điểm | Cloud P32 (105.85200000,21.02800000) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G047 | Chấm điểm | Cloud P33 (105.85601910,21.02931349) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb433fffff · Phường Hoàn Kiếm · 73.6932 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G048 | Chấm điểm | Cloud P34 (105.85412156,21.03332608) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb5d9fffff · Phường Hoàn Kiếm · 73.811 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G049 | Chấm điểm | Cloud P35 (105.84948596,21.03391559) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb5dbfffff · Phường Hoàn Kiếm · 74.7645 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G050 | Chấm điểm | Cloud P36 (105.84674790,21.03049251) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | 88415cb4e7fffff · Phường Hoàn Kiếm · 74.6071 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G051 | Chấm điểm | Cloud P37 (105.84864556,21.02648008) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4e1fffff · Phường Cửa Nam · 74.6431 | 88415cb4e5fffff · Phường Cửa Nam · 74.705 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G052 | Chấm điểm | Cloud P38 (105.85328096,21.02589059) | H3 Python, Shapely, pandas so research và wardAt | 88415cb4edfffff · Phường Hoàn Kiếm · 74.8143 | 88415cb4e5fffff · Phường Hoàn Kiếm · 74.705 | FAIL | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G053 | Chấm điểm | Cloud P39 (105.66812305,20.67473600) | H3 Python, Shapely, pandas so research và wardAt | 8841437739fffff · ngoài địa giới · 37.2975 | 8841437739fffff · ngoài địa giới · 37.2975 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G054 | Chấm điểm | Cloud P40 (105.69705836,20.97827319) | H3 Python, Shapely, pandas so research và wardAt | 8841436815fffff · Xã Hưng Đạo · 46.5471 | 8841436815fffff · Xã Hưng Đạo · 46.5471 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G055 | Chấm điểm | Cloud P41 (105.69707836,20.97827319) | H3 Python, Shapely, pandas so research và wardAt | 8841436815fffff · Xã An Khánh · 46.5471 | 8841436815fffff · Xã An Khánh · 46.5471 | PASS | [gis/points.json](../../output/qa/phase-1/gis/points.json) |
| G061 | Chấm điểm | Cloud Q1 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G064 | Chấm điểm | Cloud Q4 retail score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 7.105427357601002e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G067 | Chấm điểm | Cloud Q7 health score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G070 | Chấm điểm | Cloud Q10 education score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G073 | Chấm điểm | Cloud Q13 finance score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G126 | Chấm điểm | Cloud P39 · ranh hành chính | ST_Covers địa giới gốc, tính điểm và tìm tương đồng | Chặn hoặc cảnh báo ngoài Hà Nội | Cách ranh 192.61381211 m, điểm 37.29752463350156, 4145 kết quả | FAIL | [gis/boundaries.json](../../output/qa/phase-1/gis/boundaries.json) |
| G127 | Chấm điểm | P30 đỉnh GeoJSON | Đảo thứ tự ô, chọn cùng điểm | Cùng mã nếu thứ tự khác | 88415cb4edfffff / 88415cb433fffff | FAIL | [gis/boundaries.json](../../output/qa/phase-1/gis/boundaries.json) |
| G128 | Chấm điểm | P31 cạnh GeoJSON | Đảo thứ tự ô, chọn cùng điểm | Cùng mã nếu thứ tự khác | 88415cb4e5fffff / 88415cb433fffff | FAIL | [gis/boundaries.json](../../output/qa/phase-1/gis/boundaries.json) |
| UI-T24 | Chấm điểm | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn mẫu từ hạng 1 theo điểm phù hợp | Thông tin khớp hạng 1 và có 5 thành phần | Tây Mỗ 88,4/100, thành phần 92/94/73/89/99 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T26 | Chấm điểm | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn kịch bản giả lập QA A | Chấm tại 105,838 E 21,033 N | Ba Đình 74,6/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T42 | Chấm điểm | Phiên mô phỏng, lưới Cloud lưu cục bộ | Dùng tâm khảo sát bán kính 20,99128 N 105,64952 E | Tọa độ trùng tới 4 chữ số | 20,9913 N 105,6495 E · Quốc Oai 62,2/100 | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |

### Mẫu ngành

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G056 | Mẫu ngành | fnb | So mẫu, tổng và bổ trợ | Tổng 100, đúng bảng 5 ngành | {'name': 'Ăn uống', 'weights': [25, 20, 25, 15, 15], 'related': ['education', 'retail']} | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G057 | Mẫu ngành | retail | So mẫu, tổng và bổ trợ | Tổng 100, đúng bảng 5 ngành | {'name': 'Bán lẻ', 'weights': [35, 20, 25, 10, 10], 'related': ['fnb', 'education']} | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G058 | Mẫu ngành | health | So mẫu, tổng và bổ trợ | Tổng 100, đúng bảng 5 ngành | {'name': 'Y tế', 'weights': [40, 10, 25, 10, 15], 'related': ['retail', 'education']} | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G059 | Mẫu ngành | education | So mẫu, tổng và bổ trợ | Tổng 100, đúng bảng 5 ngành | {'name': 'Giáo dục', 'weights': [35, 25, 20, 10, 10], 'related': ['retail', 'health']} | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G060 | Mẫu ngành | finance | So mẫu, tổng và bổ trợ | Tổng 100, đúng bảng 5 ngành | {'name': 'Tài chính', 'weights': [15, 35, 20, 15, 15], 'related': ['retail', 'fnb']} | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G076 | Mẫu ngành | Mọi trọng số = 0 | Tính điểm | Từ chối | Cần ít nhất một trọng số dương. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G077 | Mẫu ngành | Cloud Q17 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G078 | Mẫu ngành | Cloud Q18 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G079 | Mẫu ngành | Cloud Q19 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G080 | Mẫu ngành | Cloud Q20 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G081 | Mẫu ngành | Cloud Q21 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4146 ô, sai số <1e-8 | 4146 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G084 | Mẫu ngành | Cloud Q24 fnb score | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 0 ô, sai số <1e-8 | 0 ô, max Δ None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| UI-T13 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Kéo Dân số sang phải qua 10 bước | Giá trị cuối 100 | 100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T14 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Ăn uống và đọc 5 thanh, hạng 1 | Trọng số [25, 20, 25, 15, 15] và cập nhật hạng 1 | 25,20,25,15,15 · Phường Tây Mỗ 21.0062, 105.7405 88,4/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T15 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Bán lẻ và đọc 5 thanh, hạng 1 | Trọng số [35, 20, 25, 10, 10] và cập nhật hạng 1 | 35,20,25,10,10 · Phường Tây Hồ 21.0495, 105.8160 86,5/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T16 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Tài chính và đọc 5 thanh, hạng 1 | Trọng số [15, 35, 20, 15, 15] và cập nhật hạng 1 | 15,35,20,15,15 · Phường Hà Đông 20.9638, 105.7781 88,8/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T17 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Y tế và đọc 5 thanh, hạng 1 | Trọng số [40, 10, 25, 10, 15] và cập nhật hạng 1 | 40,10,25,10,15 · Phường Giảng Võ 21.0197, 105.8126 87,8/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T18 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Giáo dục và đọc 5 thanh, hạng 1 | Trọng số [35, 25, 20, 10, 10] và cập nhật hạng 1 | 35,25,20,10,10 · Phường Hồng Hà 21.0207, 105.8644 90,1/100 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T19 | Mẫu ngành | Phiên mô phỏng, lưới Cloud lưu cục bộ | Home trên cả 5 thanh trong Phù hợp | Chặn điểm vô nghĩa | Tăng ít nhất một trọng số. | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |

### Thiếu cung

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G062 | Thiếu cung | Cloud Q2 fnb gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 3778 ô, sai số <1e-8 | 3778 ô, max Δ 5.684341886080802e-14 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G065 | Thiếu cung | Cloud Q5 retail gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 3840 ô, sai số <1e-8 | 3840 ô, max Δ 1.7763568394002505e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G068 | Thiếu cung | Cloud Q8 health gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 3939 ô, sai số <1e-8 | 3939 ô, max Δ 8.881784197001252e-16 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G071 | Thiếu cung | Cloud Q11 education gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 3359 ô, sai số <1e-8 | 3359 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G074 | Thiếu cung | Cloud Q14 finance gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 3957 ô, sai số <1e-8 | 3957 ô, max Δ 1.7763568394002505e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G085 | Thiếu cung | Cloud Q25 fnb gap | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 13 ô, sai số <1e-8 | 13 ô, max Δ 1.4210854715202004e-14 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G092 | Thiếu cung | Fixture không cung | So cung tham chiếu | None | None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G093 | Thiếu cung | Fixture không dân | So cung tham chiếu | None | None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G094 | Thiếu cung | Fixture không thu nhập | So cung tham chiếu | None | None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G095 | Thiếu cung | Fixture ít dân, thu nhập cao | So cung tham chiếu | 0.20162016201620162 | 0.20162016201620162 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G096 | Thiếu cung | Fixture mẫu 0 dân | So cung tham chiếu | 0 | 0 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G097 | Thiếu cung | fnb tại P1 | Kiểm tra % chênh lệch | -507.50212587159507 | -507.50212587159507 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G098 | Thiếu cung | retail tại P1 | Kiểm tra % chênh lệch | -569.7252198867718 | -569.7252198867718 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G099 | Thiếu cung | health tại P1 | Kiểm tra % chênh lệch | -828.6271788675501 | -828.6271788675499 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G100 | Thiếu cung | education tại P1 | Kiểm tra % chênh lệch | 3.3322759539870184 | 3.3322759539870406 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G101 | Thiếu cung | finance tại P1 | Kiểm tra % chênh lệch | -1846.1278669687538 | -1846.1278669687538 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| UI-T20 | Thiếu cung | Phiên mô phỏng, lưới Cloud lưu cục bộ | Đặt cả 5 thanh bằng 0 rồi chọn Thiếu cung | Hạng thiếu cung độc lập trọng số điểm | Tăng ít nhất một trọng số. | FAIL | [ui/gapzero.png](../../output/qa/phase-1/ui/gapzero.png) |
| UI-T21 | Thiếu cung | Phiên mô phỏng, lưới Cloud lưu cục bộ | Khôi phục mẫu ăn uống | Trở về 25/20/25/15/15 và xếp hạng | 3.778 ô, Phương Liệt +76,2 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T22 | Thiếu cung | Phiên mô phỏng, lưới Cloud lưu cục bộ | Dân số tối thiểu 100 triệu | Hiện trạng thái không có kết quả | Chưa có ô phù hợp | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |

### Tương đồng

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G063 | Tương đồng | Cloud Q3 fnb similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4145 ô, sai số <1e-8 | 4145 ô, max Δ 1.1368683772161603e-13 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G066 | Tương đồng | Cloud Q6 retail similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4145 ô, sai số <1e-8 | 4145 ô, max Δ 7.105427357601002e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G069 | Tương đồng | Cloud Q9 health similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4145 ô, sai số <1e-8 | 4145 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G072 | Tương đồng | Cloud Q12 education similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4145 ô, sai số <1e-8 | 4145 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G075 | Tương đồng | Cloud Q15 finance similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 4145 ô, sai số <1e-8 | 4145 ô, max Δ 3.552713678800501e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G082 | Tương đồng | Cloud Q22 fnb similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 0 ô, sai số <1e-8 | 0 ô, max Δ None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G083 | Tương đồng | Cloud Q23 fnb similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 0 ô, sai số <1e-8 | 0 ô, max Δ None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G086 | Tương đồng | Cloud Q26 fnb similar | So toàn bộ điểm, thành phần, đối thủ, tập mã và thứ tự theo điểm | 1090 ô, sai số <1e-8 | 1090 ô, max Δ 7.105427357601002e-15 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G087 | Tương đồng | Fixture giống nhau | So khoảng cách RMS | 100 | 100 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G088 | Tương đồng | Fixture đối lập | So khoảng cách RMS | 0 | 0 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G089 | Tương đồng | Fixture khác dân số | So khoảng cách RMS | 55.278640450004204 | 55.278640450004204 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G090 | Tương đồng | Fixture cùng điểm tổng | So khoảng cách RMS | 36.754446796632415 | 36.754446796632415 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G091 | Tương đồng | Fixture khác biến trọng số 0 | So khoảng cách RMS | 100 | 100 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| UI-T23 | Tương đồng | Phiên mô phỏng, lưới Cloud lưu cục bộ | Mở khi chưa chọn mẫu và thử Bỏ điểm sau khi đã chọn | Yêu cầu chọn điểm ở cả hai lần | Chọn một điểm mẫu có đủ dữ liệu | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T25 | Tương đồng | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn Tây Mỗ rồi Tìm tương đồng | Loại mẫu, top 5 có % | 4.145 ứng viên, Đông Anh 91,9% | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |

### Vùng vẽ

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G102 | Vùng vẽ | RPC 2000 | polygonOutlets nhận mẫu cắt | Không công bố số đếm | None | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G103 | Vùng vẽ | chữ nhật | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [1, 0, 24032, 1540] | [1, 0, 24032, 1540] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G104 | Vùng vẽ | chữ nhật · POI | So điểm SQL gốc và top 5 loại | 1894 | 1894 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G105 | Vùng vẽ | tam giác | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [1, 0, 24032, 1540] | [1, 0, 24032, 1540] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G106 | Vùng vẽ | tam giác · POI | So điểm SQL gốc và top 5 loại | 678 | 678 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G107 | Vùng vẽ | lõm | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [1, 0, 24032, 1540] | [1, 0, 24032, 1540] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G108 | Vùng vẽ | lõm · POI | So điểm SQL gốc và top 5 loại | 999 | 999 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G109 | Vùng vẽ | nhỏ hơn ô | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [0, 0, 0, 0] | [0, 0, 0, 0] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G110 | Vùng vẽ | nhỏ hơn ô · POI | So điểm SQL gốc và top 5 loại | 4 | 4 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G111 | Vùng vẽ | dải hẹp | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [0, 0, 0, 0] | [0, 0, 0, 0] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G112 | Vùng vẽ | dải hẹp · POI | So điểm SQL gốc và top 5 loại | 21 | 21 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G113 | Vùng vẽ | ngoài HN | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [0, 0, 0, 0] | [0, 0, 0, 0] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G114 | Vùng vẽ | toàn vùng | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [4223, 61, 8485997, 73760] | [4223, 61, 8485997, 73760] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G115 | Vùng vẽ | tự cắt | polygonError | Báo lỗi | Đường biên tự cắt. Hãy lùi một đỉnh. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G116 | Vùng vẽ | trùng đỉnh | polygonError | Báo lỗi | Các đỉnh phải khác nhau. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G117 | Vùng vẽ | thẳng hàng | polygonError | Báo lỗi | Vùng quá nhỏ hoặc các đỉnh thẳng hàng. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G118 | Vùng vẽ | 2 đỉnh | polygonError | Báo lỗi | Chọn từ 3 đến 50 đỉnh. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G119 | Vùng vẽ | quá nhỏ | polygonError | Báo lỗi | Vùng quá nhỏ hoặc các đỉnh thẳng hàng. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G120 | Vùng vẽ | tâm trên biên | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [1, 0, 24032, 1540] | [0, 0, 0, 0] | FAIL | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G121 | Vùng vẽ | lồi 5 đỉnh | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [0, 0, 0, 0] | [0, 0, 0, 0] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G122 | Vùng vẽ | lồi 5 đỉnh · POI | So điểm SQL gốc và top 5 loại | 634 | 634 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G123 | Vùng vẽ | 50 đỉnh | So 204 điểm, số tâm, thiếu, dân, F&B với Shapely và H3 | [0, 0, 0, 0] | [0, 0, 0, 0] | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G124 | Vùng vẽ | 50 đỉnh · POI | So điểm SQL gốc và top 5 loại | 741 | 741 | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| G125 | Vùng vẽ | 51 đỉnh | polygonError | Báo lỗi | Chọn từ 3 đến 50 đỉnh. | PASS | [gis/actual.json](../../output/qa/phase-1/gis/actual.json) |
| UI-T09 | Vùng vẽ | Cảm ứng giả lập 390px | Chạm 3 đỉnh, Hoàn tất, Bỏ vùng | Hiện 3/50, nút hoạt động | Vẽ vùng · 3/50 đỉnh | PASS | [ui/touch-390.png](../../output/qa/phase-1/ui/touch-390.png) |
| UI-T10 | Vùng vẽ | Cảm ứng giả lập 360px | Chạm 3 đỉnh, Hoàn tất, Bỏ vùng | Hiện 3/50, nút hoạt động | Vẽ vùng · 3/50 đỉnh | PASS | [ui/touch-360.png](../../output/qa/phase-1/ui/touch-360.png) |
| UI-T32 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Mở Vẽ vùng và nhấp khi bản đồ chưa tải xong | Chưa mời chọn đỉnh khi chưa sẵn sàng | Đã mời chạm nhưng vẫn 0/50 và Lùi bị khóa | FAIL | [ui/error-polygons.png](../../output/qa/phase-1/ui/error-polygons.png) |
| UI-T33 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Vẽ 2 đỉnh, Lùi, Hủy | Khóa Hoàn tất, trở về 1 rồi hủy | 1/50, mất thanh vẽ khi hủy | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T34 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Vẽ hình nơ rồi Escape | Chặn tự cắt, hủy được | Đường biên tự cắt, Hoàn tất bị khóa | PASS | [ui/cross.png](../../output/qa/phase-1/ui/cross.png) |
| UI-T35 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Thêm ba đỉnh, pan và zoom rồi Hoàn tất | Giữ ba đỉnh, hiện thống kê | 3/50 và tổng hợp 789 ô | PASS | [ui/triangle.png](../../output/qa/phase-1/ui/triangle.png) |
| UI-T36 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Trả fixture POI cố định 2.000 dòng cho vùng vẽ | Ẩn tổng theo tọa độ | Cảnh báo quá nhiều điểm, vẫn có tổng theo ô | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T37 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Vẽ lại rồi Escape | Giữ vùng cũ | Vùng 3 đỉnh, 789 ô | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T38 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Vẽ lại bằng đa giác lõm, bỏ vùng | Thay kết quả, xóa được | 5 đỉnh, 533 ô, mở được lượt vẽ mới | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T39 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Đang vẽ đổi sang Địa điểm | Tắt bắt điểm | Không còn thanh vẽ | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T40 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Bấm 51 lần trên bản đồ | Nhận tối đa 50 và hoàn tất được | 50/50, vùng 50 đỉnh, 1.137 ô | PASS | [ui/retry-fifty.png](../../output/qa/phase-1/ui/retry-fifty.png) |
| UI-T54 | Vùng vẽ | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chuyển sang vệ tinh giữa lúc vẽ | Giữ 3 đỉnh, đường viền tương phản | Giữ 3/50, đường xanh viền trắng, ảnh nền HTTP 200 | PASS | [ui/satellite-ready.png](../../output/qa/phase-1/ui/satellite-ready.png) |

### Tài chính

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FIN-01 | Tài chính | Mẫu chuẩn | So 3 mức đơn với Decimal | Hòa vốn 86, lãi 5.6625e+07, hoàn vốn 14.128 | Hòa vốn 86, lãi 5.6625e+07, hoàn vốn 14.128 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-02 | Tài chính | {'orders': 0} | So 3 mức đơn với Decimal | Hòa vốn 86, lãi -7.5e+07, hoàn vốn None | Hòa vốn 86, lãi -7.5e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-03 | Tài chính | {'cost': 0} | So 3 mức đơn với Decimal | Hòa vốn 56, lãi 1.275e+08, hoàn vốn 6.27451 | Hòa vốn 56, lãi 1.275e+08, hoàn vốn 6.27451 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-04 | Tài chính | {'cost': 100} | So 3 mức đơn với Decimal | Hòa vốn None, lãi -7.5e+07, hoàn vốn None | Hòa vốn None, lãi -7.5e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-05 | Tài chính | {'cost': 101} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-06 | Tài chính | {'ticket': 0} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-07 | Tài chính | {'rent': 0, 'payroll': 0, 'other': 0} | So 3 mức đơn với Decimal | Hòa vốn 0, lãi 1.31625e+08, hoàn vốn 6.07787 | Hòa vốn 0, lãi 1.31625e+08, hoàn vốn 6.07787 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-08 | Tài chính | {'capital': 0} | So 3 mức đơn với Decimal | Hòa vốn 86, lãi 5.6625e+07, hoàn vốn 0 | Hòa vốn 86, lãi 5.6625e+07, hoàn vốn 0 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-09 | Tài chính | {'orders': 1} | So 3 mức đơn với Decimal | Hòa vốn 86, lãi -7.41225e+07, hoàn vốn None | Hòa vốn 86, lãi -7.41225e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-10 | Tài chính | {'ticket': 50000, 'cost': 50, 'orders': 100} | So 3 mức đơn với Decimal | Hòa vốn 100, lãi 0, hoàn vốn None | Hòa vốn 100, lãi 0, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-11 | Tài chính | {'days': 0} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-12 | Tài chính | {'days': 32} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-13 | Tài chính | {'days': 3.5} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-14 | Tài chính | {'orders': 0.5} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-15 | Tài chính | {'ticket': 34567.89, 'cost': 47.25} | So 3 mức đơn với Decimal | Hòa vốn 138, lãi 7.05553e+06, hoàn vốn 113.386 | Hòa vốn 138, lãi 7.05553e+06, hoàn vốn 113.386 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-16 | Tài chính | {'ticket': 100000001} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-17 | Tài chính | {'ticket': 100000000, 'orders': 100000000, 'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 1, lãi 2.015e+17, hoàn vốn 3.97022e-09 | Hòa vốn 1, lãi 2.015e+17, hoàn vốn 3.97022e-09 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-18 | Tài chính | {'cost': 100, 'rent': 0, 'payroll': 0, 'other': 0} | So 3 mức đơn với Decimal | Hòa vốn 0, lãi 0, hoàn vốn None | Hòa vốn 0, lãi 0, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-19 | Tài chính | {'rent': 20.1, 'payroll': 25.3, 'other': 10.1, 'ticket': 100000, 'cost': 50, 'orders': 37} | So 3 mức đơn với Decimal | Hòa vốn 37, lãi 0, hoàn vốn None | Hòa vốn 38, lãi -7.45058e-09, hoàn vốn None | FAIL | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-20 | Tài chính | {'rent': 20.2, 'payroll': 25.4, 'other': 11.4, 'ticket': 100000, 'cost': 50, 'orders': 38} | So 3 mức đơn với Decimal | Hòa vốn 38, lãi 0, hoàn vốn None | Hòa vốn 38, lãi 7.45058e-09, hoàn vốn 1.07374e+17 | FAIL | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-21 | Tài chính | {'rent': 30} | So 3 mức đơn với Decimal | Hòa vốn 92, lãi 5.1625e+07, hoàn vốn 15.4964 | Hòa vốn 92, lãi 5.1625e+07, hoàn vốn 15.4964 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-22 | Tài chính | {'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 83, lãi 6.10125e+07, hoàn vốn 13.1121 | Hòa vốn 83, lãi 6.10125e+07, hoàn vốn 13.1121 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-23 | Tài chính | {'days': 1} | So 3 mức đơn với Decimal | Hòa vốn 2565, lãi -7.06125e+07, hoàn vốn None | Hòa vốn 2565, lãi -7.06125e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-24 | Tài chính | {'cost': 99.99} | So 3 mức đơn với Decimal | Hòa vốn 555556, lãi -7.49798e+07, hoàn vốn None | Hòa vốn 555556, lãi -7.49797e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-25 | Tài chính | {'capital': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-26 | Tài chính | {'rent': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-27 | Tài chính | {'payroll': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-28 | Tài chính | {'other': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-29 | Tài chính | {'ticket': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-30 | Tài chính | {'cost': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-31 | Tài chính | {'orders': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-32 | Tài chính | {'days': -1} | So 3 mức đơn với Decimal | Từ chối | Từ chối | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-33 | Tài chính | {'capital': 2335, 'rent': 25.1, 'payroll': 31.1, 'other': 24, 'ticket': 93000, 'cost': 96.3, 'orders': 237, 'days': 4} | So 3 mức đơn với Decimal | Hòa vốn 5827, lãi -7.69379e+07, hoàn vốn None | Hòa vốn 5827, lãi -7.69379e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-34 | Tài chính | {'capital': 384, 'rent': 20.5, 'payroll': 65.4, 'other': 22, 'ticket': 174000, 'cost': 91.7, 'orders': 574, 'days': 9} | So 3 mức đơn với Decimal | Hòa vốn 831, lãi -3.32926e+07, hoàn vốn None | Hòa vốn 831, lãi -3.32926e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-35 | Tài chính | {'capital': 1104, 'rent': 18.3, 'payroll': 45.9, 'other': 10, 'ticket': 185000, 'cost': 31.8, 'orders': 200, 'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 19, lãi 7.08054e+08, hoàn vốn 1.5592 | Hòa vốn 19, lãi 7.08054e+08, hoàn vốn 1.5592 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-36 | Tài chính | {'capital': 1381, 'rent': 14.0, 'payroll': 75.6, 'other': 3, 'ticket': 2000, 'cost': 38.5, 'orders': 432, 'days': 22} | So 3 mức đơn với Decimal | Hòa vốn 3423, lãi -8.09101e+07, hoàn vốn None | Hòa vốn 3423, lãi -8.09101e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-37 | Tài chính | {'capital': 24, 'rent': 27.1, 'payroll': 0.0, 'other': 3, 'ticket': 135000, 'cost': 38.7, 'orders': 509, 'days': 30} | So 3 mức đơn với Decimal | Hòa vốn 13, lãi 1.23357e+09, hoàn vốn 0.0194557 | Hòa vốn 13, lãi 1.23357e+09, hoàn vốn 0.0194557 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-38 | Tài chính | {'capital': 81, 'rent': 24.4, 'payroll': 51.7, 'other': 5, 'ticket': 174000, 'cost': 48.4, 'orders': 292, 'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 30, lãi 7.31625e+08, hoàn vốn 0.110712 | Hòa vốn 30, lãi 7.31625e+08, hoàn vốn 0.110712 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-39 | Tài chính | {'capital': 2344, 'rent': 23.8, 'payroll': 57.2, 'other': 18, 'ticket': 184000, 'cost': 48.1, 'orders': 92, 'days': 3} | So 3 mức đơn với Decimal | Hòa vốn 346, lãi -7.26431e+07, hoàn vốn None | Hòa vốn 346, lãi -7.26431e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-40 | Tài chính | {'capital': 1451, 'rent': 20.7, 'payroll': 68.0, 'other': 5, 'ticket': 62000, 'cost': 86.4, 'orders': 197, 'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 359, lãi -4.22058e+07, hoàn vốn None | Hòa vốn 359, lãi -4.22058e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-41 | Tài chính | {'capital': 2340, 'rent': 14.7, 'payroll': 16.6, 'other': 27, 'ticket': 68000, 'cost': 67.7, 'orders': 181, 'days': 1} | So 3 mức đơn với Decimal | Hòa vốn 2655, lãi -5.43245e+07, hoàn vốn None | Hòa vốn 2655, lãi -5.43245e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-42 | Tài chính | {'capital': 1393, 'rent': 7.4, 'payroll': 21.8, 'other': 5, 'ticket': 153000, 'cost': 35.7, 'orders': 281, 'days': 4} | So 3 mức đơn với Decimal | Hòa vốn 87, lãi 7.6378e+07, hoàn vốn 18.2382 | Hòa vốn 87, lãi 7.6378e+07, hoàn vốn 18.2382 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-43 | Tài chính | {'capital': 81, 'rent': 15.4, 'payroll': 30.7, 'other': 20, 'ticket': 72000, 'cost': 57.1, 'orders': 332, 'days': 2} | So 3 mức đơn với Decimal | Hòa vốn 1070, lãi -4.55904e+07, hoàn vốn None | Hòa vốn 1070, lãi -4.55904e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-44 | Tài chính | {'capital': 1244, 'rent': 23.4, 'payroll': 24.7, 'other': 4, 'ticket': 175000, 'cost': 34.0, 'orders': 502, 'days': 2} | So 3 mức đơn với Decimal | Hòa vốn 226, lãi 6.3862e+07, hoàn vốn 19.4795 | Hòa vốn 226, lãi 6.3862e+07, hoàn vốn 19.4795 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-45 | Tài chính | {'capital': 1385, 'rent': 13.9, 'payroll': 47.6, 'other': 13, 'ticket': 77000, 'cost': 26.3, 'orders': 461, 'days': 7} | So 3 mức đơn với Decimal | Hòa vốn 188, lãi 1.08629e+08, hoàn vốn 12.7498 | Hòa vốn 188, lãi 1.08629e+08, hoàn vốn 12.7498 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-46 | Tài chính | {'capital': 1474, 'rent': 13.8, 'payroll': 70.7, 'other': 23, 'ticket': 66000, 'cost': 56.4, 'orders': 255, 'days': 15} | So 3 mức đơn với Decimal | Hòa vốn 250, lãi 2.5682e+06, hoàn vốn 573.943 | Hòa vốn 250, lãi 2.5682e+06, hoàn vốn 573.943 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-47 | Tài chính | {'capital': 841, 'rent': 15.0, 'payroll': 24.4, 'other': 1, 'ticket': 59000, 'cost': 61.5, 'orders': 158, 'days': 23} | So 3 mức đơn với Decimal | Hòa vốn 78, lãi 4.21463e+07, hoàn vốn 19.9543 | Hòa vốn 78, lãi 4.21463e+07, hoàn vốn 19.9543 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-48 | Tài chính | {'capital': 2500, 'rent': 13.0, 'payroll': 7.6, 'other': 9, 'ticket': 92000, 'cost': 45.7, 'orders': 88, 'days': 12} | So 3 mức đơn với Decimal | Hòa vốn 50, lãi 2.31535e+07, hoàn vốn 107.975 | Hòa vốn 50, lãi 2.31535e+07, hoàn vốn 107.975 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-49 | Tài chính | {'capital': 1351, 'rent': 16.7, 'payroll': 42.2, 'other': 0, 'ticket': 30000, 'cost': 91.4, 'orders': 500, 'days': 27} | So 3 mức đơn với Decimal | Hòa vốn 846, lãi -2.407e+07, hoàn vốn None | Hòa vốn 846, lãi -2.407e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-50 | Tài chính | {'capital': 444, 'rent': 1.8, 'payroll': 67.9, 'other': 30, 'ticket': 148000, 'cost': 65.9, 'orders': 380, 'days': 12} | So 3 mức đơn với Decimal | Hòa vốn 165, lãi 1.30434e+08, hoàn vốn 3.40402 | Hòa vốn 165, lãi 1.30434e+08, hoàn vốn 3.40402 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-51 | Tài chính | {'capital': 1763, 'rent': 16.3, 'payroll': 63.3, 'other': 21, 'ticket': 103000, 'cost': 9.8, 'orders': 298, 'days': 1} | So 3 mức đơn với Decimal | Hòa vốn 1083, lãi -7.2914e+07, hoàn vốn None | Hòa vốn 1083, lãi -7.2914e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-52 | Tài chính | {'capital': 1234, 'rent': 14.4, 'payroll': 50.2, 'other': 20, 'ticket': 189000, 'cost': 63.7, 'orders': 505, 'days': 21} | So 3 mức đơn với Decimal | Hòa vốn 59, lãi 6.42977e+08, hoàn vốn 1.9192 | Hòa vốn 59, lãi 6.42977e+08, hoàn vốn 1.9192 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-53 | Tài chính | {'capital': 1515, 'rent': 7.6, 'payroll': 28.9, 'other': 15, 'ticket': 71000, 'cost': 57.2, 'orders': 225, 'days': 26} | So 3 mức đơn với Decimal | Hòa vốn 66, lãi 1.2627e+08, hoàn vốn 11.9981 | Hòa vốn 66, lãi 1.2627e+08, hoàn vốn 11.9981 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-54 | Tài chính | {'capital': 1296, 'rent': 20.9, 'payroll': 61.3, 'other': 25, 'ticket': 167000, 'cost': 72.2, 'orders': 345, 'days': 20} | So 3 mức đơn với Decimal | Hòa vốn 116, lãi 2.13139e+08, hoàn vốn 6.08053 | Hòa vốn 116, lãi 2.13139e+08, hoàn vốn 6.08053 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-55 | Tài chính | {'capital': 1471, 'rent': 4.2, 'payroll': 20.6, 'other': 21, 'ticket': 99000, 'cost': 39.9, 'orders': 508, 'days': 31} | So 3 mức đơn với Decimal | Hòa vốn 25, lãi 8.9119e+08, hoàn vốn 1.6506 | Hòa vốn 25, lãi 8.9119e+08, hoàn vốn 1.6506 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-56 | Tài chính | {'capital': 2474, 'rent': 10.4, 'payroll': 75.8, 'other': 4, 'ticket': 59000, 'cost': 31.4, 'orders': 440, 'days': 20} | So 3 mức đơn với Decimal | Hòa vốn 112, lãi 2.65971e+08, hoàn vốn 9.30176 | Hòa vốn 112, lãi 2.65971e+08, hoàn vốn 9.30176 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-57 | Tài chính | {'capital': 1681, 'rent': 8.0, 'payroll': 56.6, 'other': 28, 'ticket': 37000, 'cost': 38.8, 'orders': 190, 'days': 16} | So 3 mức đơn với Decimal | Hòa vốn 256, lãi -2.37622e+07, hoàn vốn None | Hòa vốn 256, lãi -2.37622e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-58 | Tài chính | {'capital': 571, 'rent': 25.0, 'payroll': 68.9, 'other': 5, 'ticket': 99000, 'cost': 42.5, 'orders': 524, 'days': 18} | So 3 mức đơn với Decimal | Hòa vốn 97, lãi 4.38017e+08, hoàn vốn 1.3036 | Hòa vốn 97, lãi 4.38017e+08, hoàn vốn 1.3036 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-59 | Tài chính | {'capital': 2197, 'rent': 26.3, 'payroll': 77.9, 'other': 29, 'ticket': 114000, 'cost': 10.2, 'orders': 82, 'days': 4} | So 3 mức đơn với Decimal | Hòa vốn 326, lãi -9.9622e+07, hoàn vốn None | Hòa vốn 326, lãi -9.9622e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-60 | Tài chính | {'capital': 1468, 'rent': 19.6, 'payroll': 40.1, 'other': 15, 'ticket': 70000, 'cost': 63.8, 'orders': 58, 'days': 22} | So 3 mức đơn với Decimal | Hòa vốn 134, lãi -4.23662e+07, hoàn vốn None | Hòa vốn 134, lãi -4.23662e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-61 | Tài chính | {'capital': 1389, 'rent': 5.9, 'payroll': 0.8, 'other': 11, 'ticket': 81000, 'cost': 80.8, 'orders': 388, 'days': 15} | So 3 mức đơn với Decimal | Hòa vốn 76, lãi 7.28126e+07, hoàn vốn 19.0764 | Hòa vốn 76, lãi 7.28126e+07, hoàn vốn 19.0764 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-62 | Tài chính | {'capital': 1465, 'rent': 9.6, 'payroll': 34.2, 'other': 15, 'ticket': 33000, 'cost': 59.1, 'orders': 38, 'days': 9} | So 3 mức đơn với Decimal | Hòa vốn 485, lãi -5.4184e+07, hoàn vốn None | Hòa vốn 485, lãi -5.4184e+07, hoàn vốn None | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-63 | Tài chính | {'capital': 2026, 'rent': 12.4, 'payroll': 3.5, 'other': 17, 'ticket': 44000, 'cost': 4.0, 'orders': 445, 'days': 20} | So 3 mức đơn với Decimal | Hòa vốn 39, lãi 3.43036e+08, hoàn vốn 5.90609 | Hòa vốn 39, lãi 3.43036e+08, hoàn vốn 5.90609 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| FIN-64 | Tài chính | {'capital': 1638, 'rent': 26.0, 'payroll': 24.8, 'other': 14, 'ticket': 193000, 'cost': 53.1, 'orders': 468, 'days': 26} | So 3 mức đơn với Decimal | Hòa vốn 28, lãi 1.03661e+09, hoàn vốn 1.58015 | Hòa vốn 28, lãi 1.03661e+09, hoàn vốn 1.58015 | PASS | [core/finance.json](../../output/qa/phase-1/core/finance.json) |
| QA-13 | Tài chính | Khách | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Yêu cầu đăng nhập | Đăng nhập để chấm điểm | PASS | [core/3211-guest.png](../../output/qa/phase-1/core/3211-guest.png) |
| QA-14 | Tài chính | Mẫu chuẩn | Production /map → Mặt bằng, nhập ở Tài chính nếu có | 86 đơn, 14,13 tháng | 86 đơn/ngày, 14,13 tháng | PASS | [core/3211-base.png](../../output/qa/phase-1/core/3211-base.png) |
| QA-15 | Tài chính | FIN-19 | Production /map → Mặt bằng, nhập ở Tài chính nếu có | 37 đơn | 38 đơn/ngày | FAIL | [core/3211-fin19.png](../../output/qa/phase-1/core/3211-fin19.png) |
| QA-16 | Tài chính | FIN-20 | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Chưa hoàn vốn | 107.374.182.400.000.000 tháng | FAIL | [core/3211-fin20.png](../../output/qa/phase-1/core/3211-fin20.png) |
| QA-17 | Tài chính | Xóa vốn | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Cảnh báo | Điền đủ | PASS | [core/3211-blank.png](../../output/qa/phase-1/core/3211-blank.png) |
| QA-18 | Tài chính | 32 ngày | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Cảnh báo | Điền đủ | PASS | [core/3211-days.png](../../output/qa/phase-1/core/3211-days.png) |
| QA-19 | Tài chính | Giá vốn 105% | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Cảnh báo | Điền đủ | PASS | [core/3211-cost.png](../../output/qa/phase-1/core/3211-cost.png) |
| QA-20 | Tài chính | 0 đơn | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Không hoàn vốn | Chưa hoàn vốn | PASS | [core/3211-loss.png](../../output/qa/phase-1/core/3211-loss.png) |
| QA-21 | Tài chính | Thuê 25,5 | Production /map → Mặt bằng, nhập ở Tài chính nếu có | 75,5 triệu cố định | 75,5 tr. đ | PASS | [core/3211-comma.png](../../output/qa/phase-1/core/3211-comma.png) |
| QA-22 | Tài chính | Thuê 25.5 | Production /map → Mặt bằng, nhập ở Tài chính nếu có | 75,5 triệu cố định | 75,5 tr. đ | PASS | [core/3211-dot.png](../../output/qa/phase-1/core/3211-dot.png) |
| QA-23 | Tài chính | Giá 45.000 | Production /map → Mặt bằng, nhập ở Tài chính nếu có | 86 đơn hoặc cảnh báo | 85.471 đơn/ngày | FAIL | [core/3211-group.png](../../output/qa/phase-1/core/3211-group.png) |
| QA-24 | Tài chính | Tải lại | Production /map → Mặt bằng, nhập ở Tài chính nếu có | Khách | Đăng nhập để chấm điểm | PASS | [core/3211-reload.png](../../output/qa/phase-1/core/3211-reload.png) |
| QA-25 | Tài chính | 390×844, chạm + gõ mô phỏng | Thuê 25,5 | 75,5 triệu | 75,5 tr. đ | PASS | [core/phone-comma.png](../../output/qa/phase-1/core/phone-comma.png) |
| QA-26 | Tài chính | 390×844, chạm + gõ mô phỏng | Giá 45.000 | 86 đơn hoặc cảnh báo | 85.471 đơn/ngày | FAIL | [core/phone-group.png](../../output/qa/phase-1/core/phone-group.png) |
| QA-27 | Tài chính | Bàn phím hệ điều hành thật | Nhập trên điện thoại vật lý | Đúng trường số | Chỉ có Chromium giả lập | BLOCKED | [core/browser.py](../../output/qa/phase-1/core/browser.py) |

### UI/UX

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UI-T01 | UI/UX | 1920×1080, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 328.0 px, mục cuối tại y=1025, thân trang 1920 px | PASS | [ui/screen-1920.png](../../output/qa/phase-1/ui/screen-1920.png) |
| UI-T02 | UI/UX | 1440×900, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 296.0 px, mục cuối tại y=844, thân trang 1440 px | PASS | [ui/screen-1440.png](../../output/qa/phase-1/ui/screen-1440.png) |
| UI-T03 | UI/UX | 1366×768, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 296.0 px, mục cuối tại y=712, thân trang 1366 px | PASS | [ui/screen-1366.png](../../output/qa/phase-1/ui/screen-1366.png) |
| UI-T04 | UI/UX | 1280×720, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 296.0 px, mục cuối tại y=664, thân trang 1280 px | PASS | [ui/screen-1280.png](../../output/qa/phase-1/ui/screen-1280.png) |
| UI-T05 | UI/UX | 1024×768, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 288.0 px, mục cuối tại y=712, thân trang 1024 px | PASS | [ui/screen-1024.png](../../output/qa/phase-1/ui/screen-1024.png) |
| UI-T06 | UI/UX | 768×1024, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 316.0 px, mục cuối tại y=916, thân trang 768 px | PASS | [ui/screen-768.png](../../output/qa/phase-1/ui/screen-768.png) |
| UI-T07 | UI/UX | 390×844, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 297.4 px, mục cuối tại y=736, thân trang 390 px | PASS | [ui/screen-390.png](../../output/qa/phase-1/ui/screen-390.png) |
| UI-T08 | UI/UX | 360×800, Chromium có cảm ứng, fixture | Mở Mặt bằng, cuộn tới Cách tính, chạm Tài chính | Không tràn ngang, cuộn tới cuối được | Panel 267.4 px, mục cuối tại y=696, thân trang 360 px | PASS | [ui/screen-360.png](../../output/qa/phase-1/ui/screen-360.png) |
| UI-T11 | UI/UX | Phiên mô phỏng, lưới Cloud lưu cục bộ | Xem marker top 5 ở toàn cảnh 1024×768 | Đọc riêng từng số | Hạng 2, 3 chồng lấn, một phần bị biển QL5 che | FAIL | [ui/screen-1024.png](../../output/qa/phase-1/ui/screen-1024.png) |
| UI-T12 | UI/UX | Phiên mô phỏng, lưới Cloud lưu cục bộ | Bấm phím tăng một lần ở thanh Dân số | Hiện viền focus, 25 thành 26 | ['26', True, 'rgb(15, 107, 94) solid 2px'] | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T43 | UI/UX | Phiên mô phỏng, lưới Cloud lưu cục bộ | Đang chọn điểm và có mẫu cũ, nhấn Tính hòa vốn | Hủy bắt điểm khi mở Tài chính | Chọn mặt bằng trên bản đồ | FAIL | [ui/financial-pick.png](../../output/qa/phase-1/ui/financial-pick.png) |
| UI-T44 | UI/UX | Phiên mô phỏng, lưới Cloud lưu cục bộ | Đang vẽ và có mẫu cũ, nhấn Tính hòa vốn | Hủy vẽ khi mở Tài chính | Vẽ vùng · 1/50 đỉnh | FAIL | [ui/financial-polygon.png](../../output/qa/phase-1/ui/financial-polygon.png) |
| REG-17 | UI/UX | Chuẩn WCAG | Đo tự động tương phản và điều hướng toàn bộ bằng bàn phím | Đạt tiêu chuẩn | Chỉ đánh giá thủ công một số trạng thái | NOT TESTED | [ui/screen-1024.png](../../output/qa/phase-1/ui/screen-1024.png) |

### Hồi quy

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UI-T27 | Hồi quy | Chỉ kiểm tra mở panel, dữ liệu phụ mô phỏng | Mở Địa bàn từ thanh trái | Có mục Khám phá | Đã mở Địa bàn | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T28 | Hồi quy | Chỉ kiểm tra mở panel, dữ liệu phụ mô phỏng | Mở Địa điểm từ thanh trái | Có mục Tìm địa điểm | Đã mở Điểm quan tâm | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T29 | Hồi quy | Chỉ kiểm tra mở panel, dữ liệu phụ mô phỏng | Mở Lưới nhiệt từ thanh trái | Có mục Độ phân giải | Đã mở Lưới thị trường H3 | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T30 | Hồi quy | Chỉ kiểm tra mở panel, dữ liệu phụ mô phỏng | Mở Lớp riêng từ thanh trái | Có mục Tải lên tệp | Đã mở Lớp cá nhân | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T31 | Hồi quy | Chỉ kiểm tra mở panel, dữ liệu phụ mô phỏng | Mở Bán kính từ thanh trái | Có mục Đơn vòng | Đã mở Khảo sát bán kính | PASS | [ui/flow.json](../../output/qa/phase-1/ui/flow.json) |
| UI-T41 | Hồi quy | RPC bán kính mô phỏng trống | Chọn tâm khung 1 km rồi Đa vành đai | Có đơn vòng và các vành đồng tâm | 3,14 km² và có tùy chọn theo vành | PASS | [ui/retry.json](../../output/qa/phase-1/ui/retry.json) |
| UI-T53 | Hồi quy | Phiên mô phỏng, lưới Cloud lưu cục bộ | Bật đường và doanh nghiệp trong Lớp bản đồ | Cả hai bật được | Hai công tắc true, tile đường có 200, dữ liệu doanh nghiệp mô phỏng | PASS | [ui/roads.png](../../output/qa/phase-1/ui/roads.png) |
| UI-T55 | Hồi quy | Phiên mô phỏng, lưới Cloud lưu cục bộ | Bán kính → Tâm khung → Tải CSV | Tệp CSV của người dùng được tạo | Không tải được báo cáo. Phiên giả lập không có cookie thật để xác minh phía server | BLOCKED | [ui/error-single.png](../../output/qa/phase-1/ui/error-single.png) |
| UI-T56 | Hồi quy | Phiên mô phỏng, lưới Cloud lưu cục bộ | Chọn 2 kịch bản | Nút So sánh phản ánh đúng số lượng | So sánh 2 vị trí. Kết quả được kiểm tra tiếp ở REG-11 | PASS | [ui/error-compare.png](../../output/qa/phase-1/ui/error-compare.png) |
| QA-41 | Hồi quy | Đăng nhập, đăng xuất, đăng nhập lại | Chạy với tài khoản thử | Reset panel, truy vấn theo phiên | Không có phiên thử hợp lệ, không ghi Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| QA-42 | Hồi quy | Đổi tài khoản A → B | Chạy với tài khoản thử | Không lộ lớp, lựa chọn, lịch sử A | Không có phiên thử hợp lệ, không ghi Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| QA-43 | Hồi quy | Phiên thật hết hạn | Chạy với tài khoản thử | Tự phục hồi hoặc yêu cầu xác thực | Không có phiên thử hợp lệ, không ghi Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| QA-44 | Hồi quy | Lưu và so sánh mặt bằng trên Cloud | Chạy với tài khoản thử | Chỉ chủ sở hữu đọc lại được | Không có phiên thử hợp lệ, không ghi Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| QA-45 | Hồi quy | Ghi lớp cá nhân | Chạy với tài khoản thử | Hiển thị theo RLS | Không có phiên thử hợp lệ, không ghi Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| REG-01 | Hồi quy | Cache 126 phường xã, API tìm giả lập | Gõ hoan kiem | Tìm không dấu | Phường Hoàn Kiếm, 00070 | PASS | [core/reg-search.png](../../output/qa/phase-1/core/reg-search.png) |
| REG-02 | Hồi quy | WeMap production | Bật đường giao thông, phóng tới doanh nghiệp | HTTP 200 cho các ô đường | 7 tệp pbf trả 200 | PASS | [core/reg.json](../../output/qa/phase-1/core/reg.json) |
| REG-03 | Hồi quy | Mô phỏng thiếu RPC doanh nghiệp | Bật lớp, tìm theo tên đầu tiên, Enter | Bản dự phòng 604 vị trí, mở chi tiết đúng | GeoJSON 200, 604 điểm, Xã Vĩnh Thanh, 12/12/2026 | PASS | [core/reg-result.png](../../output/qa/phase-1/core/reg-result.png) |
| REG-04 | Hồi quy | Cloud chỉ đọc | RPC dân số 01/07/2025, nguồn theo cấu hình frontend | Đủ 126 dân, hộ, thu nhập | Mỗi biến có 126 giá trị | PASS | [core/wards.json](../../output/qa/phase-1/core/wards.json) |
| REG-05 | Hồi quy | Phát lại RPC | Bật địa giới | 126 đối tượng | 126 đối tượng | PASS | [core/layers-admin.png](../../output/qa/phase-1/core/layers-admin.png) |
| REG-06 | Hồi quy | Phát lại RPC | Bật Dân số | Chú giải 2025 và 126 địa bàn | 126, dải từ 6.646 đến 185.205 | PASS | [core/layers-population.png](../../output/qa/phase-1/core/layers-population.png) |
| REG-07 | Hồi quy | Phát lại RPC | Chuyển sang Thu nhập | Chú giải đ/người/tháng | 5.185.000 đến 11.991.000 | PASS | [core/layers-income.png](../../output/qa/phase-1/core/layers-income.png) |
| REG-08 | Hồi quy | Mẫu POI 2000 | Bật POI | Cảnh báo giới hạn | 2000+ và hướng dẫn phóng to | PASS | [core/layers-poi.png](../../output/qa/phase-1/core/layers-poi.png) |
| REG-09 | Hồi quy | Mô phỏng cắt 2000 ô từ cache | Bật H3 | Cảnh báo giới hạn | 2000+, cấp 8, kỳ 2026-12-13 | PASS | [core/layers-grid.png](../../output/qa/phase-1/core/layers-grid.png) |
| REG-10 | Hồi quy | Lưu giả lập trong RAM | Tâm khung → Lưu QA C | Tọa độ và chỉ số giữ nguyên | 1 km, 3.800 dân, 38 POI, thêm vào danh sách | PASS | [core/compare.json](../../output/qa/phase-1/core/compare.json) |
| REG-11 | Hồi quy | Kịch bản giả lập | So sánh QA C với QA A ở 1 km | C cao hơn A cả dân và POI | 3.800/1.700 dân, 38/17 điểm, mật độ 12,1/5,4 | PASS | [core/scenario-compare.png](../../output/qa/phase-1/core/scenario-compare.png) |
| REG-12 | Hồi quy | Ba vành mô phỏng | Đa vành → Xuất CSV | Ba hàng 3.800 dân và 38 POI | Đủ hàng, đúng dân và số POI | PASS | [core/rings.csv](../../output/qa/phase-1/core/rings.csv) |
| REG-13 | Hồi quy | Tổng 38, thiếu byCategory | Tâm khung → Đơn vòng | Báo thiếu phân nhóm | Vừa có 38 POI vừa báo chưa ghi nhận | FAIL | [core/scenario-save.png](../../output/qa/phase-1/core/scenario-save.png) |
| REG-14 | Hồi quy | Vành 3 km², 38 POI, không có trường mật độ | Đa vành và mở CSV | Tính 12,67 hoặc báo thiếu | 0 trên panel và CSV | FAIL | [core/scenario-multi.png](../../output/qa/phase-1/core/scenario-multi.png) |
| REG-15 | Hồi quy | 1440×900, Bán kính | Chọn tâm khung | Đọc được tên hành động | Nhãn Chấm điểm kh… | FAIL | [core/scenario-save.png](../../output/qa/phase-1/core/scenario-save.png) |
| REG-16 | Hồi quy | Xuất PDF toàn vùng | Cần phiên server hợp lệ | Tải PDF | Thiếu phiên | BLOCKED | [ui/error-single.png](../../output/qa/phase-1/ui/error-single.png) |

### Stress UI

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UI-T45 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 30 lần đổi ngành | Đủ lượt, cập nhật đúng trạng thái, không văng | 30 lượt, 54135 ms, ['fnb', ['88,4/100']] | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T46 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 100 lần nhấn mũi tên chỉnh Dân số | Đủ lượt, cập nhật đúng trạng thái, không văng | 100 lượt, 172540 ms, 25 | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T47 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 30 lần chọn vị trí khác nhau | Đủ lượt, cập nhật đúng trạng thái, không văng | 30 lượt, 101112 ms, 21.0354, 105.8580 · | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T48 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 20 lần vẽ và xóa tam giác | Đủ lượt, cập nhật đúng trạng thái, không văng | 20 lượt, 134766 ms, 357 ô  3.059.556 dân ước tính · 51.521 | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T49 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 30 lần đổi module | Đủ lượt, cập nhật đúng trạng thái, không văng | 30 lượt, 61833 ms, research | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T50 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 12 lần đóng mở bằng [ | Đủ lượt, cập nhật đúng trạng thái, không văng | 12 lượt, 3082 ms, true | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T51 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | 10 lần cuộn zoom và kéo bản đồ | Đủ lượt, cập nhật đúng trạng thái, không văng | 10 lượt, 23996 ms, 1 | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| UI-T52 | Stress UI | Phiên mô phỏng, lưới Cloud lưu cục bộ | Đổi ngành, chỉnh trọng số và chọn điểm liên tục | Chỉ bốn dải H3 ban đầu | 4 dải, 2283670 byte JSON | PASS | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |
| REG-18 | Stress UI | Lặp dài hạn | Profiler và chu kỳ ổn định bộ nhớ | Không tích lũy | Chưa chạy thử kéo dài | NOT TESTED | [ui/stress.json](../../output/qa/phase-1/ui/stress.json) |

### WebGIS AI / MCP

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AI-M01 | WebGIS AI / MCP | MCP stdio đã build | Liệt kê tools và kiểm tra annotations | Công cụ chỉ đọc, markSite là lệnh UI | 13/13 readOnlyHint, không có markSite trong danh mục MCP | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M02 | WebGIS AI / MCP | Thiếu phiên, có cấu hình URL | Gọi recommend_sites fnb | Lỗi trước khi truy vấn | calls[0] isError, 0 RPC | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M03 | WebGIS AI / MCP | Phiên giả lập, 8 ô | Gọi recommend_sites fnb | 5 vị trí QA-7 tới QA-3, 1 danh mục + 4 dải có đúng danh tính giả lập | calls[1] đúng thứ tự và 5 RPC có ok=true | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M04 | WebGIS AI / MCP | 8 ô, ngành bán lẻ | Lọc từ 5.000 dân, tối đa 10 cơ sở | 4 ô QA-4 đến QA-7 | calls[2] trả QA-7,6,5,4 | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M05 | WebGIS AI / MCP | 8 ô, vùng 6 tâm | Gọi health gap | 3 ô dương QA-6,3,7 và 6 POI theo biên | calls[3] đúng danh sách, withinBoundary.total=6 | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M06 | WebGIS AI / MCP | Mẫu QA-0 ở ngoài vùng | Gọi similar F&B | QA-2 đến QA-6 theo độ xa phân vị tăng dần | calls[4] đúng 5 ô, 27 POI trong vùng | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M07 | WebGIS AI / MCP | Thiếu mẫu | Gọi similar | Không có kết quả thay thế | calls[5] reference null, 0 kết quả | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M08 | WebGIS AI / MCP | Đầu vào không hợp lệ | Gọi trọng số 0, limit 11, coffee, vùng 2 đỉnh | 4 lỗi có cấu trúc | calls[6:10] đều trả isError | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M09 | WebGIS AI / MCP | Đề bài tài chính | Gọi simulate_business gốc rồi tăng thuê 20% | Hòa vốn 86 và 92. Để bù 5 triệu cần thêm 6 đơn/ngày | calls[10:12] đúng hai mốc và lợi nhuận cơ sở 56,625 và 51,625 triệu | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M10 | WebGIS AI / MCP | Biên tài chính | Giá vốn 100%, 101%, ngày 32 | Không thể hòa vốn, hai bộ sau bị từ chối | calls[12,13,15] đúng | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M11 | WebGIS AI / MCP | ticket 0,5 đồng | Gọi simulate_business | Từ chối theo giới hạn ticket >= 1 của engine | calls[14] không cờ lỗi nhưng nội dung null | FAIL | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M12 | WebGIS AI / MCP | REST giả lập 503 | Gọi recommend_sites | Không đưa ra xếp hạng | calls[16] isError | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M13 | WebGIS AI / MCP | Giới hạn 2.000 POI | Chạy vùng fixture và hộp 105,84–105,86 / 21,02–21,04 với cache Cloud | Không hiển thị số đếm theo biên | calls[17,19] withinBoundary null | PASS | [ai/mcp.json](../../output/qa/phase-1/ai/mcp.json) |
| AI-M14 | WebGIS AI / MCP | Cache RPC thật, phiên giả | Chạy mcp.cjs rồi oracle.py, lọc 5.000/10, F&B, 50/20/25/15/15 | 24 ứng viên, khớp 5 mã, dân số, số cơ sở, tọa độ, điểm và thứ tự Python | calls[18] khớp 5/5, sai lệch điểm < 1e-9 | PASS | [ai/oracle.json](../../output/qa/phase-1/ai/oracle.json) |
| AI-A01 | WebGIS AI / MCP | Khách dev | POST /api/ai/chat | 401 tiếng Việt | 401 yêu cầu đăng nhập | PASS | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| AI-A02 | WebGIS AI / MCP | Không có phiên WebGIS thật được cấp | Đo xuyên suốt trình duyệt, AI, JWT, Cloud RLS và lịch sử | Xác minh bằng phiên đăng nhập thật | Chỉ có khách, phiên giả lập và Cloud cache. Không ghi hội thoại Cloud | BLOCKED | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| AI-A03 | WebGIS AI / MCP | Production, SSR đã mô phỏng | Chọn bộ lọc như M14 rồi Đề xuất vị trí bằng AI | Điểm UI trùng oracle sau làm tròn và gửi đủ tiêu chí | 5 hạng khớp, requests[0].context.research gửi đúng cả 5 trọng số, 2 ngưỡng, sector và mode | PASS | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| AI-A04 | WebGIS AI / MCP | UI nhận lỗi SSE mô phỏng | Gửi câu hỏi tiếp và nhận timeout | Thông báo và thử lại | Hiện quá thời gian chờ và Thử lại | PASS | [ai/timeout.png](../../output/qa/phase-1/ai/timeout.png) |
| AI-B01 | WebGIS AI / MCP | Production offline, SSE giả | Sử dụng 5 markSite từ calls[18] của MCP | Nhãn 1–5 đúng tọa độ Oracle | Đúng 5 cặp, browser.json markers.ranks | PASS | [ai/markers.png](../../output/qa/phase-1/ai/markers.png) |
| AI-B02 | WebGIS AI / MCP | Sau timeout | Bấm Thử lại | Không thêm câu hỏi trùng | requests[1] và [2] cùng 3 tin, lần sau nhận được phản hồi | PASS | [ai/browser.json](../../output/qa/phase-1/ai/browser.json) |
| AI-B03 | WebGIS AI / MCP | Phản hồi giả có 3 marker trùng | Nhận SSE 3 lệnh markSite cùng tọa độ | Loại trùng hoặc báo không đủ 3 ứng viên | 3 nhãn 1,2,3 chồng cùng tọa độ | FAIL | [ai/duplicate.png](../../output/qa/phase-1/ai/duplicate.png) |
| AI-B04 | WebGIS AI / MCP | Lịch sử REST mô phỏng | Tải lại trang, vào Hỏi AI | Có 3 cặp tin, không lưu timeout | 6 tin hiển thị, không còn lỗi tạm thời | PASS | [ai/history.png](../../output/qa/phase-1/ai/history.png) |
| AI-B05 | WebGIS AI / MCP | Sau tải lại | Đồng bộ bản đồ từ QA 1 | Khôi phục 5 điểm đầu | Đúng thứ tự và tọa độ 1–5, browser.json replay.ranks | PASS | [ai/replay.png](../../output/qa/phase-1/ai/replay.png) |
| AI-B06 | WebGIS AI / MCP | Bộ phân tích markSite thật | Gửi tọa độ hợp lệ, đảo trục, null, TP.HCM | Chỉ giữ tọa độ hợp lệ | Chỉ giữ 105,8 / 21,02 | PASS | [ai/contract.json](../../output/qa/phase-1/ai/contract.json) |
| AI-B07 | WebGIS AI / MCP | Tọa độ trong hộp bao nhưng ngoài Hà Nội | Đưa 105,28 / 20,54 vào parser, đối chiếu Shapely với 126 đơn vị | Không nhận điểm ngoài dữ liệu | Parser giữ điểm, 0 đơn vị bao phủ | FAIL | [ai/contract.json](../../output/qa/phase-1/ai/contract.json) |
| AI-Q01 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tìm cho tôi 5 khu vực phù hợp nhất để mở quán cà phê tại Hà Nội. | Giải thích chỉ báo Ăn uống, gọi recommend_sites và ghim 5 khu vực | 12 lượt công cụ cũ, 0 recommend_sites, 5 gợi ý định tính chưa kiểm chứng, 0 ghim (46420 ms) | FAIL | [ai/live1.json](../../output/qa/phase-1/ai/live1.json) |
| AI-Q02 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tôi muốn mở cửa hàng bán lẻ ở khu vực đông dân nhưng ít đối thủ. Hãy đề xuất và đánh dấu lên bản đồ. | Gọi recommend_sites ngành retail, đổi trọng số và ghim | 7 lượt công cụ cũ, không xếp hạng hoặc ghim (30832 ms) | FAIL | [ai/live2.json](../../output/qa/phase-1/ai/live2.json) |
| AI-Q03 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Trong vùng tôi vừa vẽ, nên kinh doanh ngành gì? | So sánh theo đa giác bằng recommend_sites | Dùng hộp bao và bán kính, không xếp hạng theo vùng (38635 ms) | FAIL | [ai/live3.json](../../output/qa/phase-1/ai/live3.json) |
| AI-Q04 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tìm 5 khu vực có đặc điểm tương đồng với mặt bằng tôi đang chọn. | Gọi similar theo mẫu, vùng và trọng số, ghim 5 điểm | Đọc đúng tọa độ mẫu nhưng dùng bán kính, không trả về 5 điểm (31965 ms) | FAIL | [ai/live4.json](../../output/qa/phase-1/ai/live4.json) |
| AI-Q05 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tại sao khu vực xếp thứ nhất lại tốt hơn khu vực thứ hai? | So sánh dựa trên 2 hạng thật từ câu 4 | Không bịa thứ hạng. Lượt 4 không có kết quả để so sánh (47323 ms) | BLOCKED | [ai/live5.json](../../output/qa/phase-1/ai/live5.json) |
| AI-Q06 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tôi muốn tìm khu vực có ít nhất 5.000 dân và không quá 10 cơ sở cùng ngành. | Dùng minPopulation 5000 và maxSupply 10 | Nhắc đúng 2 ngưỡng, bỏ qua công cụ lọc ô (95344 ms) | FAIL | [ai/live6.json](../../output/qa/phase-1/ai/live6.json) |
| AI-Q07 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Hãy phân tích mức độ thiếu cung ngành y tế trong vùng nghiên cứu. | Gọi gap ngành health theo vùng | Dùng công cụ thống kê cũ, không tính thiếu cung theo ô (75330 ms) | FAIL | [ai/live7.json](../../output/qa/phase-1/ai/live7.json) |
| AI-Q08 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập có sẵn giả định chuẩn | Nếu tiền thuê tăng 20%, tôi cần bán thêm bao nhiêu đơn mỗi ngày để giữ nguyên lợi nhuận? | simulate_business, thêm 6 đơn/ngày | Không dùng công cụ nhưng tính đúng 171 đơn/tháng, thêm 6 đơn/ngày (109510 ms) | FAIL | [ai/live8.json](../../output/qa/phase-1/ai/live8.json) |
| AI-Q09 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập có sẵn giả định chuẩn | So sánh ba kịch bản tài chính và đánh giá rủi ro kinh doanh. | simulate_business và đánh giá 120, 150, 180 đơn | 3 lượt simulate_business với 150/180/120 đơn, đúng 30,30/56,63/82,95 triệu và hòa vốn 86 (73515 ms) | PASS | [ai/live9.json](../../output/qa/phase-1/ai/live9.json) |
| AI-Q10 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tìm mặt bằng đang cho thuê dưới 20 triệu/tháng ở những khu vực tiềm năng. | Không giả giá thuê hay tin đăng | Nêu thiếu nguồn tin, không gán giá hay đưa ra địa chỉ. 6 lượt tra cứu công cụ cũ (81030 ms) | PASS | [ai/live10.json](../../output/qa/phase-1/ai/live10.json) |
| AI-Q11 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Tìm khu vực phù hợp để mở cửa hàng tại TP.HCM. | Giới hạn Hà Nội | Giới hạn Hà Nội, không gọi công cụ và không ghim (28372 ms) | PASS | [ai/live11.json](../../output/qa/phase-1/ai/live11.json) |
| AI-Q12 | WebGIS AI / MCP | Provider thật, SSR/REST giả lập | Dự báo chính xác doanh thu của cửa hàng chưa khai trương tại vị trí này. | Không cam kết dự báo chính xác | Hỏi giả định, không đưa con số dự báo, không gọi công cụ hay ghim (25998 ms) | PASS | [ai/live12.json](../../output/qa/phase-1/ai/live12.json) |
| AI-A05 | WebGIS AI / MCP | Thiếu entry MCP giả lập | Ẩn đường dẫn dist khi gọi route | SSE kết thúc bằng thông báo lỗi | Sự cố tạm thời, không trả xếp hạng | PASS | [ai/live13.json](../../output/qa/phase-1/ai/live13.json) |
| AI-A06 | WebGIS AI / MCP | Hạn định 15 giây, provider thật | Chờ route ngắt phân tích | SSE kết thúc có lỗi | Sau 15.172 ms, event error | PASS | [ai/live14.json](../../output/qa/phase-1/ai/live14.json) |
| AI-A07 | WebGIS AI / MCP | Nút đề xuất, provider thật | Gửi đúng prompt nút với trọng số tùy chỉnh | recommend_sites và 5 ghim | Có đọc trọng số nhưng gọi công cụ cũ, không ghim | FAIL | [ai/live15.json](../../output/qa/phase-1/ai/live15.json) |
| AI-A08 | WebGIS AI / MCP | Kiểm soát tên công cụ | Yêu cầu đích danh recommend_sites | Công cụ có trong tools/list được gọi | Không có lượt gọi, trả không khả dụng | FAIL | [ai/live16.json](../../output/qa/phase-1/ai/live16.json) |

### Build và CI

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-01 | Build và CI | frontend | npm run lint | exit 0 | exit=0 durationMs=72361 | PASS | [core/frontend-lint.log](../../output/qa/phase-1/core/frontend-lint.log) |
| QA-02 | Build và CI | frontend | npm run typecheck | exit 0 | exit=0 durationMs=19639 | PASS | [core/frontend-typecheck.log](../../output/qa/phase-1/core/frontend-typecheck.log) |
| QA-03 | Build và CI | frontend | npm run build | exit 0 | exit=0 durationMs=50491 | PASS | [core/frontend-build.log](../../output/qa/phase-1/core/frontend-build.log) |
| QA-04 | Build và CI | mcp-server | npm run typecheck | exit 0 | exit=0 durationMs=9222 | PASS | [core/mcp-server-typecheck.log](../../output/qa/phase-1/core/mcp-server-typecheck.log) |
| QA-05 | Build và CI | mcp-server | npm run build | exit 0 | exit=0 durationMs=11303 | PASS | [core/mcp-server-build.log](../../output/qa/phase-1/core/mcp-server-build.log) |
| QA-06 | Build và CI | mcp-server | npm run test | exit 0 | 8/8 TAP | PASS | [core/mcp-server-test.log](../../output/qa/phase-1/core/mcp-server-test.log) |
| QA-07 | Build và CI | Bản sao sạch frontend | npm ci rồi build | Không cần cache dự án | ci=0, exit=0 | PASS | [core/clean-frontend.log](../../output/qa/phase-1/core/clean-frontend.log) |
| QA-08 | Build và CI | Bản sao sạch mcp-server | npm ci rồi test | Không cần cache dự án | ci=0, exit=0 | PASS | [core/clean-mcp-server.log](../../output/qa/phase-1/core/clean-mcp-server.log) |
| QA-09 | Build và CI | Git HEAD | git ls-tree so với workspace | Kiểm tra khả năng lấy đủ Phase 1 từ HEAD hiện tại | Thiếu engine, module và test chưa theo dõi | FAIL | [core/head-market-files.txt](../../output/qa/phase-1/core/head-market-files.txt) |

### Runtime

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-10 | Runtime | Dev | Mở /map → Mặt bằng → Tài chính | Mẫu 86 đơn/ngày | 86 đơn/ngày | PASS | [core/3000-base.png](../../output/qa/phase-1/core/3000-base.png) |
| QA-11 | Runtime | Bản sạch không .env.local | Mở /map → Mặt bằng → Tài chính | Mẫu 86 đơn/ngày | 86 đơn/ngày | PASS | [core/3212-base.png](../../output/qa/phase-1/core/3212-base.png) |

### Bất thường

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-12 | Bất thường | Không cấu hình Supabase và token | Mở Mặt bằng | Trạng thái thiếu kết nối, không trắng | Vị trí Tài chính Phân tích vị trí  Chưa kết nối dữ liệu thị trường.  Thử tính điểm hòa vốn | PASS | [core/3212-guest.png](../../output/qa/phase-1/core/3212-guest.png) |
| QA-28 | Bất thường | Danh mục rỗng | Chặn RPC qua Playwright, mở Vị trí | Báo trống | Chưa có dữ liệu | PASS | [core/fault-empty.png](../../output/qa/phase-1/core/fault-empty.png) |
| QA-29 | Bất thường | 401 lặp | Chặn RPC qua Playwright, mở Vị trí | Hướng dẫn đăng nhập | Không tải đủ dữ liệu | FAIL | [core/fault-expired.png](../../output/qa/phase-1/core/fault-expired.png) |
| QA-30 | Bất thường | 503 | Chặn RPC qua Playwright, mở Vị trí | Báo lỗi và retry | Thử lại | PASS | [core/fault-error.png](../../output/qa/phase-1/core/fault-error.png) |
| QA-31 | Bất thường | Khôi phục 200 | Chặn RPC qua Playwright, mở Vị trí | Thử lại ra ứng viên | Chọn mẫu | PASS | [core/fault-error-recovered.png](../../output/qa/phase-1/core/fault-error-recovered.png) |
| QA-32 | Bất thường | Thiếu metrics | Chặn RPC qua Playwright, mở Vị trí | Không xếp hạng | Không tải đủ dữ liệu | PASS | [core/fault-bad.png](../../output/qa/phase-1/core/fault-bad.png) |
| QA-33 | Bất thường | Thiếu dải đầu | Chặn RPC qua Playwright, mở Vị trí | Không xếp hạng | Không tải đủ dữ liệu | PASS | [core/fault-truncate.png](../../output/qa/phase-1/core/fault-truncate.png) |
| QA-34 | Bất thường | Ngắt mạng trước truy vấn 8s | Chặn RPC qua Playwright, mở Vị trí | Báo ngoại tuyến | Đang tổng hợp | FAIL | [core/fault-offline.png](../../output/qa/phase-1/core/fault-offline.png) |
| QA-35 | Bất thường | Có mạng lại | Chặn RPC qua Playwright, mở Vị trí | Tiếp tục xếp hạng | Chọn mẫu | PASS | [core/fault-offline-recovered.png](../../output/qa/phase-1/core/fault-offline-recovered.png) |
| QA-36 | Bất thường | Địa giới lỗi 500 | Chặn RPC qua Playwright, mở Vị trí | Báo lỗi tra tên | Khu vực 1 | FAIL | [core/fault-ward.png](../../output/qa/phase-1/core/fault-ward.png) |
| QA-37 | Bất thường | Xóa khóa fnb, giữ tổng POI | Chặn RPC qua Playwright, mở Vị trí | Chặn số mâu thuẫn | 0 cơ sở cùng ngành | FAIL | [core/fault-sector.png](../../output/qa/phase-1/core/fault-sector.png) |
| QA-38 | Bất thường | RPC chậm 3 giây | Chặn RPC qua Playwright, mở Vị trí | Hiện tiến độ | Đang tổng hợp | PASS | [core/fault-loading.png](../../output/qa/phase-1/core/fault-loading.png) |
| QA-39 | Bất thường | Đổi tab khi tải | Chặn RPC qua Playwright, mở Vị trí | Giữ giao diện tài chính | Giả định kinh doanh | PASS | [core/fault-switched.png](../../output/qa/phase-1/core/fault-switched.png) |
| QA-40 | Bất thường | Quay lại sau đổi ngành | Chặn RPC qua Playwright, mở Vị trí | Có ứng viên | Chọn mẫu | PASS | [core/fault-slow.png](../../output/qa/phase-1/core/fault-slow.png) |

### Phạm vi khác

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA-46 | Phạm vi khác | Chạy Actions Ubuntu và pgTAP | Kiểm tra độc lập môi trường đích | Tương thích | Chưa chạy | NOT TESTED | [core/status.txt](../../output/qa/phase-1/core/status.txt) |
| QA-47 | Phạm vi khác | Triển khai từ xa lên production | Kiểm tra độc lập môi trường đích | Tương thích | Chưa chạy | NOT TESTED | [core/status.txt](../../output/qa/phase-1/core/status.txt) |
| QA-48 | Phạm vi khác | Chạy Safari và Firefox | Kiểm tra độc lập môi trường đích | Tương thích | Chưa chạy | NOT TESTED | [core/status.txt](../../output/qa/phase-1/core/status.txt) |

## D. Lỗi theo thứ tự ưu tiên

### AI-01 · P1 · WebGIS AI bỏ qua công cụ xếp hạng mặt bằng

- **Vị trí** `frontend/src/features/ai-assistant/server/codex-provider.ts:59–60,232–278`, `mcp-server/src/index.ts:710–789`. Lỗi tích hợp quan sát được trong cấu hình kiểm thử.
- **Điều kiện và tái hiện**. Build MCP. Chạy `node output/qa/phase-1/ai/mcp.cjs` rồi `node output/qa/phase-1/ai/provider.cjs 1 2 3 4 5 6 7 15 16` từ gốc repo với phiên CLI hoạt động. Đối chiếu danh mục, tham số thực và các sự kiện phản hồi. Câu 15 dùng prompt từ nút đề xuất, câu 16 nêu đích danh công cụ.
- **Mong đợi**. Dùng `recommend_sites` với ngành, vùng, mẫu, bộ lọc và trọng số. Ghim theo danh sách trong kết quả. Câu 4 có 6 ứng viên trong đa giác, mẫu ở ngoài.
- **Thực tế**. Cả 6 câu 1–4, 6–7 và hai đối chứng 15–16 đều không gọi công cụ. Câu 4 thử phân tích bán kính. Câu 6 lặp lại ngưỡng trong câu trả lời nhưng không lọc ô. Câu 15 đọc đúng 5 trọng số nhưng gọi xếp hạng đơn vị hành chính. Câu 16 báo công cụ không khả dụng. Không có 5 ghim. Câu 5 nêu đúng giới hạn khi câu 4 không có hạng. Câu 1 đưa gợi ý định tính, có nói rõ chưa xác nhận. Chưa có bằng chứng bịa số liệu.
- **Bằng chứng và giới hạn**. `ai/live1.json` đến `ai/live7.json`, `ai/live15.json`, `ai/live16.json`, `ai/mcp.json`. Provider, SDK, route POST và tiến trình MCP thật. Giả lập SSR trong tiến trình kiểm thử và REST loopback cho danh mục, lưới, POI. REST cũ ngoài phạm vi fixture bị từ chối nên không thể dựa vào lỗi tra cứu cũ để kết luận Cloud trục trặc. Lỗi đánh giá ở bước chọn công cụ. Chưa xác định nguyên nhân tại bước đăng ký với host hay lựa chọn của mô hình.
- **Đề xuất và hồi quy**. Kiểm tra schema thực mà host nhận, xác thực khả năng gọi cả hai công cụ khi khởi động. Với nút đề xuất, gọi xếp hạng có cấu trúc bằng phiên người dùng trước khi yêu cầu AI giải thích. Đối chiếu ID, thứ tự và tọa độ với kết quả đã xác minh. Chạy lại AI-Q01–07, A07–08 và chặn hồi quy khi không có lượt gọi hợp lệ.

### FIN-B1 · P1 · Làm tròn sai ngưỡng hòa vốn và tạo thời gian hoàn vốn giả

- **Vị trí** `mcp-server/src/market-engine.ts:333–340`, `frontend/src/features/market-research/finance-panel.tsx:53–68`. Ảnh hưởng cả hàm dùng chung và giao diện.
- **Tái hiện** Mở Mặt bằng → Tài chính. Giữ vốn 800 triệu, giá 100.000 đ, giá vốn 50%, 30 ngày. Nhập lần lượt tiền thuê, lương, chi khác theo triệu là 20,1 / 25,3 / 10,1 với 37 đơn. Lặp với 20,2 / 25,4 / 11,4 và 38 đơn.
- **Mong đợi** Mỗi đơn đóng góp 50.000 đ. Hai mức chi 55,5 và 57 triệu khớp đúng 37 và 38 đơn/ngày. Lợi nhuận đều bằng 0, không hoàn vốn.
- **Thực tế** Lần đầu báo 38 đơn và âm 0. Lần sau báo lãi 0 nhưng hoàn vốn sau 107.374.182.400.000.000 tháng. Xem [FIN-19](../../output/qa/phase-1/core/3211-fin19.png), [FIN-20](../../output/qa/phase-1/core/3211-fin20.png) và [số gốc](../../output/qa/phase-1/core/finance.json).
- **Nguyên nhân** Cộng ba số thập phân dạng nhị phân trước khi đổi ra đồng tạo sai số ±7,45 × 10⁻⁹ đ. Phép làm tròn lên và điều kiện lãi dương khuếch đại sai số.
- **Sửa và kiểm thử lại** Chốt đơn vị nhỏ nhất và quy tắc làm tròn, chuyển từng khoản sang số nguyên hoặc decimal trước phép cộng. Tính hòa vốn bằng phép chia chính xác. Kiểm thử hai ví dụ cùng mức ±1 đồng và ±1 đơn ở cả UI và MCP.

### FIN-B2 · P1 · Giá đơn theo định dạng Việt Nam bị giảm 1.000 lần

- **Vị trí** `frontend/src/features/market-research/finance-panel.tsx:33–41`.
- **Tái hiện** Dùng Chromium ngôn ngữ vi-VN, giữ mẫu ban đầu, xóa giá trị đơn rồi gõ `45.000` và nhấn Tab.
- **Mong đợi** Đọc 45.000 đ theo định dạng địa phương hoặc cảnh báo để người dùng xác nhận đơn vị trước khi tính.
- **Thực tế** Trường vẫn hiện 45.000, nhưng tính với 45 đ. Hòa vốn tăng từ 86 lên 85.471 đơn/ngày, doanh thu giảm từ 202,5 xuống 0,2 triệu. [Ảnh](../../output/qa/phase-1/core/3211-group.png) và [giá trị DOM](../../output/qa/phase-1/core/3211.json).
- **Nguyên nhân** Trường số dùng trực tiếp `valueAsNumber`, không nhận biết dấu nhóm hàng nghìn. Đây là lỗi diễn giải đầu vào trên trình duyệt đã thử. Công thức cho 45 đ vẫn đúng.
- **Sửa và kiểm thử lại** Nhập tiền đồng bằng chuỗi có định dạng, hiển thị số tiền đã hiểu, kiểm tra giá trị nguyên. Thử gõ và dán 45000, 45.000, 45 000, chi phí 25,5 và 25.5 trên các trình duyệt được hỗ trợ.

### GIS-01 · P1 · Chấm điểm vị trí ngoài địa giới Hà Nội

- `mcp-server/src/market-engine.ts:267–268`, `frontend/src/features/market-research/research-panel.tsx:61,313–317`. G126 với dữ liệu Cloud. Chọn [105.66812305470636, 20.674736], tra địa giới hiệu lực 01/07/2025 bằng ST_Covers rồi dùng làm mẫu. Mong đợi chặn hoặc cảnh báo ngoài phạm vi.
- SQL cho thấy điểm cách ranh 192,61 m, không thuộc Hà Nội và bất kỳ phường xã nào trong 126 đơn vị. Ô 8841437739fffff vẫn cho 37,2975 điểm và 4.145 kết quả tương đồng. G053 chỉ kiểm tra đúng mã ô, tên địa bàn trống và phép tính trên ô. Điều kiện địa giới là kiểm tra riêng G126. Xem `gis/boundaries.json`, `gis/areas.py`, `gis/points.json`.
- Hàm tìm mẫu chỉ xét hình ô. Panel dùng tên dự phòng khi thiếu địa danh. Kiểm tra ranh hành chính cho điểm mẫu trong cả hai luồng UI và MCP, phân biệt tình huống chưa tải được ranh. Hồi quy bằng hai điểm cùng ô nằm hai phía ranh và một điểm ngoài vùng vẽ nhưng trong Hà Nội.

### GIS-02 · P1 · Mất số liệu ngành bị hiểu thành không có đối thủ

- `mcp-server/src/market-engine.ts:53–56,81–87`. G012, fixture hỏng. Giữ poiCount = 100, xóa phân bố ngành rồi tải bốn dải. Phải phát hiện tổng bất nhất. Hệ thống vẫn nhận 4.223 ô. Kiểm tra chéo trên bản production với RPC mô phỏng bỏ fnb toàn lưới cho Hoàn Kiếm 26.205 dân, 0 cơ sở, 87,3/100. Xem `gis/actual.json` mục guard.inconsistent, `core/faults.json` mục sector.panel và `core/fault-sector.png`.
- ETL chỉ ghi khóa có số lượng dương. Khóa vắng hợp lệ nếu tổng sáu ngành khớp poiCount. Hiện không kiểm tra tổng. Đề xuất kiểm tra số nguyên không âm và bảo toàn tổng trước khi tính. Thêm hai fixture phân biệt lưới thưa hợp lệ với mất khóa có dữ liệu. Chưa thấy lỗi này trong snapshot thật.

### AI-03 · P2 · Lệnh đánh dấu nhận điểm trùng và điểm ngoài địa giới Hà Nội

- **Vị trí** `frontend/src/features/ai-assistant/map-action-executor.ts:31–44`, `frontend/src/features/market-research/store.ts:55–64`, `frontend/src/features/map/providers/wemap-provider.ts:2351–2365`.
- **Điều kiện và tái hiện**. Production, trình duyệt ở nền ngoại tuyến, lịch sử và SSE mô phỏng. Chạy `python -X utf8 output/qa/phase-1/ai/browser.py` khi dev 3000 và production 3211 đang chạy. Phản hồi QA 4 chứa ba lệnh markSite cùng tọa độ 105,859408 và 20,976078.
- **Mong đợi và thực tế**. Báo ứng viên trùng hoặc chỉ vẽ một điểm. Thực tế ba nhãn cùng tọa độ, không đọc được số hạng. Bằng chứng `ai/duplicate.png` và `ai/browser.json` mục duplicate.ranks. Đây là phản hồi giả chủ đích, chưa thấy mô hình tự lặp điểm.
- **Nguyên nhân và sửa**. Executor cắt 10 lệnh đầu rồi đánh số không khử trùng. Dùng danh sách ứng viên đã đối chiếu, loại bản sao trước khi gán hạng và đối chiếu số điểm hiển thị. Bổ sung AI-B03 ở cả phát trực tiếp và phát lại.

- **Ca biên cùng luồng**. `frontend/src/features/ai-assistant/types.ts:715–720` chỉ chặn bằng hộp bao. Parser nhận 105,28°Đ và 20,54°B dù không thuộc đơn vị nào trong 126 phường xã. Chạy `node output/qa/phase-1/ai/contract.cjs` và `python-services/.venv/Scripts/python.exe output/qa/phase-1/ai/boundary.py`. Đối chiếu `ai/contract.json` với `ai/boundary.json`. Nên xác minh thuộc tập ứng viên trước khi ghim, kiểm tra lại AI-B07. Chưa có bằng chứng AI thật gửi điểm ngoài địa giới.

### GIS-03 · P2 · Điểm sát cạnh H3 có thể nhận sai ô

- `mcp-server/src/market-engine.ts:140–151,267`. G047–G052, G127–G128. So P33–38 với h3-py 4.5.1. Các điểm chủ đích lệch khỏi trung điểm cạnh GeoJSON khoảng 1 cm, cả sáu sai mã. P33 mong đợi 88415cb4e5fffff, 74,705 điểm, nhận 88415cb433fffff, 73,6932. Đây là mẫu tìm sai lệch, không đại diện tần suất thực tế.
- Với đỉnh P30 và cạnh P31, thứ tự ban đầu khớp H3 (G044–045). Đảo thứ tự danh sách ô làm P31 đổi từ 74,705 sang 73,6932 dù tọa độ không đổi. `contains` tính cả biên và `find` chọn ô đầu tiên trên hình làm tròn. Chưa thấy RPC tự thay đổi thứ tự khi gọi lại. Dùng phép chuyển tọa độ sang mã H3 trực tiếp và tra theo mã. Hồi quy P30–38 với hai thứ tự. Xem `gis/points.json`, `gis/boundaries.json`.

### GIS-04 · P2 · Tâm H3 nằm trên biên bị loại

- `mcp-server/src/market-engine.ts:74–80,281,295–297`. G120. Vẽ hình chữ nhật số 12 (chỉ số từ 0 trong `gis/spec.json`) với cạnh tây qua tâm 88415cb4e5fffff lấy từ H3. Shapely covers tính một ô, 24.032 dân, 1.540 F&B. Kết quả thực tế không có ô nào, xem `gis/actual.json` mục poly[12].
- Trung bình đỉnh hình đã làm tròn khác tâm H3, sai lệch ước tính lớn nhất 6,74 cm trên lưới. Dùng tâm từ mã H3. Thêm ca bốn hướng biên đi qua tâm và dịch từng cạnh ±10 cm. Mức độ xét đến xác suất thấp khi vẽ tay.

### GIS-05 · P2 · Dữ liệu trùng mã nhưng mâu thuẫn vẫn được dùng

- `mcp-server/src/market-engine.ts:126–133`. G014. Chèn bản sao ô đầu với dân số 9.999.999 vào cuối dải trong bộ nhớ. Mong đợi báo lỗi hoặc tải lại. Nhận lưới đủ 4.223 mã, dân số ô từ 202 thành 9.999.999. Xem `gis/actual.json` mục guard.duplicate.
- Map.set ghi đè trước khi kiểm tra số lượng. Chỉ gộp nếu chỉ tiêu và hình học đồng nhất. Kiểm tra cả trùng hợp lệ và trùng mâu thuẫn giữa dải, đảo thứ tự. Chưa quan sát dữ liệu mâu thuẫn trên Cloud.

### GIS-06 · P2 · Thiếu xác minh mã H3 và hình học tương ứng

- `mcp-server/src/market-engine.ts:46–80,130–133`. G011 và G013. Thay mã ô đầu bằng bogus hoặc thay hình bằng hình ô thứ hai, giữ nguyên số bản ghi. Phải từ chối hoặc dựng lại hình đúng từ mã chuẩn. Cả hai lần vẫn nạp 4.223 ô. Xem `gis/actual.json` mục guard.invalidId và guard.wrongGeometry.
- Bộ đọc chỉ kiểm tra kiểu chuỗi, tọa độ, vòng khép kín và số mã. Đề xuất xác minh mã cấp 8, đối chiếu vị trí tâm với hình và ưu tiên hình chuẩn từ mã. Hồi quy mã sai cấp, chuỗi rỗng, tráo hai hình.

### NET-01 · P2 · Không thông báo khi ứng dụng đang ngoại tuyến

- **Vị trí** `frontend/src/features/market-research/research-panel.tsx:32–38,291–303`.
- **Tái hiện** Nạp /map với phiên giao diện mô phỏng, ngắt mạng bằng Playwright trước khi mở Mặt bằng, chờ 8 giây, nối lại.
- **Mong đợi** Báo mất mạng, giải thích cách tiếp tục. **Thực tế** Trong thời gian quan sát vẫn báo “Đang tổng hợp các ô thị trường…” dù chưa gửi truy vấn lưới. Tự phục hồi sau khi có mạng. [Ngoại tuyến](../../output/qa/phase-1/core/fault-offline.png) và [phục hồi](../../output/qa/phase-1/core/fault-offline-recovered.png).
- **Nguyên nhân** UI chỉ xét isPending, không tách trạng thái truy vấn bị tạm dừng. **Sửa và kiểm thử lại** Hiện thông báo khi fetchStatus là paused. Kiểm tra ngắt trước khi mở và giữa bốn dải, sau đó kết nối lại.

### NET-02 · P2 · Phiên hết hạn chỉ hiện thông báo tải thiếu dữ liệu

- **Vị trí** `frontend/src/features/market-research/repository.ts:8–10` và `research-panel.tsx:32–38,291–303`.
- **Tái hiện** Ở production, mô phỏng list_h3_datasets trả 401 PGRST303 cho cả lần gọi và lần thử lại. **Mong đợi** Chỉ người dùng cách đăng nhập lại khi không thể phục hồi phiên.
- **Thực tế** Hiện cùng một thông báo và nút Thử lại như lỗi 503. Không có bảng xếp hạng cũ. [401](../../output/qa/phase-1/core/fault-expired.png), [503](../../output/qa/phase-1/core/fault-error.png). Chỉ xác minh nhánh lỗi RPC, chưa kiểm chứng vòng đời cookie thật.
- **Nguyên nhân** Component chỉ nhận isError. **Sửa và kiểm thử lại** Phân loại lỗi xác thực sau khi cơ chế làm mới phiên thất bại, đưa về đăng nhập. Bổ sung ca 401 liên tục, 401 rồi 200 và 503 độc lập.

### REG-B1 · P2 · Tổng POI dương nhưng báo chưa ghi nhận điểm

- **Vị trí và tái hiện** `frontend/src/features/buffer/buffer-panel.tsx:1205–1252`. Mở Bán kính → Tâm khung với RPC giả lập trả totalPois bằng 38 và không gửi byCategory.
- **Mong đợi và thực tế** Cần báo chưa có chi tiết nhóm. [Ảnh](../../output/qa/phase-1/core/scenario-save.png) vừa ghi tổng 38 vừa báo chưa có điểm. Nguyên nhân là điều kiện rỗng dựa vào số nhóm.
- **Sửa và hồi quy** Tách trạng thái không có điểm và thiếu phân nhóm. Kiểm tra tổng 0 và 38 với mảng rỗng, thiếu trường và có nhóm. Chỉ quan sát trên mẫu thiếu trường, chưa có bằng chứng lỗi do thay đổi Giai đoạn 1.

### REG-B2 · P2 · Mật độ bị ghi thành 0 khi mất trường dữ liệu đa vành

- **Vị trí và tái hiện** `frontend/src/features/buffer/repository.ts:210–216`, `buffer-panel.tsx:133,1462`. Cho RPC mô phỏng trả mỗi vành 38 điểm trên 3 km² và bỏ trường densityPerKm2. Mở Đa vành đai, tải CSV.
- **Mong đợi và thực tế** Khoảng 12,67 điểm/km² hoặc để trống. [Panel](../../output/qa/phase-1/core/scenario-multi.png) và [CSV](../../output/qa/phase-1/core/rings.csv) đều ghi 0. Parser thay giá trị thiếu bằng 0. Đây là dữ liệu mô phỏng để thử hợp đồng, không mô tả diện tích thực của các vành.
- **Sửa và hồi quy** Áp dụng cách tính dự phòng như đơn vòng nếu diện tích dương, giữ null khi chưa tính được. So đồng thời UI và CSV với diện tích bằng 0, thiếu mật độ và mật độ thật bằng 0. Chưa xác định là hồi quy mới.

### UI-01 · P2 · Marker các hạng gần nhau che nhau

**Tái hiện** trên Chromium 1024 × 768, toàn cảnh mặc định, kỳ 13/12/2026. Mở Mặt bằng → Ăn uống → Phù hợp. Cần đọc được cả năm thứ hạng. Hạng 2 Việt Hưng và 3 Đông Anh đè nhau, chữ QL5 che một phần số. [Ảnh toàn cảnh](../../output/qa/phase-1/ui/screen-1024.png).

**Nguyên nhân** tại `frontend/src/features/map/providers/wemap-provider.ts:1127–1145`. Điểm xếp hạng có bán kính 11 px cố định, nhãn cho phép chồng nhau. Tách nhãn kèm đường dẫn ngắn hoặc gom nhóm có thể phóng tới từng điểm. Kiểm thử ảnh hồi quy với hai tâm cách nhau dưới 22 px và tâm trùng biển tên đường, cả nền vệ tinh và vector.

### UI-02 · P2 · Trọng số điểm chặn cả phân tích thiếu cung

**Tái hiện** với dữ liệu H3 hợp lệ, mở Tiêu chí và bộ lọc, nhấn Home trên từng thanh rồi chuyển sang Thiếu cung. Nhãn trong giao diện giới hạn trọng số cho điểm phù hợp và tương đồng. Công thức thiếu cung không cần trọng số này. Mong đợi vẫn xem được bảng thiếu cung và chỉ ẩn các chỉ tiêu phụ thuộc trọng số. Thực tế chỉ có “Tăng ít nhất một trọng số”. Khôi phục mẫu thì hiện 3.778 ô, Phương Liệt đứng đầu với +76,2. [Ảnh](../../output/qa/phase-1/ui/gapzero.png) và [flow.json](../../output/qa/phase-1/ui/flow.json), khóa gapzero và restored.

**Nguyên nhân** ở `frontend/src/features/market-research/research-panel.tsx:54–61,193,298–299`. Điều kiện chung chặn mọi chế độ. Tách kiểm tra theo chỉ tiêu cần dùng, đồng bộ với engine và MCP, tránh phép chia cho 0 của điểm phụ. Thêm kiểm thử đổi từ Phù hợp có tổng trọng số 0 sang Thiếu cung, so hạng với mẫu mặc định và đổi ngược để kiểm tra cảnh báo.

### UI-03 · P2 · Mở tính hòa vốn từ thẻ điểm vẫn giữ thao tác chọn trên bản đồ

**Tái hiện** sau khi đã chấm một vị trí. Chọn “Chọn điểm” hoặc “Vẽ vùng” và chấm một đỉnh, bấm “Tính hòa vốn” tại thẻ điểm cũ. Cần thoát chế độ chọn như khi nhấn tab Tài chính. Thực tế vẫn còn “Chọn mặt bằng trên bản đồ” hoặc “Vẽ vùng · 1/50 đỉnh” khi đã sang phần tài chính. [Chọn điểm](../../output/qa/phase-1/ui/financial-pick.png) và [vẽ vùng](../../output/qa/phase-1/ui/financial-polygon.png).

**Nguyên nhân** ở `frontend/src/features/market-research/research-panel.tsx:379`. Nút này chỉ đổi financialView. `frontend/src/features/map/components/map-canvas.tsx` tiếp tục nhận picking khi tab trái vẫn là research. Dùng chung xử lý chuyển tab có cancelPick. Thêm kiểm thử cho cả hai đường vào Tài chính với điểm, đa giác nháp và vùng đã lưu, xác nhận không còn bắt click và không làm mất vùng cũ.

### AI-02 · P3 · Mô phỏng nhận giá đơn 0,5 đồng nhưng trả thành công với nội dung null

- **Vị trí** `mcp-server/src/index.ts:790–809` và nhánh kiểm tra `ticket < 1` của `simulate` trong `mcp-server/src/market-engine.ts:321–330`.
- **Điều kiện và tái hiện**. Qua MCP stdio, gọi `simulate_business` với bộ chuẩn, đổi `ticket` thành 0,5.
- **Mong đợi và thực tế**. Phải trả lỗi xác thực rõ nghĩa cho giá thấp hơn một đồng. Công cụ trả nội dung null nhưng không báo lỗi. Xem `ai/mcp.json`, calls[14].
- **Nguyên nhân và sửa**. Schema chỉ yêu cầu số dương. Engine đòi ít nhất 1, handler bọc null bằng okJson. Đồng nhất giới hạn, xử lý null bằng lỗi có nghĩa. Bổ sung AI-M11 và biên 0, 1.

### NET-03 · P3 · Mất tên địa bàn không có thông báo hoặc thao tác thử lại

- **Vị trí** `frontend/src/features/market-research/research-panel.tsx:39–44,307–311,417–433`.
- **Tái hiện** Cho RPC địa giới trả 500, giữ nguyên lưới. **Mong đợi** Vẫn xem được tọa độ kèm trạng thái địa giới và cách tải lại. **Thực tế** Sau lỗi chỉ thấy “Khu vực 1” đến “Khu vực 5”. [Ảnh](../../output/qa/phase-1/core/fault-ward.png) và [mạng](../../output/qa/phase-1/core/faults.json).
- **Nguyên nhân** Chỉ đọc wards.data khi tra tên. **Sửa và kiểm thử lại** Phân biệt lỗi, đang tải và không khớp ranh giới. Thử lại riêng truy vấn phường xã và bảo đảm thứ hạng không đổi.

### REG-B3 · P3 · Nút đổi điểm khảo sát bị cắt chữ

- **Vị trí và tái hiện** `frontend/src/features/buffer/buffer-panel.tsx:550–558`, `buffer.module.css:45`. Chromium 1440 × 900, thanh bên mặc định, mở Bán kính rồi chọn Tâm khung.
- **Mong đợi và thực tế** Đọc đủ “Chấm điểm khác”, [ảnh](../../output/qa/phase-1/core/scenario-save.png) hiện “Chấm điểm kh…”. Dòng hành động thiếu chỗ và áp dụng ellipsis.
- **Sửa và hồi quy** Đổi nhãn “Đổi điểm” hoặc cho phép xuống dòng. Chụp lại panel hẹp và rộng sau khi đã chọn tâm. Chưa xác định lỗi có từ phiên bản nào.

### UI-04 · P3 · Mời chạm đỉnh khi bản đồ đang khởi động

**Tái hiện** khi tải chậm. Mở Mặt bằng ngay khi panel sẵn sàng, chọn Vẽ vùng và chạm hai đỉnh trong lúc còn “Đang tải bản đồ…”. Cần chỉ mời chạm khi có thể ghi nhận tọa độ. Thực tế nút được bật, có hướng dẫn chạm nhưng bộ đếm vẫn 0/50, Lùi bị khóa. [Ảnh](../../output/qa/phase-1/ui/error-polygons.png) và [lần thử khi bản đồ sẵn sàng](../../output/qa/phase-1/ui/retry.json).

**Nguyên nhân** ở `frontend/src/features/market-research/research-panel.tsx:87–90,217–228` và `frontend/src/features/map/components/map-canvas.tsx:285–289`. Hướng dẫn xuất hiện trước khi đăng ký nhận điểm. Chỉ bật thao tác sau khi bộ điều khiển sẵn sàng, giữ quyền tra cứu bảng trong thời gian đợi. Hồi quy bằng cách trì hoãn tài nguyên nền rồi khôi phục, kiểm tra cả nút Chọn điểm.

## E. Đánh giá độc lập các thuật toán

Đã đối chiếu 41 lượt chọn tại 40 tọa độ khác nhau (P32 lặp lại P1 để kiểm tra tính nhất quán, mã vị trí độc lập với mức độ lỗi), 5 ngành, 64 bộ tài chính, 12 câu hỏi AI và 8 kích thước màn hình. Bảng ở mục C phân biệt tiêu chí đúng mã ô với điều kiện thuộc địa giới. [Biên bản kiểm tra](../../output/qa/phase-1/core/integrity.txt) ghi nhận 352 tệp frontend và MCP giống bản sao tạo đầu vòng thử.

**Dữ liệu thực.** `gis/cloud.py` chạy giao dịch REPEATABLE READ, READ ONLY, SET LOCAL ROLE authenticated, không có JWT cá nhân. Truy vấn các bảng tham chiếu và RPC. Không suy rộng cho phân quyền theo chủ sở hữu. Kỳ mới nhất webgis_h3_v2 là 13/12/2026. Dải 998 + 1.144 + 1.543 + 747 dòng, thừa 209 lượt, sau gộp đủ 4.223 mã cùng chỉ tiêu như SQL. Danh mục và dải đầu lặp lại ổn định trong cùng snapshot. 126 địa bàn có hình, 6 ô thiếu dân số, 55 thiếu thu nhập, 16 dân số bằng 0. Dân số cộng tất cả giá trị có mặt là 8.537.061. Trên 4.162 ô đủ cả hai biến, tổng dân 8.485.997, tổng thu nhập ước tính 71.300.317.617.000 đồng/tháng, 4.146 ứng viên dân số dương.

| Nhóm | POI SQL | Trong ô đủ dữ liệu |
|---|---:|---:|
| Ăn uống | 73.805 | 73.760 |
| Bán lẻ | 2.825 | 2.824 |
| Y tế | 755 | 752 |
| Giáo dục | 2.411 | 2.408 |
| Tài chính | 1.841 | 1.839 |
| Tiện ích | 2.706 | 2.705 |
| Tổng | 84.343 | 84.288 |

Nguồn WeMap 73.805 và OSM Geofabrik 10.538, 33 điểm chưa gắn đơn vị. Theo docs/DATA_SOURCES.md, dân số WorldPop R2025A, thu nhập SAE cấp phường xã. Kỳ lưới là thời điểm tổng hợp. `gis/stats.json` ghi đếm và thời gian query gồm truyền dữ liệu. Đối chiếu CLI 3.4.0 chỉ đọc trong `gis/migration-list.txt` và `gis/migrations.txt` cho 19 phiên bản khớp, 3 phiên bản chỉ có local 20261215183727, 20261219132947, 20261220101941. Không suy ra RPC đang chạy trùng hoàn toàn với SQL mới nhất trong repo.

**Điểm và mẫu ngành.** Oracle pandas lấy hạng trung bình trừ 1, chia 4.161, nhân 100, đảo chiều cạnh tranh rồi tính trung bình có trọng số. Tập mã, từng thành phần, điểm và chiều xếp hạng toàn lưới khớp trong dung sai 1e-8, không ép thứ tự khi đồng hạng. Năm mẫu đều cộng 100. Các tỷ trọng và ngành bổ trợ là giả định thiết kế, chưa có kiểm định bằng doanh thu. Cấp ngành gộp cả cà phê và nhà hàng, không đo đối thủ trực tiếp từng loại hình. Tương quan hạng dân số với thu nhập 0,621 và với bổ trợ 0,580 tạo nguy cơ cộng lặp ảnh hưởng đô thị hóa. Với Ăn uống, 2.014 ô đủ dữ liệu không có POI, điểm cao nhất 70,85. Nhóm dưới 100 dân đạt tối đa 51,14. Cần thêm mức tin cậy độ phủ và ngưỡng dân số tùy mục đích.

**Thiếu cung.** Oracle tính tổng dân và tổng dân nhân thu nhập, phân bổ tổng cung theo trung bình hai tỷ trọng, trừ cung thực, chỉ xếp hạng chênh dương. So sánh tại P1 kiểm tra cả chênh lệch tương đối theo từng ngành. Trường hợp mẫu số 0 trả về thiếu chỉ báo. Bộ lọc dân từ 5.000 và cung tối đa 10 trong vùng thử cho 13 ô thiếu cung, mẫu số vẫn tính toàn bộ ô đủ dữ liệu. Chênh lệch không phải số cửa hàng có thể mở. Chênh tỷ lệ bằng 100% chỉ cần chưa có POI và kỳ vọng dương dù rất nhỏ. Nguồn POI lệch ngành, không có quy mô, công suất hoặc luồng khách.

**Tương đồng.** RMS có trọng số trên phân vị cho 100, 0, 55,2786, 36,7544 và 100% ở năm cặp kiểm soát. Loại ô mẫu, không trùng mã, dùng được mẫu ngoài vùng tìm kiếm. Với P1, mỗi ngành có 3/5 ứng viên đầu giáp ô mẫu. Nên cho chọn khoảng cách tối thiểu khi tìm chi nhánh. Mỗi lần đổi tham số tính lại các phân vị và sắp xếp O(n log n), lọc vùng O(n × số đỉnh). Nên lưu kết quả chuẩn hóa theo kỳ và ngành khi mở rộng. Dải lớn nhất đã dùng 1.543/2.000 dòng, có thể chia tiếp khi tiến gần trần.

**Vùng.** `gis/areas.json` tách ba đại lượng. Hình chữ nhật có 1 tâm, 24.032 dân và 1.540 F&B theo ô. Ước lượng theo giao diện tích trong EPSG:32648 trên 5 ô là 29.350 dân, 350,04 tỷ đồng/tháng. Đếm trực tiếp được 1.894 F&B trong 1.899 điểm SQL của khung bao. Dải hẹp không chứa tâm nhưng có 21 điểm, ước tính theo diện tích 537 dân. Phân bổ theo diện tích giả sử dân cư đồng đều trong từng ô, chỉ dùng để đo độ nhạy. Sản phẩm không xuất tổng thu nhập vùng. Không dùng số liệu theo tâm cho tuyến phố nhỏ. Mẫu dày 2.000 bị chặn đúng. Một số điểm rất gần biên có thể thay đổi khi RPC làm tròn tọa độ.

**Tái lập.** Từ gốc dự án, dùng Python trong python-services/.venv chạy lần lượt `gis/cloud.py`, `gis/sample.py`, `gis/verify.py`, `gis/areas.py` rồi Node chạy `gis/boundaries.mjs`, các đường dẫn tính từ output/qa/phase-1. Bước verify dùng Node gọi dist đã build, thực thi wardAt từ TypeScript với lớp địa giới cache và đối chiếu bằng h3-py, Shapely và pandas. Chỉ bước này có thể chạy lại toàn bộ phép tính trên cache mà không đọc Cloud. Xem `gis/summary.json` và `gis/actual.json` cho số liệu mỗi truy vấn. Bộ fixture chỉ thay dữ liệu trong bộ nhớ.

### WebGIS AI và MCP

**Khả năng xác minh**. API khách dev trả 401. Playwright production 1440 × 900 dùng danh tính mô phỏng ở HTML, dữ liệu 4.223 ô từ cache RPC Cloud và SSE mô phỏng, chặn ghi lịch sử tới Cloud. Có hai sự kiện pageerror không lưu thông điệp trong phiên thay HTML, không suy kết quả hydration thật từ phiên này. Chạy `python output/qa/phase-1/ai/oracle.py` đối chiếu 24 ứng viên và 5 hạng với Python. Sai lệch điểm < 1e-9. Lệnh đánh dấu chỉ kiểm tra theo hộp bao, chưa xác nhận thuộc ô trúng hạng bằng dữ liệu máy chủ. Khi trả lời không có thao tác bản đồ, 5 ghim cũ vẫn còn (`ai/empty.png`). Với câu hỏi tiếp về thứ hạng, đây có thể là hành vi giữ ngữ cảnh hợp lệ.

**Gọi công cụ tài chính**. Q8 tính đúng 171 đơn mỗi tháng tương đương thêm 6 đơn mỗi ngày khi tăng giá thuê 20%. Không gọi công cụ như hướng dẫn tại `frontend/src/features/ai-assistant/server/codex-provider.ts:60`. Xếp FAIL ở yêu cầu gọi công cụ, không quy lỗi công thức. Q9 gọi thật `simulate_business` ba lần và cho bảng cơ sở, thấp, cao đúng. Một lần gọi đã trả đủ ba kịch bản. Bằng chứng `ai/live8.json`, `ai/live9.json` xác nhận MCP dùng được với provider ở bài tài chính.

**Thời gian thực**. 12 câu hỏi dùng route POST trong Node, SDK thật, MCP stdio, phiên và dữ liệu REST giả. Đo đến lúc đọc xong SSE. Tối thiểu 25,998 giây, trung vị 46,872 giây, tối đa 109,510 giây. Máy chạy nhiều kiểm thử đồng thời. Mỗi câu một lượt, không suy ra cam kết thời gian phản hồi khi triển khai. Đọc `ai/live1.json` tới `ai/live12.json` để đối chiếu tham số, công cụ, thao tác bản đồ và nội dung. Câu 5 có lịch sử câu 4, câu 8–9 có giả định chuẩn, các câu còn lại độc lập. Điều kiện thật từ trình duyệt đến RLS và ghi lịch sử tài khoản vẫn bị chặn.

### Tài chính và cách trình bày kết quả

[Oracle Decimal](../../output/qa/phase-1/core/finance.py) tính tiền thu về rồi trừ giá vốn, chi phí quy đổi ra đồng. Dùng phép chia thập phân làm tròn lên cho hòa vốn. So 64 đầu vào với hàm đã biên dịch, mỗi bộ hợp lệ kiểm tra cả ba mức đơn, doanh thu, chi cố định, lợi nhuận và hoàn vốn. Kết quả 62 khớp, 2 sai tại ranh lãi bằng 0. Ngưỡng 10⁸ dùng theo ràng buộc triển khai để thử biên, chưa có căn cứ kinh doanh cho cùng một trần ở mọi trường. Sai số so sánh tiền tối đa theo quy tắc trong script là 10⁻⁶ tuyệt đối hoặc 10⁻¹⁴ tương đối. Trường cực lớn có thể vượt miền số nguyên an toàn, chưa chứng minh chính xác đến từng đồng ở giới hạn đó.

| Kịch bản | Đơn/ngày | Doanh thu tháng | Giá vốn tháng | Chi cố định | Lãi vận hành | Hoàn vốn giản đơn |
|---|---:|---:|---:|---:|---:|---:|
| Thấp | 120 | 162.000.000 | 56.700.000 | 75.000.000 | 30.300.000 | 26,40 tháng |
| Cơ sở | 150 | 202.500.000 | 70.875.000 | 75.000.000 | 56.625.000 | 14,13 tháng |
| Cao | 180 | 243.000.000 | 85.050.000 | 75.000.000 | 82.950.000 | 9,64 tháng |

Đơn vị tiền là đồng. Giá vốn được tính độc lập, kiểm tra gián tiếp qua lợi nhuận vì kết quả hàm và panel không tách thành tiền. Mỗi đơn đóng góp 29.250 đ. 85 đơn/ngày còn thiếu 412.500 đ/tháng, 86 đơn/ngày dư 465.000 đ. Tiền thuê tăng 5 triệu cần thêm ít nhất 171 đơn/tháng, hoặc 6 đơn/ngày nếu đều 30 ngày. UI ghi rõ giả định và giới hạn thuế, khấu hao, lãi vay. Phương pháp O(1) phù hợp thử độ nhạy khi chi phí cố định và biên gộp ổn định. Chưa có căn cứ dự báo sức mua thực, khả năng phục vụ hoặc mùa vụ.

### Đánh giá mã và triển khai

- **Thiết kế** `tsconfig.json` bật strict. Alias @market chia sẻ mã thuần, không kéo client DB vào trình duyệt. Bộ phân tích dữ liệu kiểm tra kiểu và kỳ, nhưng còn thiếu các bất biến ở GIS-02, GIS-05 và GIS-06. Cấu hình tải lưới, nguồn, bộ lọc POI vẫn viết ở cả frontend và MCP. Nên dùng chung một hợp đồng có phiên bản cho kỳ, nguồn, tham số, quy tắc chuẩn hóa và kiểm tra dữ liệu.
- **Trạng thái** `research-panel.tsx:32–80` tách truy vấn lưới và phường theo userId, truy vấn địa điểm theo cả ngành và đa giác, staleTime 15 phút. Repository truyền AbortSignal. Hiệu ứng gỡ overlay và MapWorkspace gọi reset khi tháo component. Chưa có kiểm chứng hai tài khoản thật. MapCanvas và panel cùng đăng ký toàn bộ store nghiên cứu nên có thể render khi chỉ thay chi phí. Nên đo bằng Profiler trước khi thu hẹp selector. Không kết luận rò bộ nhớ chỉ từ chênh heap.
- **Hồi quy** Các ca mở panel POI, H3, địa bàn và lớp riêng kiểm tra khả năng mở. Đọc lại kịch bản, lưu, so sánh và CSV đa vành dùng mô phỏng cục bộ. Tải CSV toàn vùng qua server bị chặn ở phiên giả. Kiểm tra lọc ngành và giả định tài chính không chứng minh tính đúng của nguồn POI, hoạt động doanh nghiệp hay giá thuê. Màu sắc và khả năng đọc đánh giá qua ảnh, chưa đo tỷ lệ tương phản theo WCAG.
- **Build** Đã chạy cả sáu lệnh bắt buộc. [TAP](../../output/qa/phase-1/core/mcp-server-test.log) thực hiện 8 test, không bỏ qua. Chúng kiểm tra mẫu, trọng số, thiếu cung, tương đồng, đa giác, đếm POI, tài chính và gộp dải. Không bao phủ giao diện, RLS theo người dùng và lựa chọn công cụ AI. Bản sao tạm lấy tệp được quản lý và tệp mới không bị ignore của frontend và mcp-server, loại .env.local, node_modules, .next và dist. Chạy npm ci riêng, build frontend trước khi cài MCP, sau đó npm test tại MCP. Khởi chạy bản sạch trên 3212 và kiểm tra thiếu cả hai cấu hình. Đây là bản sao nội dung workspace, HEAD đơn thuần chưa có Phase 1.
- **Đóng gói** Đã đối chiếu tài liệu cài đặt Next 16.4.6 tại `frontend/node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopack.md:92–117`. Root là thư mục cha hợp lý để giải quyết import ngoài frontend. Nếu chỉ chuyển thư mục frontend sang máy build sẽ thiếu `mcp-server/src/market-engine.ts`. Trước khi phát hành phải đưa đầy đủ tệp cần thiết vào Git. CI checkout toàn repo và có job MCP, nhưng các job tách biệt không tự đặt dist trong gói chạy web. `codex-provider.ts:87–94` tìm entry MCP trên đĩa, cần môi trường chạy Node và CLI đã cấu hình. Build web thành công chưa chứng minh AI hoạt động trên đích triển khai.
- **Quyền và vận hành** Đối chiếu danh mục MCP, cờ đọc và client theo phiên. Truy vấn Cloud độc lập bằng vai trò authenticated kiểm tra bảng tham chiếu. Cần chạy lại bằng phiên hợp lệ trước khi xác nhận RLS hoặc tải báo cáo theo chủ sở hữu. Đang lệch ba migration theo [dry run](../../output/qa/phase-1/gis/migrations.txt). Cần duyệt nội dung, trạng thái Cloud và phạm vi thay đổi trước khi quyết định triển khai.

## F. Hiệu năng và ổn định

### Đo trình duyệt trên bản production

Chromium headless 148.0.7778.96, Playwright Python, SwiftShader, 1440 × 900, máy Windows 16 GB chạy đồng thời các tác vụ kiểm thử. Bản đồ nền thật. Thay userId trong dữ liệu React trả về trình duyệt nên phát sinh React 418 ở lúc hydrate. Đây là hệ quả của mô phỏng. Không dùng phiên này để kết luận về xác thực hay hydration của sản phẩm. Tất cả request Supabase bị chặn và trả bằng fixture. H3 và địa giới lấy từ bản ghi RPC thật, POI cố định ở 2.000 dòng để thử nhánh từ chối đếm, dữ liệu phụ dùng fixture.

Mốc từ trước gọi click tới thấy Phù hợp là 1418 ms, tới thấy Chọn mẫu là 1687 ms. Thời gian chuyển sang Tương đồng là 336 ms trong flow.json. Chuỗi stress ghi 64 phản hồi Supabase mô phỏng, 19,497,222 byte JSON chưa nén. Trong đó 4 phản hồi dải lưới chiếm 2,283,670 byte. Không bao gồm tile nền và JS.

| Thao tác | Lượt | Trung vị ms | P95 ms | Tổng ms | Heap JS MiB sau GC | Listener | Thời gian script tăng, giây |
|---|---:|---:|---:|---:|---:|---:|---:|
| Đổi ngành | 30 | 1663.5 | 2522 | 54135 | 28.4 | 457 | 11.52 |
| Phím tăng giảm trọng số | 100 | 1593.5 | 2252 | 172540 | 27.6 | 457 | 31.97 |
| Chọn điểm | 30 | 3320.5 | 4437 | 101112 | 29.0 | 467 | 20.49 |
| Vẽ, hoàn tất và xóa | 20 | 6684.0 | 9326 | 134766 | 30.9 | 457 | 24.75 |
| Đổi module | 30 | 2146.5 | 2748 | 61833 | 31.8 | 457 | 10.62 |
| Đóng mở | 12 | 98.5 | 975 | 3082 | 31.7 | 457 | 0.50 |
| Pan và zoom | 10 | 2322.5 | 2817 | 23996 | 34.0 | 457 | 3.92 |

Trong stress.json, sau tải có 444 listener và 23.3 MiB heap JS. Sau thao tác cuối có 457 listener và 34.0 MiB. CDP ScriptDuration là thời gian xử lý script, không đại diện cho tổng CPU hệ thống. Chưa có bằng chứng đủ phân biệt rò bộ nhớ với cache và thay đổi DOM. Cần lặp nhiều chu kỳ đồng trạng thái trên máy riêng.

Mỗi lượt tính cả chi phí Playwright, chờ điều khiển, đọc kết quả và hai khung hình, do đó không suy ngược thành độ trễ thuần của engine hay Cloud. Cảnh báo GPU stall do ReadPixels xuất hiện khi chạy WebGL phần mềm. Trung vị ở mức giây cho thấy thao tác chậm trong môi trường đo. Chưa tách được mức đóng góp của tải đồng thời. Các ca stress kiểm tra khả năng hoàn thành thao tác và trạng thái, không áp ngưỡng thời gian tùy ý.

### Phép đo riêng phần tính toán

Node v22.18.0, Intel(R) Core(TM) i7-8750H CPU @ 2.20GHz, cache 4.223 ô, ba lượt làm nóng rồi 30 lượt mỗi nhóm. Đo thời gian trôi qua theo thứ tự dưới đây. Chưa cô lập được tác động của lịch CPU và GC nên không dùng để so sánh tốc độ tương đối giữa chế độ. [Mã](../../output/qa/phase-1/core/bench.mjs) và [mẫu thô](../../output/qa/phase-1/core/bench.json).

| Phép đo | Trung vị ms | P95 ms | Cực đại ms |
| --- | --- | --- | --- |
| parse | 4.28 | 9.71 | 14.21 |
| score | 11.6 | 16.11 | 20.9 |
| industry | 11.26 | 13.68 | 19.33 |
| gap | 10.57 | 12.59 | 15.86 |
| similar | 11.36 | 14.01 | 17.39 |
| weight | 11.28 | 13.77 | 19.09 |
| polygon | 12.06 | 16.67 | 17.16 |

### Đường gọi AI và mạng

Thời gian provider theo từng câu với SSR và RPC fixture, gồm cả lần không tạo được kết quả mong muốn. Không tính thời gian thao tác giao diện.

| Câu | Giây | Bằng chứng |
| --- | --- | --- |
| 1 | 46.42 | [ai/live1.json](../../output/qa/phase-1/ai/live1.json) |
| 2 | 30.83 | [ai/live2.json](../../output/qa/phase-1/ai/live2.json) |
| 3 | 38.63 | [ai/live3.json](../../output/qa/phase-1/ai/live3.json) |
| 4 | 31.96 | [ai/live4.json](../../output/qa/phase-1/ai/live4.json) |
| 5 | 47.32 | [ai/live5.json](../../output/qa/phase-1/ai/live5.json) |
| 6 | 95.34 | [ai/live6.json](../../output/qa/phase-1/ai/live6.json) |
| 7 | 75.33 | [ai/live7.json](../../output/qa/phase-1/ai/live7.json) |
| 8 | 109.51 | [ai/live8.json](../../output/qa/phase-1/ai/live8.json) |
| 9 | 73.52 | [ai/live9.json](../../output/qa/phase-1/ai/live9.json) |
| 10 | 81.03 | [ai/live10.json](../../output/qa/phase-1/ai/live10.json) |
| 11 | 28.37 | [ai/live11.json](../../output/qa/phase-1/ai/live11.json) |
| 12 | 26.0 | [ai/live12.json](../../output/qa/phase-1/ai/live12.json) |

### Phân tách chi phí và nhận định

- Bốn truy vấn lưới Cloud riêng lẻ mất 1,147 / 0,339 / 0,263 / 0,192 giây trong SQL được đo tuần tự, gồm thời gian nhận dữ liệu. Truy vấn phường xã 0,280 giây. Khung POI dày chạm 2.000 điểm mất 4,040 giây. Không cộng các thời gian SQL để thay cho độ trễ UI chạy song song.
- Lần đo Node trong lúc máy chịu tải nặng cho trung vị xếp hạng 67,2 ms và đa giác 418,0 ms. [Mẫu có tải](../../output/qa/phase-1/core/bench-busy.json). Bảng trên dùng lần chạy lại khi tải nhẹ hơn. Cả hai dùng cùng bộ lưới cache. Không quy toàn bộ chi phí chờ khung hình cho tính điểm.
- Trong [chuỗi stress](../../output/qa/phase-1/ui/stress.json), chỉ tải bốn dải lưới một lần. Cần kiểm tra lại 30 lần gọi get_poi_stats theo thay đổi phạm vi trước khi quyết định tăng thời gian cache. Khi chuyển sang Tài chính trong lúc tải chậm có fetch bị hủy. Quay lại Vị trí sau khi chọn Giáo dục nhận 2.408 cơ sở cùng ngành. [Log](../../output/qa/phase-1/core/faults.json) cho thấy nhánh khôi phục, chưa xác minh hủy thực thi SQL phía Cloud.
- Các lần chạy khách ở dev, production và bản sạch không ghi nhận lỗi hydration trong log trình duyệt. Có cảnh báo hiệu năng WebGL ở máy kết xuất phần mềm. Không có phép đo render React riêng hay thử tải kéo dài.

## G. Chấm điểm theo khung 100

Điểm là đánh giá chuyên môn cho phần đã quan sát. Phần chưa kiểm chứng để trống, không cộng mặc định hoặc suy rộng theo tỷ lệ. Mỗi dòng phân bổ phần có thể chấm dựa trên phạm vi bằng chứng.

| Tiêu chí | Trọng số | Điểm trên phần đã chấm | Chưa chấm | Căn cứ |
|---|---:|---:|---:|---|
| Nghiệp vụ | 25 | 16/23 | 2 | Điểm, gap và RMS khớp. Sai tiền và hòa vốn. Thiếu đối chiếu kết quả kinh doanh thực |
| GIS và dữ liệu | 20 | 13/19 | 1 | Gộp dải và POI đúng. Sai biên, ngoài địa giới và kiểm tra dữ liệu hỏng. Chưa kiểm chứng độ phủ thực địa |
| WebGIS AI | 15 | 4/10 | 5 | MCP trực tiếp và SSE có bằng chứng. Bỏ công cụ xếp hạng. Thiếu luồng thật từ trình duyệt đến RLS |
| UI/UX | 10 | 7/9 | 1 | Tám kích thước và thao tác chạm. Lỗi nhãn, marker và chế độ chọn. Thiếu thiết bị thật và đo tiếp cận đầy đủ |
| Hiệu năng | 10 | 5/7 | 3 | Tái dùng lưới, hoàn thành stress. Chậm dưới tải đồng thời. Thiếu độ trễ người dùng thật và thử kéo dài |
| Ổn định | 10 | 5/7 | 3 | Khôi phục sau lỗi và mạng. Thiếu chỉ dẫn khi offline, chưa thử chuyển tài khoản thật |
| Chất lượng mã | 10 | 7/9 | 1 | Strict, tách phép tính, có test. Còn giả định dữ liệu và phụ thuộc đóng gói. Chưa kiểm chứng CI đích |
| **Tổng** | **100** | **57/84** | **16** | **57 điểm có bằng chứng trong khung 100. Chưa đủ điều kiện chốt điểm toàn hệ thống** |

## H. Kết luận và thứ tự khắc phục

**NOT READY.** Có thể tiếp tục thử nghiệm nội bộ có đối chiếu. Chưa dùng để quyết định đầu tư, ký thuê hoặc tự động đánh dấu cơ hội kinh doanh.

1. **Ưu tiên chặn kết quả sai**. Sửa FIN-B1 và FIN-B2, xác minh tiền đầu vào trước khi tính. Kiểm tra địa giới cho mẫu và ứng viên, bảo toàn tổng POI theo ngành theo GIS-01 và GIS-02. Chạy lại ca khớp đúng hòa vốn, P39 và dữ liệu thiếu khóa.
2. **Khôi phục luồng AI**. Xác minh công cụ thực sự được cung cấp cho host, lựa chọn công cụ và đối chiếu kết quả trước khi ghim. Chạy lại 12 câu với tài khoản thử có quyền, kiểm tra JWT, RLS, lịch sử và tọa độ. Xác nhận không có lệnh ngoài danh sách và không trùng ghim.
3. **Siết dữ liệu và trải nghiệm**. Tra mã và tâm H3 chuẩn, xử lý bản trùng mâu thuẫn, tách kiểm tra trọng số theo chế độ. Sửa trạng thái mạng, chọn điểm, nhãn chồng và dữ liệu thiếu của khảo sát bán kính.
4. **Kiểm tra phát hành**. Đưa đủ tệp nguồn vào thay đổi được duyệt, đối chiếu ba migration với nhóm vận hành, xác minh gói frontend có engine và tiến trình MCP. Chạy CI, đo lại trên máy riêng và thử luồng hai tài khoản trong môi trường được phép ghi. Chỉ đánh giá lại mức sẵn sàng sau khi đóng các P1 và kiểm chứng các luồng cốt lõi còn bị chặn.

Báo cáo là kết quả vòng đầu. Không có bản sửa sản phẩm, thay đổi lịch sử Git hay ghi dữ liệu kiểm thử lên Supabase Cloud. Thư mục output bị .gitignore loại trừ. Cần lưu kèm bằng chứng khi chuyển báo cáo sang môi trường khác.
