# Xử lý GIS và ETL bằng Python

Tạo môi trường ảo từ thư mục `python-services/`:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install .
```

Trên macOS và Linux, dùng `.venv/bin/python -m pip install .`.

| Module | Trách nhiệm |
| --- | --- |
| `etl/admin_boundaries.py` | Tải, chuẩn hóa EPSG:4326, kiểm định hình học và nạp địa giới hành chính Việt Nam (8 vùng, 63 tỉnh trước 07/2025, 34 tỉnh + 3.321 xã từ 07/2025 và quan hệ biến động `admin_lineage`) vào PostGIS/Supabase. |
| `analytics/` | Dự phòng mở rộng AHP, Huff, E2SFCA ở giai đoạn sau v1. |
| `spatial/` | Dự phòng các phép biến đổi CRS, xử lý GeoPandas/Shapely và H3 offline. |

## Chạy ETL địa giới hành chính

```powershell
# 1) Kiểm định tải & chuẩn hóa dữ liệu (chưa ghi DB)
.\.venv\Scripts\python -m etl.admin_boundaries --dry-run

# 2) Nạp vào Supabase local
.\.venv\Scripts\python -m etl.admin_boundaries --dsn "postgresql://postgres:postgres@127.0.0.1:54322/postgres"

# 3) Nạp vào Supabase Cloud dùng chung (chỉ chạy sau khi nhóm duyệt, đặt DATABASE_URL trong biến môi trường)
.\.venv\Scripts\python -m etl.admin_boundaries
```

Các tệp nguồn tải về được lưu tạm trong `python-services/.cache/` (đã nằm trong `.gitignore`). Script dùng UUID xác định theo `(level, code, valid_during)` nên chạy lại là idempotent và giữ nguyên `admin_units.id` cho các bảng phụ thuộc (`demographics_timeseries`, `pois`). Xem chi tiết nguồn và giấy phép tại [DATA_SOURCES.md](../docs/DATA_SOURCES.md).
