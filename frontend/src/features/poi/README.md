# Module Điểm quan tâm · POI (Người 3 · `POI-01`–`POI-04`)

Tiến độ, quyết định và lệnh thường dùng: [docs/guides/03-the-poi-fnb-tien-do.md](../../../../docs/guides/03-the-poi-fnb-tien-do.md).

## Phạm vi sở hữu
- Chỉ sửa trong `frontend/src/features/poi/`, migration mới, test pgTAP mới và ETL `python-services/etl/pois_fnb_wemap.py`.
- Giữ nguyên giao diện chung (`map-workspace.tsx`, `map-canvas.tsx`, `detail-drawer.tsx`, `map-workspace.css`, `globals.css`) và giao diện của các module khác.
- Style riêng của POI đặt trong `poi.module.css`. Các class dùng chung `gis-*` chỉ được dùng lại, không được sửa.

## File
| File | Vai trò |
| --- | --- |
| `poi-panel.tsx` | Tab POI bên trái: ô tìm theo tên, nhóm kèm số lượng, chế độ phạm vi, bật/tắt lớp. Tab con **Danh sách** phân trang 20 dòng, có nút "Xem thêm"; bấm một dòng để đưa bản đồ tới điểm và mở chi tiết. Tab con **Thống kê** có KPI số địa điểm và mật độ/km², cơ cấu theo nhóm (bấm để lọc) và top 10 phường/xã. |
| `poi-detail.tsx` | Phần chi tiết trong `DetailDrawer`: nhóm, địa chỉ, địa bàn, ngày cập nhật, số địa điểm trong bán kính 500 m và số cùng nhóm |
| `repository.ts` | Gọi RPC `search_pois`, `get_poi_stats`, `get_poi_detail` và kiểm tra kiểu dữ liệu trả về |
| `types.ts` | Kiểu dữ liệu của module |
| `poi.module.css` | Thanh biểu đồ và bố cục nhỏ riêng của POI |

## Phạm vi dữ liệu
- Có địa bàn đang chọn và `scope` khác `viewport`: dùng `p_admin_unit_id`. Phạm vi gồm cả đơn vị con, và các điểm chưa gắn phường được bắt bằng `ST_Intersects`.
- Ngược lại: dùng khung nhìn bản đồ.
  - **Danh sách:** giữ nguyên khu vực đã tìm khi người dùng kéo bản đồ hoặc bấm vào một kết quả. Nút **Tìm trong khung nhìn này** sẽ lấy lại khung nhìn hiện tại. Khi đổi bộ lọc, danh sách cũng tự lấy khung nhìn hiện tại.
  - **Thống kê:** luôn theo khung nhìn hiện tại, giống lớp bản đồ.
- Bản đồ chỉ vẽ tối đa 250 điểm mỗi lần. Khi phạm vi có nhiều hơn 250 điểm, tab POI báo rõ điều này; danh sách và thống kê vẫn đếm đủ.
- Khi không có kết quả, tab POI hiện nút bỏ từ khóa, chọn lại tất cả nhóm và đổi phạm vi.
- Giao diện chỉ đọc dữ liệu từ CSDL và không bao giờ gọi API tìm kiếm của WeMap.
