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

## 3. Nhân khẩu học và thu nhập (`demographics_timeseries`)

| Bộ dữ liệu | Phạm vi & thời kỳ | Nguồn gốc | Giấy phép / Ghi chú |
| --- | --- | --- | --- |
| **Snapshot nền toàn quốc (`demographics-snapshot-v1`)** | 63 tỉnh trước 07/2025 (`2020–2024`: dân số, thu nhập; `2024`: số hộ) & 34 tỉnh + 3.321 xã từ 07/2025 (`2025-07-01`: quy mô dân số đề án) | Cục Thống kê (*Niên giám Thống kê 2025*, *Tư liệu KT-XH 63 tỉnh, TP 2020–2024*, *Điều tra dân số giữa kỳ 01/04/2024*) & *Địa Chỉ Việt* (`xa.csv`) qua [demographics_snapshot.py](../python-services/etl/demographics_snapshot.py) | Ấn phẩm công bố chính thức Cục Thống kê (ghi rõ nguồn); `xa.csv` theo **CC BY 4.0** |
| **Chuỗi chuẩn hóa cấp Thành phố Hà Nội (`2020–2025`)** | 2 phiên bản Thành phố Hà Nội (`01`): đủ 6 kỳ liên tiếp `2020..2025` cho **Dân số**, **Số hộ** và **Thu nhập bình quân/người/tháng** | Cục Thống kê (*Tư liệu KT-XH 63 tỉnh, TP 2020–2024*, *Điều tra giữa kỳ 2024 Biểu 3*, *VHLSS 2025*) & Nghị quyết `1656/NQ-UBTVQH15` qua [demographics_hanoi.py](../python-services/etl/demographics_hanoi.py) | Ấn phẩm thống kê chính thức; nối chuỗi 1–1 qua `admin_lineage` tại mốc `2025-07-01` |
| **Chuỗi dân số không gian 126 Phường/Xã Hà Nội (`2020–2025`)** | 126 phường/xã Hà Nội (`51 phường, 75 xã`) · 6 kỳ năm `2020..2025` | **WorldPop Global 2015–2030 (`R2025A`, Constrained UN-Adjusted)** tích phân diện tích theo `MultiPolygon` phường/xã 2025 | **CC BY 4.0** (WorldPop, University of Southampton) |
| **Chuỗi ước lượng hiệu chuẩn SAE 126 Phường/Xã Hà Nội (`2020–2025`)** | 126 phường/xã Hà Nội · 6 kỳ `2020..2025` đủ **Dân số, Số hộ, Thu nhập bình quân** | Mô hình ước lượng khu vực nhỏ (Calibrated SAE) kết hợp Nghị quyết `1656/NQ-UBTVQH15`, tốc độ tăng trưởng WorldPop R2025A và raking khớp 100% tổng/bình quân gia quyền TP. Hà Nội của Cục Thống kê | Ghi nhãn `source` riêng biệt là mô hình ước lượng hiệu chuẩn để phân biệt với thống kê trực tiếp |

## 4. Các lớp khác trong phạm vi v1

- **Điểm quan tâm (`pois`):** F&B Hà Nội từ WeMap qua [pois_fnb_wemap.py](../python-services/etl/pois_fnb_wemap.py).
- **Lưới thị trường H3 (`h3_market_grid`):** Tổng hợp mật độ POI đa độ phân giải qua [h3_market_grid.py](../python-services/etl/h3_market_grid.py).
