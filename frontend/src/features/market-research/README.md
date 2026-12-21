# Nghiên cứu mặt bằng

Trong /map, chọn **Mặt bằng** hoặc **Bán kính → Chấm điểm mặt bằng**. Chọn ngành, chấm điểm trên bản đồ hoặc lấy tâm kịch bản đã lưu. Chọn **Vẽ vùng**, chạm 3–50 đỉnh, dùng **Lùi** để sửa rồi **Hoàn tất**. Phím Esc hủy bản vẽ và giữ vùng cũ. Bảng **Tài chính** dùng được cả khi chưa đăng nhập.

## Phạm vi và dữ liệu

- Dữ liệu lấy bằng phiên người dùng, qua list_h3_datasets và get_layer_geojson. Lưới Hà Nội cấp 8, nguồn webgis_h3_v2, kỳ mới nhất. Bốn dải vĩ độ dùng chung kỳ, gộp theo mã ô và so số ô với danh mục. Dừng xếp hạng nếu có dải chạm giới hạn 2.000 hoặc thiếu ô. Khi phạm vi dữ liệu thay đổi, kiểm tra lại giới hạn này.
- Bảng nghiên cứu và công cụ AI gán thu nhập theo tâm H3 và địa giới của 126 phường, xã trong lớp dân số. Dùng kỳ 01/07/2025, nguồn SAE hiệu chuẩn theo Cục Thống kê Hà Nội, NQ 1656/NQ-UBTVQH15 và WorldPop R2025A. Giữ nguyên ô thiếu thu nhập. Hủy tính khi lớp thu nhập bị thiếu, sai kỳ hoặc sai nguồn. Lưới gốc trên Cloud không bị ghi lại. ETL dùng địa giới đã công bố khi lấy dữ liệu từ cơ sở dữ liệu hoặc chuẩn bị nạp. Chạy thử thuần ngoại tuyến từ tệp vẫn dùng biên của tệp.
- Danh mục và nguồn tại [DATA_SOURCES](../../../../docs/DATA_SOURCES.md). Kỳ lưới là ngày tổng hợp. Dân số và thu nhập là ước lượng. Địa giới hiển thị theo bộ Hà Nội 01/07/2025. Dữ liệu địa điểm có thể thiếu. Không suy ra lưu lượng, doanh thu hoặc tình trạng mặt bằng.
- Vùng vẽ lọc theo tâm ô. Thống kê cộng toàn bộ ô có tâm bên trong hoặc trên biên, loại ô thiếu dân số hay thu nhập. Điểm mẫu độc lập với vùng tìm kiếm. Đếm riêng cơ sở cùng ngành theo tọa độ gốc trong đường biên qua search_pois (100 điểm mỗi trang, kiểm tra tổng số và mã trùng), kể cả khi không có tâm ô. Khi khung bao chạm giới hạn 2.000 địa điểm, ẩn số đếm này để tránh công bố kết quả bị cắt. Chỉ hiện tối đa 5 nhóm nhiều nhất.
- Trọng số, vùng, điểm mẫu và giả định tài chính lưu trong bộ nhớ phiên bản đồ. Khi bấm hỏi AI, bộ lọc nghiên cứu nằm trong ngữ cảnh, giả định tài chính chỉ đưa vào tin nhắn khi bấm hỏi về hòa vốn. Lịch sử trò chuyện tuân theo quyền riêng của tài khoản.

## Cách diễn giải

1. Mỗi ngành có một mẫu trọng số cho dân số, thu nhập, số cơ sở cùng ngành theo chiều giảm, số tiện ích và ngành bổ trợ. Trọng số là giả định có thể chỉnh. Điểm thành phần theo phân vị 0–100 trên các ô Hà Nội đủ dữ liệu, đồng hạng lấy trung bình. Điểm phù hợp là trung bình có trọng số. Các ô không có dân cư ước tính không được đề xuất.
2. Cung tham chiếu là tổng cơ sở cùng ngành nhân với trung bình tỷ trọng dân số và tỷ trọng tổng thu nhập ước tính của ô trong thành phố. **Thiếu cung** xếp giảm dần theo phần dương của cung tham chiếu trừ số đã ghi nhận. So sánh ngành ở một điểm dùng tỷ lệ phần thiếu trên cung tham chiếu. Cần khảo sát thực tế để xác nhận nhu cầu.
3. **Tương đồng** bằng 100 trừ căn trung bình bình phương chênh lệch các điểm thành phần theo trọng số, loại ô mẫu. Các bộ lọc chỉ áp dụng khi chọn ứng viên.
4. Mô phỏng lấy số đơn/ngày làm tròn ở ba mức 80%, 100%, 120%. Lợi nhuận vận hành tháng là doanh thu trừ giá vốn và chi phí cố định. Hòa vốn làm tròn lên số đơn/ngày. Hoàn vốn giản đơn chỉ tính khi lãi dương. Chưa xét thuế, khấu hao, lãi vay hoặc biến động theo mùa.

Chi phí và tỷ lệ chấp nhận dấu phẩy hoặc dấu chấm thập phân, tối đa sáu chữ số sau dấu phân cách. Giá đơn tính theo đồng nguyên. Giá trị khác 0 dưới 5.000 đồng hiển thị theo đồng. Khi ngưỡng hòa vốn vượt giới hạn số nguyên an toàn, simulate_business trả breakEven dưới dạng chuỗi số nguyên. Nếu thiếu kỳ lưới, recommend_sites báo lỗi. Nếu vùng không có ô đủ dữ liệu, các tổng chưa xác định nhận giá trị null.

## Kiểm thử

Từ thư mục gốc, chạy `npm ci --prefix mcp-server` rồi `npm test --prefix mcp-server` để cài phụ thuộc, biên dịch và kiểm thử. Frontend dùng chung `mcp-server/src/market-engine.ts` qua alias `@market`, cần có cả `h3-js`, `decimal.js` và địa giới Hà Nội đi kèm khi build. Công cụ `recommend_sites` và `simulate_business` chỉ đọc. `markSite` dùng tọa độ [kinh độ, vĩ độ] của các ứng viên để đánh số trên bản đồ.

Trong frontend chạy npm run lint, npm run typecheck, npm run build. Kiểm tra trên desktop và điện thoại với dữ liệu trống, lỗi rồi thử lại, nền dự phòng, vùng tự cắt, thay đổi bộ lọc, chọn điểm ngoài lưới, giá vốn 100%, đồng bộ vị trí qua AI.
