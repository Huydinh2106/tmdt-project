# ML — Tối ưu mạng lưới chi nhánh

**Kết quả.** Người dùng chọn số cửa hàng muốn mở, biết nên khảo sát những điểm nào trước và mỗi điểm có thể phục vụ thêm bao nhiêu người.

**Phạm vi.** Làm trong [network-optimization](../../frontend/src/features/network-optimization/workspace-panel.ts). Dùng [cách tải lưới của Mặt bằng](../../frontend/src/features/market-research/repository.ts) và tham khảo [cách chấm điểm từng vị trí](../../frontend/src/features/market-research/README.md) trước khi bổ sung bước chọn nhiều điểm.

## Năm mốc

- [ ] **Giao diện.** Cho chọn địa bàn, ngành, số điểm và trọng số. Hiện 5 hoặc 10 ứng viên, vị trí trên bản đồ và độ phủ trước, sau khi chọn.
- [ ] **Chức năng độc lập.** Dùng `networkRequest` từ [mẫu thử](00-hop-dong.md). Chuẩn hóa tiêu chí, giải thích chiều tác động và từ chối trọng số âm hoặc tổng bằng 0. Bổ sung ca chọn nhiều điểm. Sau mỗi lần chọn, tính lại dân số tăng thêm của những điểm còn lại.
- [ ] **Dữ liệu thật.** Dùng `fetchMarket` cho lưới Hà Nội cấp 8. Xác nhận kỳ và nguồn với [TM](03-thuong-hieu-tuyen-duong.md). Kiểm tra số ô, trùng mã và dữ liệu thiếu. Khi chỉ có dân số và thu nhập, hiển thị xếp hạng sơ bộ. Chỉ công bố mức tăng khi đã tính được độ phủ tương ứng.
- [ ] **Tích hợp.** Ghép lần lượt chi nhánh từ [DL](05-nhap-excel.md), cạnh tranh từ TM, vùng từ [VT](01-isochrone.md) và độ phủ từ [CL](02-chong-lan.md). Dùng cùng cấu hình với vùng gốc để tính vùng ứng viên. Triển khai `optimizeNetwork` trả `NetworkPlan` theo quyền tài khoản. Hiển thị lý do chọn và giới hạn của phương pháp.
- [ ] **Nghiệm thu.** Chọn thêm 3 điểm, đổi trọng số và thử trường hợp không đủ ứng viên. Hỏi WebGIS AI “Vì sao chọn điểm thứ hai?” để đối chiếu mức tăng sau điểm đầu. Khi đổi tài khoản, xóa kết quả cũ.

## Bàn giao sớm

Gửi TM cấp lưới và mã một ô ngay khi chọn được bộ dữ liệu. Để CL kiểm tra, gửi danh sách mã ứng viên theo thứ tự chọn cùng mức tăng từng bước. Tổng mức tăng phải bằng dân số sau mở rộng trừ ban đầu trên cùng phạm vi trước khi làm tròn. Hai ứng viên phủ trùng hẳn chỉ tăng độ phủ một lần.

[Quay lại phân công](README.md)
