# Nguồn dữ liệu và giấy phép (v1)

Tài liệu này ghi nhận nguồn, thời kỳ hiệu lực, hệ quy chiếu và giấy phép của các bộ dữ liệu GIS dùng chung trong dự án theo quy tắc tại [AGENTS.md](../AGENTS.md) và [product-specification.md](product-specification.md).

Phạm vi nghiên cứu là Hà Nội (mã `01`). Dự án giữ bộ địa giới, quan hệ biến động và dân số nền toàn quốc. Từ ngày 20/12/2026, các lớp POI, lưới H3 và chuỗi WorldPop/SAE chuyên sâu chỉ còn dữ liệu của Hà Nội.

## 1. Địa giới hành chính (`admin_regions`, `admin_units`, `admin_lineage`)

Tệp [hanoi-boundary.json](../mcp-server/src/hanoi-boundary.json) chứa mảng tọa độ MultiPolygon của Hà Nội theo bộ sau sáp nhập 2025 (MIT, nguồn bên dưới). Frontend và WebGIS AI dùng chung đường biên để kiểm tra điểm mẫu, tâm ô và ghim. Khi thay kỳ địa giới, trích lại trường `coordinates` của `extensions.st_asgeojson(geom, 12)::json` từ `public.admin_units` trên Cloud. Bản hiện tại dùng `level = 'province'`, `id = 'bfbb83d3-4861-5483-b844-2f49b301b48b'` và `valid_during @> date '2025-07-01'`. Sau khi cập nhật, chạy kiểm thử GIS và biên dịch lại cả hai ứng dụng.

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

### Đường giao thông Hà Nội

