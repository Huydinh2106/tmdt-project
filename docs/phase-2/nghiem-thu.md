# Trưởng nhóm kiểm tra gì?

## Khi nhận việc

1. Đảm bảo cả năm cột có người nhận. Trưởng nhóm cũng nhận một cột. Mỗi người xem [phiếu của mình](README.md), chạy kiểm thử mẫu và tìm người dùng kết quả.
2. Kiểm tra sớm hai nguồn có thể làm cả nhóm phải chờ. VT cần dữ liệu định tuyến có chiều và chi phí di chuyển. TM cần hình học đường gốc có mã, tên và chiều dài. Lớp nền để hiển thị chưa đủ cho hai phép tính này. Xem [nguồn dữ liệu](../DATA_SOURCES.md).
3. Chốt với TM và ML một ô H3, ngành và kỳ. DL gửi cách giữ mã chi nhánh. VT gửi cấu hình vùng. Dùng [bộ mẫu chung](00-hop-dong.md) để khởi động trước khi có nguồn thật.

## Duyệt từng phần khi có kết quả

| Khi nào | Ai làm gì | Bằng chứng cần xem |
| --- | --- | --- |
| Có giao diện đầu tiên | Tác giả gửi ảnh máy tính và điện thoại. Trưởng nhóm góp ý điểm vào và bố cục trước khi làm sâu | Mở được từ bản đồ, không tạo nút nổi thừa, có cách thoát và thử lại |
| Có dữ liệu để người khác dùng | Tác giả gửi PR và mã commit. Bên nhận thử với cùng tham số rồi ghi kết quả trong PR | Một ví dụ thành công, một trường hợp thiếu hoặc sai dữ liệu, đơn vị và kỳ rõ ràng |
| Phát hiện lỗi | Người thử ghi cách tái hiện, mong đợi và thực tế. Tác giả sửa và thêm ca hồi quy. Người thử chạy lại | Ghi commit đã sửa, kết quả thử lại và phần còn vướng |
| Có thể ghép | Trưởng nhóm đọc phần tác động chung và xác nhận kiểm thử. Tác giả chịu trách nhiệm đến khi đạt | Dùng [mẫu PR](../../.github/PULL_REQUEST_TEMPLATE/phase-2.md). Ghép từng thay đổi độc lập đã đạt, tránh đợi cả nhóm |

Khi chờ một phần khác, điền vào hàng **Đang chờ** theo mẫu “CL cần VT gửi hai vùng cùng mốc 10 phút. Trong lúc chờ, CL kiểm tra giao ba vùng bán kính”. Xóa ghi chú khi giải quyết xong. Không đánh dấu hoàn thành bước tích hợp nếu chỉ mới thử trên mẫu.

## Trước khi ghép mã

- [ ] Đọc thay đổi của đúng mảng. Nếu phải sửa bản đồ chung, store, hợp đồng, danh mục lớp hay trợ lý, thống nhất người ghép và tách phần dùng chung thành PR nhỏ để các nhánh khác dùng sớm.
- [ ] Kiểm tra giao diện có dữ liệu, đang tải, rỗng, lỗi, thiếu cấu hình và chuyển tài khoản. Nền vệ tinh dùng đường biên tương phản. Không lộ dữ liệu cũ sau khi đăng xuất.
- [ ] Chạy lệnh dưới đây từ thư mục gốc sau khi cài phụ thuộc. GitHub Actions chạy lại bài thử hợp đồng và kiểm tra frontend.
- [ ] Với mảng thêm dữ liệu hoặc phân tích, áp dụng [quy trình WebGIS AI](../WEBGIS_AI_INTEGRATION.md). Đối chiếu giao diện với một câu hỏi cho cùng bộ lọc. Chỉ cấp công cụ đọc theo JWT và RLS, gắn `readOnlyHint: true`. Biên dịch lại MCP, kiểm tra tên hiển thị, ngữ cảnh và lệnh bản đồ liên quan.
- [ ] Nếu đổi SQL, tác giả tạo migration mới và pgTAP. Kiểm tra quyền của hai tài khoản và người chưa đăng nhập. Trưởng nhóm đối chiếu dự án, danh sách migration và dry-run theo [quy trình Cloud](../DEVELOPMENT_GUIDE.md), duyệt trước khi áp dụng và tạo lại kiểu sau khi đồng bộ. Không đưa dữ liệu thử lên Cloud.

```powershell
npm run test:phase-two --prefix frontend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
```

Với thay đổi MCP hoặc tính toán thị trường, chạy thêm các kiểm tra sau.

```powershell
npm run typecheck --prefix mcp-server
npm test --prefix mcp-server
node --test qa/phase-1/ai-regression.test.cjs
```

## Nghiệm thu chung cuối giai đoạn

Dùng tệp thật được phép và ghi lại kỳ, phạm vi, bộ lọc, phiên bản code. Nếu chưa có nguồn hợp lệ, ghi rõ phần chưa kiểm chứng.

1. DL nhập hai chi nhánh. Nhập lại, đối chiếu số điểm và doanh thu. Tài khoản khác không xem được dữ liệu của chủ sở hữu.
2. VT tạo hai vùng cùng phương tiện, cùng chiều đến cửa hàng, cùng mốc 10 phút. Mất tuyến phải báo rõ cửa hàng bị thiếu.
3. CL đổi thứ tự hai chi nhánh và xác nhận tổng độ phủ không đổi. Đối chiếu phần riêng và giao để kiểm tra đếm trùng.
4. TM so hai tuyến cùng điều kiện, kiểm tra lại mật độ theo km và số đối thủ trong một ô H3.
5. ML thử thêm ba vị trí. Đối chiếu tổng mức tăng từng bước với chênh lệch trước và sau. Nếu thiếu ứng viên, nêu nguyên nhân.
6. Hỏi WebGIS AI vì sao chọn vị trí thứ hai, đối chiếu với bảng. Đổi tài khoản rồi hỏi lại để kiểm tra dữ liệu riêng. Ghi kết quả và người chịu trách nhiệm từng lỗi ngay trong PR.
