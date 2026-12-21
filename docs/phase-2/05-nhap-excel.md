# DL — Nhập chi nhánh, khách hàng và doanh thu

**Kết quả.** Người dùng có thể nhập Excel hoặc CSV, sửa dòng sai, xem vị trí và đối chiếu doanh thu của từng chi nhánh theo kỳ.

**Phạm vi.** Làm trong [business-import](../../frontend/src/features/business-import/workspace-panel.ts). Tham khảo [Lớp cá nhân](../../frontend/src/features/custom-layers/README.md) và [cách đọc CSV điểm](../../frontend/src/features/custom-layers/csv-import.ts).

## Năm mốc

- [ ] **Giao diện.** Cho tải mẫu, chọn bảng tính, ghép cột, xem trước và xác nhận nhập. Mỗi lỗi có số dòng, tên cột và cách sửa. Cho xem lịch sử, cập nhật và xóa lô có xác nhận.
- [ ] **Chức năng độc lập.** Thử tệp `.xlsx` và `.csv` cục bộ. Giữ mã dạng chữ, kiểm tra tọa độ, mã chi nhánh tham chiếu, kỳ, tiền tệ và trùng giao dịch. Tách dòng chưa định vị. Chỉ chuyển địa chỉ thành tọa độ khi có dịch vụ phù hợp.
- [ ] **Dữ liệu thật.** Lưu lô theo chủ sở hữu với RLS dựa trên `auth.uid()`. Kiểm tra quyền đọc, ghi, sửa và xóa bằng pgTAP. Chặn nhập lặp, cập nhật bản đồ và tổng doanh thu sau mỗi thay đổi. Chỉ dùng dữ liệu thật được phép trên Cloud.
- [ ] **Tích hợp.** Dùng `parseBranch` để giới hạn dữ liệu chia sẻ. Trả danh sách `Branch` đã định vị qua `listBranches` theo [hợp đồng](00-hop-dong.md) cho [VT](01-isochrone.md), [CL](02-chong-lan.md) và [ML](04-toi-uu-mang-luoi.md). Thống nhất mã thương hiệu với [TM](03-thuong-hieu-tuyen-duong.md).
- [ ] **Nghiệm thu.** Nhập lại cùng tệp, kiểm tra số điểm và tổng doanh thu không tăng. Xóa một lô, các lô còn lại giữ nguyên. Hỏi WebGIS AI về doanh thu cùng kỳ. Tài khoản khác không đọc được dữ liệu và công cụ AI chỉ trả số tổng hợp được phép.

## Bàn giao sớm

Gửi mẫu trống và cách đọc mã trước khi xong phần lưu. Đề nghị VT kiểm tra mã `001` vẫn giữ số 0 đầu, CL chọn được hai tọa độ hợp lệ, ML kiểm tra số điểm sau khi nhập lại. Chia sẻ cách tái hiện bằng dữ liệu cục bộ, giữ tệp khách hàng và thông tin cá nhân ngoài Git và nhóm chat.

[Quay lại phân công](README.md)