Nguồn © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), bản trích [Geofabrik Việt Nam](https://download.geofabrik.de/asia/vietnam.html) có mốc đồng bộ `2026-12-12T21:21:21Z`. Ranh giới cắt theo mã 01 và 126 phường, xã từ bộ địa giới 2025 ở mục 1. Dữ liệu mô tả mạng đường, không phản ánh lưu lượng hay ùn tắc theo thời gian thực.

| Nhóm hiển thị | Giá trị `highway` trong nguồn | Từ mức thu phóng |
| --- | --- | --- |
| Trục chính | motorway, trunk, primary | 5 |
| Liên khu vực | secondary, tertiary | 10 |
| Nội bộ | unclassified, residential, living_street, service | 12 |

Các nhánh nối `*_link` thuộc cùng nhóm với đường tương ứng. Loại vùng `area=yes`. Nhóm hiển thị dùng để đọc bản đồ, không phải phân cấp đường theo pháp luật. Khoảng cách đo trên hình học gốc sau khi cắt, chiếu UTM 48N (EPSG:32648). Hai chiều vẽ riêng được tính riêng. Tổng toàn thành phố tính trực tiếp trên địa giới thành phố để tránh cộng trùng đường dọc ranh giới phường, xã.

Tái tạo bằng `.venv/Scripts/python -m etl.hanoi_roads` trong `python-services/` với tệp `.cache/osm/vietnam-latest.osm.pbf` cùng kỳ và dữ liệu địa giới đã lưu. [ETL](../python-services/etl/hanoi_roads.py) xuất đồng thời [ô vector](../frontend/public/maps/hanoi-roads/) và [chiều dài theo mã địa bàn](../mcp-server/src/hanoi-roads.json). Chạy lại `npm run build` trong `mcp-server/` khi thay đổi dữ liệu.

## 3. Nhân khẩu học và thu nhập (`demographics_timeseries`)

| Bộ dữ liệu | Phạm vi & thời kỳ | Nguồn gốc | Giấy phép / Ghi chú |
| --- | --- | --- | --- |
| **Snapshot nền toàn quốc (`demographics-snapshot-v1`)** | 63 tỉnh trước 07/2025 (`2020–2024`: dân số, thu nhập; `2024`: số hộ) & 34 tỉnh + 3.321 xã từ 07/2025 (`2025-07-01`: quy mô dân số đề án) | Cục Thống kê (*Niên giám Thống kê 2025*, *Tư liệu KT-XH 63 tỉnh, TP 2020–2024*, *Điều tra dân số giữa kỳ 01/04/2024*) & *Địa Chỉ Việt* (`xa.csv`) qua [demographics_snapshot.py](../python-services/etl/demographics_snapshot.py) | Ấn phẩm công bố chính thức Cục Thống kê (ghi rõ nguồn); `xa.csv` theo **CC BY 4.0** |
| **Chuỗi chuẩn hóa cấp Thành phố Hà Nội (`2020–2025`)** | 2 phiên bản Thành phố Hà Nội (`01`): đủ 6 kỳ liên tiếp `2020..2025` cho **Dân số**, **Số hộ** và **Thu nhập bình quân/người/tháng** | Cục Thống kê (*Tư liệu KT-XH 63 tỉnh, TP 2020–2024*, *Điều tra giữa kỳ 2024 Biểu 3*, *VHLSS 2025*) & Nghị quyết `1656/NQ-UBTVQH15` qua [demographics_hanoi.py](../python-services/etl/demographics_hanoi.py) | Ấn phẩm thống kê chính thức; nối chuỗi 1–1 qua `admin_lineage` tại mốc `2025-07-01` |
| **Chuỗi dân số không gian 126 Phường/Xã Hà Nội (`2020–2025`)** | 126 phường/xã Hà Nội (`51 phường, 75 xã`) · 6 kỳ năm `2020..2025` | **WorldPop Global 2015–2030 (`R2025A`, Constrained UN-Adjusted)** tích phân diện tích theo `MultiPolygon` phường/xã 2025 | **CC BY 4.0** (WorldPop, University of Southampton) |
| **Chuỗi ước lượng hiệu chuẩn SAE 126 Phường/Xã Hà Nội (`2020–2025`)** | 126 phường/xã Hà Nội · 6 kỳ `2020..2025` đủ **Dân số, Số hộ, Thu nhập bình quân** | Mô hình ước lượng khu vực nhỏ (Calibrated SAE) kết hợp Nghị quyết `1656/NQ-UBTVQH15`, tốc độ tăng trưởng WorldPop R2025A và raking khớp 100% tổng/bình quân gia quyền TP. Hà Nội của Cục Thống kê | Ghi nhãn `source` riêng biệt là mô hình ước lượng hiệu chuẩn để phân biệt với thống kê trực tiếp |

## 4. Điểm quan tâm đa ngành (`pois`) & Lưới thị trường H3 gọn nhẹ (`h3_market_grid`)

| Bộ dữ liệu | Phạm vi & cấu trúc | Nguồn gốc | Giấy phép / Ghi chú |
| --- | --- | --- | --- |
| **POI F&B Hà Nội (`source = 'wemap'`)** | 73.805 cơ sở F&B (8 nhóm) phủ 126/126 phường/xã Hà Nội · kỳ `2026-12-06` | WeMap `geocode-1/nearby` (nền OpenStreetMap) qua [pois_fnb_wemap.py](../python-services/etl/pois_fnb_wemap.py) | © WeMap · Data © OpenStreetMap contributors, **ODbL 1.0** |
| **POI đa ngành Hà Nội (`source = 'osm_geofabrik'`)** | 17.541 POI thuộc 5 ngành bổ sung (`retail`, `health`, `finance`, `education`, `anchor`) sau đối chiếu với WeMap | [Geofabrik Việt Nam](https://download.geofabrik.de/asia/vietnam.html), mốc đồng bộ `2026-12-12T21:21:21Z`, qua [pois_osm_geofabrik.py](../python-services/etl/pois_osm_geofabrik.py) và [taxonomy.py](../python-services/etl/taxonomy.py) | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| **Lưới thị trường H3 đa chỉ số (`source = 'webgis_h3_v2'`)** | 28.569 ô tại Hà Nội, cấp 6–10, kỳ `2026-12-13`. Mỗi ô có nhiều chỉ số (`poiCount`, `sectors: { fnb, retail, health, finance, education, anchor }`, `populationEst` từ WorldPop R2025A, `incomeEst` từ SAE phường/xã). Các ô có giá trị `0` phủ ranh giới Hà Nội ở **Cấp 7–8** theo `H3-04` | Tổng hợp từ `public.pois`, WorldPop R2025A (`CC BY 4.0`) và thu nhập SAE qua [h3_market_grid.py](../python-services/etl/h3_market_grid.py) | ODbL 1.0 (POI) · CC BY 4.0 (WorldPop / `xa.csv`) · Cục Thống kê |

Ngày 22/12/2026, [đợt bổ sung đầu tiên](../python-services/etl/enrich_pois.py) thêm **2.845 điểm tại 122 phường, xã**, đưa danh mục từ 29 lên **82 nhóm** trong 6 ngành. Gồm 1.604 điểm dịch vụ, giao thông, văn hóa và tiện ích (`anchor`), 1.002 điểm bán lẻ và dịch vụ tiêu dùng, 212 điểm giáo dục và nghiên cứu, 22 điểm sức khỏe và 5 điểm tài chính. Trong số điểm mới, 1.157 có địa chỉ, 644 có thương hiệu hoặc đơn vị vận hành và 254 có giờ mở cửa.

Hai đợt bổ sung chỉ lấy đối tượng có tên và thẻ ngành phù hợp (`attributes.osm_tag`), giữ mã OSM và ngày nguồn (`as_of`). Với vùng, dùng điểm nằm trong đa giác, không suy ra cổng vào. Điểm phải thuộc đúng một phường, xã theo địa giới công bố. Loại trùng mã OSM hoặc tên chuẩn hóa trong 60 m, ưu tiên node. Ngưỡng này có thể gộp các chi nhánh gần nhau. Mức độ đầy đủ và thông tin hoạt động phụ thuộc người đóng góp. Không dùng số điểm thay cho số doanh nghiệp đang hoạt động.

Đợt mở rộng tiếp theo bổ sung **5.126 POI** trên cả 126 phường, xã. Trong đó có 4.784 điểm dân cư, dịch vụ và tiện ích, 260 điểm bán lẻ, 71 điểm giáo dục và 11 điểm sức khỏe. [Quy tắc phân nhóm](../python-services/etl/site_tags.py) còn tách các nhóm cũ theo thẻ nguồn, chẳng hạn mầm non, phòng tập thể hình và sân pickleball. Chung cư, khu dân cư, cơ sở công cộng và di tích là địa điểm tham chiếu. Khi đo cạnh tranh, cần lọc đúng nhóm kinh doanh.

Sau khi tách 968 điểm giao thông khỏi danh mục trước đợt mở rộng, Cloud có **91.346 POI thuộc 219 nhóm**, trong đó 91.314 điểm gắn được với 126 phường, xã. Thống kê theo địa bàn chỉ tính các điểm đã gắn mã. Cả 5 cấp H3 tính cả 32 điểm cũ có tọa độ nhưng chưa khớp ranh giới phường, xã. Lưới giữ kỳ 13/12/2026 vì đợt bổ sung dùng cùng bản trích.

### Điểm giao thông Hà Nội

Lớp **Điểm giao thông** có **5.892 điểm thuộc 18 loại** trên 126 phường, xã. Lớp đường thể hiện mạng lưới tuyến riêng. Bảng `public.hanoi_transport_points` và RPC `get_hanoi_transport` dùng [Geofabrik Việt Nam](https://download.geofabrik.de/asia/vietnam.html) lúc `2026-12-12T21:21:21Z`, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Tọa độ EPSG:4326 theo thứ tự kinh độ, vĩ độ.

| Loại | Số điểm |
|---|---:|
| Điểm dừng xe buýt | 4.897 |
| Trạm xăng, trạm sạc xe điện, tủ đổi pin | 309, 225, 138 |
| Cho thuê xe đạp, bãi đỗ xe, đăng kiểm xe | 92, 73, 26 |
| Lối vào ga metro, ga metro, ga đường sắt, ga cáp treo | 41, 20, 22, 2 |
| Bến xe, điểm đón taxi | 17, 2 |
| Bến phà, cảng, bến du thuyền | 15, 6, 2 |
| Nhà ga hàng không, sân bay | 4, 1 |

[Trình trích xuất](../python-services/etl/hanoi_transport.py) chỉ công bố điểm có tên thuộc đúng một phường, xã. Loại các điểm có dấu hiệu đang quy hoạch, thi công, ngừng hoạt động hoặc hạn chế tiếp cận. Ưu tiên bản ghi cũ. Khi trùng loại, tên chuẩn hóa và mã điểm, loại ứng viên mới trong 4 m cho xe buýt và 60 m cho các loại khác. Hai chiều xe buýt có thể có hai điểm dừng. Ga và lối vào ga được tính riêng. Các điểm này không cộng vào POI hoặc H3. Không suy ra lịch chạy, lưu lượng hay tình trạng khai thác từ dữ liệu vị trí.

## 5. Địa điểm doanh nghiệp Hà Nội

[Tệp GeoJSON](../frontend/public/maps/hanoi-enterprises.geojson) có **604 địa điểm tại 84/126 phường, xã**, trích từ [Geofabrik Việt Nam](https://download.geofabrik.de/asia/vietnam/) lúc `2026-12-12T21:21:21Z`. Dữ liệu phái sinh © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Mỗi `id` là tham chiếu đối tượng nguồn, ví dụ `node/11773132251`. Địa giới dùng bộ 2025 tại mục 1. Tọa độ EPSG:4326 theo thứ tự kinh độ, vĩ độ.

| Chỉ tiêu | Số địa điểm |
| --- | ---: |
| Văn phòng | 364 |
| Sản xuất và kho vận | 116 |
| Cơ sở doanh nghiệp khác | 124 |
| Điểm gốc trên bản đồ | 311 |
| Điểm đại diện bên trong khuôn viên | 293 |
| Có thông tin địa chỉ từ nguồn, có thể thiếu số nhà hoặc dùng địa danh cũ | 370 |

[Quy trình trích xuất](../python-services/etl/hanoi_enterprises.py) chọn điểm và vùng có tên theo nhóm thẻ văn phòng hoặc dấu hiệu doanh nghiệp trong tên. Loại điểm dừng xe, khu tập thể, cơ quan và các nhãn không rõ nghĩa. Giữ điểm nằm trong Hà Nội và đúng một phường, xã. Gộp tên trùng sau chuẩn hóa trong 120 m, ưu tiên điểm gốc và kiểm tra thêm các biến thể tên gần nhau. Ngưỡng này có thể gộp các cơ sở cùng tên ở gần nhau. Vị trí khuôn viên không xác định cổng vào.

Kết quả phản ánh độ phủ dữ liệu bản đồ. Một công ty có thể có nhiều địa điểm. Không dùng để xác minh pháp nhân, mã số thuế, trụ sở đăng ký hay tình trạng hoạt động. Không suy ra 42 phường, xã còn lại không có doanh nghiệp. Lớp tách khỏi thống kê POI và H3 để tránh đếm trùng.

Chạy `.venv/Scripts/python -m etl.hanoi_enterprises` trong `python-services/` với tệp `.cache/osm/vietnam-latest.osm.pbf` cùng kỳ và ranh giới ở mục 1 để tạo lại GeoJSON, `output/doanh-nghiep-ha-noi.csv` và SQL nạp dữ liệu. Tùy chọn `--sql-only` tạo lại SQL từ chính GeoJSON trong Git, không cần tệp PBF. Các lệnh này không ghi lên Cloud.
