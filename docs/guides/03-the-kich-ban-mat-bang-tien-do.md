# Tiến độ: Lưu & so sánh kịch bản khảo sát mặt bằng (Thế)

> **Quy tắc cho mọi phiên làm việc:** đọc file này trước khi lên kế hoạch hay sửa code của tính năng này. Khi kế hoạch, quyết định hoặc trạng thái thay đổi, cập nhật file này trong cùng lượt thay đổi.

Tài liệu đọc kèm: [AGENTS.md](../../AGENTS.md), [WEBGIS_AI_INTEGRATION.md](../WEBGIS_AI_INTEGRATION.md), [03-the-poi-fnb-tien-do.md](03-the-poi-fnb-tien-do.md) (quy tắc giao diện chung của Thế).

## 1. Yêu cầu

| Công việc | Mô tả | Kết quả phải đạt |
| --- | --- | --- |
| Lưu & so sánh kịch bản khảo sát mặt bằng | Lưu các điểm khảo sát bán kính vào danh sách kịch bản cá nhân và mở bảng so sánh trực tiếp dân cư, thu nhập, mật độ POI giữa 2–3 vị trí | Lưu, mở lại, xoá và đặt bảng so sánh 2–3 vị trí mặt bằng cạnh nhau trên giao diện; dữ liệu lưu riêng theo từng tài khoản |

Tab Bán kính có 2 chế độ: **đơn vòng** (một bán kính 200 m – 10 km) và **đa vành đai** (2–4 vành trong 500 m · 1 km · 3 km · 5 km, xem Từng vành hoặc Cộng dồn).

## 2. Quyết định đã chốt (2026-12-12)

| Quyết định |
| --- |
| Không dùng bảng `sdss_scenarios` (cột `model` chỉ nhận `ahp/huff/e2sfca/isochrone`, không có toạ độ). Tạo bảng mới `site_survey_scenarios`. |
| Kịch bản lưu đủ chế độ (`single`/`multi`), danh sách vành, cách xem vành, nhóm POI, mốc địa giới và số liệu xem nhanh lúc lưu. |
| **Cho phép so sánh lẫn đơn vòng và đa vành đai.** Số liệu tính lại theo dữ liệu hiện tại trên cùng một bộ vành; mặc định gộp các bán kính đã lưu, tối đa 4 (ưu tiên bán kính nhiều vị trí cùng có, rồi bán kính nhỏ); mặc định **Cộng dồn** khi có đơn vòng; mặc định mỗi vị trí **chỉ hiện vành đã lưu** (đơn vòng 1 km chỉ có 1 ô, vành khác "—"); công tắc "Tính thêm vành còn thiếu" tính bổ sung, ô tính thêm đánh dấu ¹. (Cập nhật 2026-12-12 theo góp ý của Thế.) |
| Giao diện bảng so sánh làm lại theo phong cách kính mờ của bản đồ (portal vào `.gis-workspace` để dùng token `--gis-*`): thẻ vị trí đánh số, ① tổng quan theo vành, ② chi tiết từng vành có thanh so sánh và nhãn "Cao nhất". |
| Danh sách có tìm kiếm, sắp xếp; lựa chọn được giữ khi chuyển tab hoặc xem một vị trí trên bản đồ; có đường tắt "So sánh với…" từ thanh tâm khảo sát. |
| Thế cho phép chèn tối thiểu vào `features/buffer/buffer-panel.tsx` (tab Bán kính của Huy). Toàn bộ logic nằm trong `frontend/src/features/site-scenarios/`. |
| Việc tuỳ chọn chạm phần của Huy chỉ ghi lại để báo (mục 5), chưa làm. |

## 3. Kế hoạch và trạng thái

| # | Việc | Trạng thái |
| --- | --- | --- |
| 1 | Migration `20261212135437_site_survey_scenarios.sql`: bảng, ràng buộc (đơn vòng 1 vành, đa vành 2–4 vành, 100 m – 25 km, tâm trong lãnh thổ VN), trigger chuẩn hoá vành + giới hạn 50 kịch bản/tài khoản, RLS chủ sở hữu, quyền cột. Test `supabase/tests/site_survey_scenarios.test.sql` (16 test) | ✅ Code xong. 16/16 test qua khi chạy trên Cloud trong transaction rồi rollback. 2026-12-12: đã merge `origin/main` (fast-forward tới `74c0067`, lấy migration `20261208093923` của PR #8). Dry-run sạch: chỉ đẩy `20261212135437_site_survey_scenarios.sql`. ✅ **Đã push lên Cloud 2026-12-12**; chạy lại 16/16 test trên bảng thật (rollback), bảng đang trống (0 dòng). |
| 2 | `repository.ts`, `compare.ts`, `store.ts`, `use-site-scenarios.ts`; vá tay `database.types.ts` cho bảng mới | ✅ Đã kiểm tra quy tắc bộ vành chung với 6 trường hợp trộn đơn vòng/đa vành |
| 3 | `scenario-save.tsx`, `scenario-list.tsx`, `scenario-compare-dialog.tsx`, CSS | ✅ lint, typecheck, build qua |
| 4 | Gắn vào `buffer-panel.tsx`: nút 🔖 + ô lưu, thẻ danh sách (trang trống và cuối kết quả), mở lại kịch bản | ✅ |
| 5 | Push migration, thử trên trình duyệt khi đăng nhập | ✅ Đã push · ⏳ Chờ Thế thử trên trình duyệt |

## 4. Bản đồ file

| File | Vai trò |
| --- | --- |
| `supabase/migrations/20261212135437_site_survey_scenarios.sql` | Bảng `site_survey_scenarios` + RLS |
| `supabase/tests/site_survey_scenarios.test.sql` | Test quyền, ràng buộc, giới hạn |
| `frontend/src/features/site-scenarios/*` | Toàn bộ tính năng (xem README trong thư mục) |
| `frontend/src/features/buffer/buffer-panel.tsx` | Các điểm gắn đã được duyệt |
| `frontend/src/lib/supabase/database.types.ts` | Thêm kiểu bảng `site_survey_scenarios` |

## 5. Việc cần người thực hiện / báo Huy

- [x] Merge `origin/main` vào `feat/poi` (2026-12-12, fast-forward).
- [x] Push migration `20261212135437_site_survey_scenarios` (2026-12-12).
- [ ] Báo Huy: đã chèn component của module `site-scenarios` vào `buffer-panel.tsx` (nút lưu, ô lưu, thẻ danh sách, hàm `handleOpenSavedScenario`); thêm bảng mới `site_survey_scenarios` (chỉ thêm, không sửa bảng cũ).
- [ ] Tuỳ chọn (phần của Huy): công cụ chỉ đọc trong `mcp-server/` để WebGIS AI đọc kịch bản đã lưu ("so sánh các mặt bằng tôi đã lưu"), kèm `TOOL_LABELS_VI`. Hiện nút "Hỏi WebGIS AI" trong bảng so sánh đã gửi sẵn số liệu qua `setAiPendingPrompt` nên AI vẫn trả lời được.
- [ ] Tuỳ chọn (phần của Huy): hiện cùng lúc 2–3 vị trí đang so sánh trên bản đồ (marker đánh số + vành riêng). Hiện bản đồ chỉ vẽ một vùng bán kính; nút "Xem trên bản đồ" chuyển qua lại từng vị trí.
- [ ] Thế thử trên trình duyệt: lưu 1 đơn vòng + 1 đa vành đai, mở lại, đổi tên, xoá, chọn 2–3 vị trí và so sánh, thu nhỏ bảng rồi quay lại bằng nút bảng trên thanh tâm khảo sát.
