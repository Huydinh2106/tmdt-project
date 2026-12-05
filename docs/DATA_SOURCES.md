# Nguồn dữ liệu và giấy phép (v1)

Tài liệu này ghi nhận nguồn, thời kỳ hiệu lực, hệ quy chiếu và giấy phép của các bộ dữ liệu GIS dùng chung trong dự án theo quy tắc tại [AGENTS.md](../AGENTS.md) và [product-specification.md](product-specification.md).

## 1. Địa giới hành chính (`admin_regions`, `admin_units`, `admin_lineage`)

Tất cả hình học được chuẩn hóa về `EPSG:4326` (`MultiPolygon`, thứ tự kinh độ trước vĩ độ), kiểm định hợp lệ (`make_valid`) và đơn giản hóa bảo toàn topology trước khi nạp qua [admin_boundaries.py](../python-services/etl/admin_boundaries.py).

| Bộ dữ liệu | Phạm vi & thời kỳ | Nguồn gốc | Giấy phép |
| --- | --- | --- | --- |
| **Địa giới Việt Nam sau sáp nhập 2025** | 34 tỉnh/thành phố và 3.321 phường/xã/đặc khu (bao gồm Hoàng Sa, Trường Sa), 8 vùng hành chính · hiệu lực `[2025-07-01, ∞)` | `thanglequoc/vietnamese-provinces-database` (`v5.2.0`) tổng hợp theo Nghị quyết `202/2025/QH15` và Quyết định `19/2025/QĐ-TTg` | **MIT License** |
| **Địa giới Việt Nam trước sáp nhập 2025** | 63 tỉnh/thành phố · hiệu lực `[2020-01-01, 2025-07-01)` (hợp nhất hình học Côn Đảo vào tỉnh Bà Rịa - Vũng Tàu mã `77`) | `geoBoundaries` VNM ADM1 (`gbOpen`) đối chiếu mã GSO 63 tỉnh | **Public Domain** |
| **Lịch sử biến động địa giới (`admin_lineage`)** | 63 ánh xạ chuyển tiếp cấp tỉnh (52 tỉnh sáp nhập thành 23 tỉnh mới, 10 tỉnh giữ nguyên, Thừa Thiên Huế chuyển thành Thành phố Huế) · hiệu lực `2025-07-01` | Nghị quyết `202/2025/QH15` của Quốc hội khóa XV (thông qua 12/06/2025, hiệu lực 01/07/2025) | Văn bản quy phạm pháp luật công khai |

## 2. Bản đồ nền (`WeMap`, vệ tinh `Esri World Imagery` và nền dự phòng)

| Thành phần | Phạm vi | Nguồn gốc | Giấy phép / Ghi chú |
| --- | --- | --- | --- |
| **Bản đồ nền chuẩn (Vector)** | Toàn Việt Nam (`[[101.7, 7.0], [118.4, 24.0]]`) | WeMap Vector Style v2 & OpenStreetMap (proxy qua `/api/wemap/`) | Theo token `WEMAP_WEB_TOKEN` và điều khoản © WeMap, © OpenStreetMap |
| **Lớp ảnh vệ tinh độ nét cao** | Toàn Việt Nam (tới zoom gốc 18, overzoom 20) | Esri World Imagery (`server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`, nguồn Maxar / Earthstar Geographics) | Phục vụ hiển thị nền trực quan cho demo học thuật (không tải hàng loạt/số hóa); hiển thị attribution © Esri, Maxar · có thể nâng cấp sang ArcGIS Location Platform API Key khi triển khai thương mại |
| **Nền dự phòng offline** | Đường bờ biển & ranh giới đất liền (`frontend/public/maps/nam-bo.geojson`) | Natural Earth 1:10m v5.1.2 | **Public Domain** |

## 3. Các lớp đang chờ nguồn từ thành viên phụ trách (v1)

- **Dân số và thu nhập (`demographics_timeseries`):** Người 2 xác nhận nguồn & nạp theo `admin_units.id`.
- **Điểm quan tâm (`pois`):** Người 3 xác nhận nguồn & nạp theo `(source, external_id)`.
- **Lưới thị trường H3 (`h3_market_grid`):** Minh (Người 4) phối hợp Người 3 chốt chỉ số khởi đầu & nạp ô H3 đã xác thực.
