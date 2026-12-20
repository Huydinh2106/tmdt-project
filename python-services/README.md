# Xử lý GIS và ETL bằng Python

Tạo môi trường ảo từ thư mục `python-services/`:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install .
```

Trên macOS và Linux, dùng `.venv/bin/python -m pip install .`.

| Module | Trách nhiệm |
| --- | --- |
| `etl/taxonomy.py` | Phạm vi Hà Nội (`01`), 6 ngành kinh doanh (`fnb`, `retail`, `health`, `finance`, `education`, `anchor`), bộ phân loại tag OSM chuẩn và tải địa giới 2025. |
| `etl/admin_boundaries.py` | Tải, chuẩn hóa EPSG:4326, kiểm định hình học và nạp địa giới hành chính Việt Nam (8 vùng, 63 tỉnh trước 07/2025, 34 tỉnh + 3.321 xã từ 07/2025 và quan hệ biến động `admin_lineage`) vào PostGIS/Supabase. |
| `etl/demographics_hanoi.py` | Tải & cắt WorldPop R2025A (2020–2025) và hiệu chuẩn chuỗi nhân khẩu/thu nhập SAE cấp phường/xã cho 126 phường, xã Hà Nội. |
| `etl/pois_osm_geofabrik.py` & `etl/pois_fnb_wemap.py` | Trích xuất POI đa ngành offline từ `vietnam-latest.osm.pbf` (Geofabrik, 0 lượt gọi API) kết hợp đối chiếu/chống trùng với tập F&B WeMap Hà Nội. |
| `etl/h3_market_grid.py` | Xây dựng lưới thị trường H3 gọn nhẹ **Cấp 6–10 đa chỉ số** (`poiCount`, `sectors`, `populationEst`, `incomeEst`) kèm phủ ô giá trị `0` ở Cấp 7–8 cho Hà Nội. |
| `analytics/` | Dự phòng mở rộng AHP, Huff, E2SFCA ở giai đoạn sau v1. |
| `spatial/` | Dự phòng các phép biến đổi CRS, xử lý GeoPandas/Shapely và H3 offline. |

## Dữ liệu phân tích Hà Nội

Hai lệnh POI OSM và H3 chỉ nhận mã `01`. Lệnh `--from-db` đọc đầy đủ POI WeMap và OSM đã khử trùng. Khi dùng `--from-files`, kết quả chỉ bao gồm những tệp hiện có trong cache. Địa giới và dữ liệu dân số nền toàn quốc do các lệnh riêng quản lý.

```powershell
# 1) Trích xuất POI đa ngành từ Geofabrik OSM PBF (offline sau lần tải đầu, mặc định giữ nguyên F&B WeMap Hà Nội)
.\.venv\Scripts\python -m etl.pois_osm_geofabrik

# 2) Dựng chuỗi WorldPop + SAE cho Hà Nội
.\.venv\Scripts\python -m etl.demographics_hanoi --dry-run

# 3) Kiểm định lưới H3 gọn nhẹ Cấp 6–10 đa chỉ số + phủ ô 0 Cấp 7–8 (chưa ghi DB)
.\.venv\Scripts\python -m etl.h3_market_grid --from-db --offline

# 4) Khi đã duyệt diff & sẵn sàng nạp lên Supabase Cloud (đặt DATABASE_URL trong python-services/.env):
.\.venv\Scripts\python -m etl.demographics_hanoi --load
.\.venv\Scripts\python -m etl.pois_osm_geofabrik --from-file --load
.\.venv\Scripts\python -m etl.h3_market_grid --from-db --load
```

## Chạy ETL địa giới hành chính

Backend dự án dùng **100% Supabase Cloud** (`tmdt-project` · `ttimfsuhvwvojklwrtbm`), không cần chạy Supabase local:

```powershell
# 1) Kiểm định tải & chuẩn hóa dữ liệu (chưa ghi DB)
.\.venv\Scripts\python -m etl.admin_boundaries --dry-run

# 2) Nạp vào Supabase Cloud dùng chung (chỉ chạy sau khi nhóm duyệt, đặt DATABASE_URL trong biến môi trường hoặc truyền --dsn)
.\.venv\Scripts\python -m etl.admin_boundaries
```

Các tệp nguồn tải về được lưu tạm trong `python-services/.cache/` (đã nằm trong `.gitignore`). Script dùng UUID xác định theo `(level, code, valid_during)` nên chạy lại là idempotent và giữ nguyên `admin_units.id` cho các bảng phụ thuộc (`demographics_timeseries`, `pois`). Xem chi tiết nguồn và giấy phép tại [DATA_SOURCES.md](../docs/DATA_SOURCES.md).
