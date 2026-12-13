# Kịch bản khảo sát mặt bằng (Thế)

Lưu các điểm khảo sát bán kính (đơn vòng hoặc đa vành đai 2–4 vành) vào danh sách riêng của từng tài khoản, mở lại, đổi tên, xoá và so sánh 2–3 vị trí cạnh nhau (dân cư, thu nhập, mật độ POI).

Tiến độ và quyết định: [docs/guides/03-the-kich-ban-mat-bang-tien-do.md](../../../../docs/guides/03-the-kich-ban-mat-bang-tien-do.md).

## File

| File | Vai trò |
| --- | --- |
| `types.ts` | Kiểu dữ liệu và giới hạn (50 kịch bản/tài khoản, so sánh 2–3 vị trí, tối đa 4 vành) |
| `repository.ts` | Đọc/ghi bảng `site_survey_scenarios` (RLS theo chủ sở hữu), tính lại số liệu một vị trí trên bộ vành chung bằng `analyze_buffer_zone` / `analyze_multi_ring_buffer` |
| `compare.ts` | Quy tắc so sánh khi trộn đơn vòng và đa vành đai: bộ vành chung, cách tính mặc định, nhóm POI, đánh dấu ★ |
| `format.ts` | Định dạng số, mô tả cấu hình vành, dựng bản nháp kịch bản từ trạng thái tab Bán kính |
| `store.ts` | Zustand: các vị trí đang chọn, cài đặt bảng so sánh, trạng thái cửa sổ (mở/thu nhỏ/đóng) |
| `use-site-scenarios.ts` | TanStack Query: danh sách và các thao tác lưu/cập nhật/xoá |
| `scenario-save.tsx` | Nút 🔖 trên thanh tâm khảo sát và ô lưu/cập nhật kịch bản |
| `scenario-list.tsx` | Thẻ "Kịch bản đã lưu": tìm, sắp xếp, chọn để so sánh, mở lại, đổi tên, xoá |
| `scenario-compare-dialog.tsx` | Cửa sổ so sánh: ① tổng quan theo vành, ② chi tiết từng vành, nút hỏi WebGIS AI |
| `site-scenarios.module.css` | Style riêng của module |

## Điểm gắn vào tab Bán kính (`features/buffer/buffer-panel.tsx`)

Thế đã duyệt các điểm chèn này (2026-12-12); logic nằm trong module này:

1. `<ScenarioSaveButton>` trong hàng công cụ của thanh tâm khảo sát và `<ScenarioSaveForm>` ngay bên dưới.
2. `<SavedScenariosCard>` ở trang trống (chưa chấm điểm) và cuối phần kết quả.
3. `handleOpenSavedScenario`: mở lại đúng tâm, chế độ, các vành, nhóm POI và cách xem Từng vành/Cộng dồn.

## Quy tắc so sánh

- Số liệu được **tính lại theo dữ liệu hiện tại** cho mọi vị trí trên **cùng một bộ vành**. `summary` đã lưu chỉ để xem nhanh trong danh sách.
- Bộ vành mặc định: cấu hình giống nhau thì giữ nguyên; khác nhau thì gộp mọi bán kính đã lưu, tối đa 4 (ưu tiên bán kính nhiều vị trí cùng có, rồi bán kính nhỏ). Mặc định **mỗi cột chỉ tính vành mà vị trí đó đã lưu** (một đơn vòng 1 km chỉ có 1 ô, các vành khác hiện "—"); bật công tắc "Tính thêm vành còn thiếu" để tính bổ sung, ô tính thêm ghi "¹".
- Cửa sổ so sánh được portal vào `.gis-workspace` (không phải `body`) để dùng chung token giao diện `--gis-*` của bản đồ.
- Cách tính mặc định: **Cộng dồn** khi có vị trí đơn vòng (một đơn vòng vốn là 0–R); toàn đa vành đai thì theo cách xem của vị trí đầu tiên.
- Nhóm POI: các vị trí cùng nhóm lọc thì giữ nhóm đó, khác nhau thì so trên tất cả ngành.
- ★ chỉ đánh dấu giá trị cao nhất, không kết luận tốt hay xấu.
