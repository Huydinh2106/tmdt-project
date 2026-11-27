# Xử lý GIS bằng Python

Tạo môi trường cho công việc phân tích hoặc nạp dữ liệu từ thư mục này.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install .
```

Trên macOS và Linux, dùng `.venv/bin/python -m pip install .`.

| Module khi triển khai | Trách nhiệm |
| --- | --- |
| `analytics/` | AHP, Huff, E2SFCA. Mỗi mô hình cần định nghĩa đầu vào, đơn vị, giả định và bộ kiểm thử riêng. |
| `etl/` | Kiểm tra nguồn và giấy phép, chuẩn hóa trường dữ liệu, kiểm định hình học và nạp vào Supabase. |
| `spatial/` | Chuyển CRS bằng PyProj, xử lý GeoPandas/Shapely, tính H3 và chuyển kết quả thành geometry. |

Lưu CRS nguồn và quy tắc chuyển đổi. Kiểm định với điểm đối chiếu trước khi nhập dữ liệu VN-2000. Dùng CRS phù hợp khi đo diện tích hoặc khoảng cách, đưa kết quả về EPSG:4326 để nạp. Đưa các chức năng tính toán vào batch trước. Khi khối lượng thực tế cần xử lý nền hoặc phục vụ trực tuyến, xác định hợp đồng của worker cùng module sử dụng kết quả.
