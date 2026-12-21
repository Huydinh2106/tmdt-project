# Nghiên cứu mặt bằng · Xác minh sau sửa ngày 21/12/2026

Đối chiếu [báo cáo kiểm thử độc lập](phase-1-independent-audit.md). Tất cả 21 lỗi có thay đổi mã và ca hồi quy đã chạy đạt ở lần kiểm tra cuối. Các bộ kiểm tra dùng lại một số ca. Không cộng số liệu giữa các bộ và không suy ra 355/355 ca ban đầu đã đạt.

## Năm lỗi P1

| Mã | Cách sửa | Phép thử và kết quả |
|---|---|---|
| AI-01 | Dùng schema mảng đúng hai số cho tọa độ. Yêu cầu máy chủ dữ liệu khởi động thành công. Gắn ghim theo thứ tự các vị trí trả về, đối chiếu khi có nhiều xếp hạng. | A/B schema qua host, kiểm tra MCP stdio, đối chiếu ghim trong ứng dụng. Phiên thật trả 24 ô thỏa ngưỡng, năm ghim đúng hạng. |
| FIN-B1 | Tính chi phí, lãi, hòa vốn và hoàn vốn bằng số thập phân trước khi xuất kết quả. | Hai bộ chi phí 55,5 và 57 triệu cho 37 và 38 đơn/ngày. Lãi bằng 0 không có thời gian hoàn vốn. Kiểm tra thêm ±1 đồng, ±1 đơn qua giao diện và MCP. |
| FIN-B2 | Nhập giá đơn bằng chuỗi, kiểm tra nhóm hàng nghìn và định dạng lại khi rời ô. | 45000, 45.000, 45 000 đều cho doanh thu 202,5 triệu và 86 đơn/ngày. Bốn chuỗi sai bị chặn. |
| GIS-01 | Kiểm tra điểm mẫu và tâm ứng viên theo địa giới Hà Nội có hiệu lực 01/07/2025. | G126 ở ngoài địa giới 192,61 m dù thuộc ô giáp ranh. Không chấm điểm hoặc tìm tương đồng. |
| GIS-02 | Xác minh số nguyên và đối soát tổng các ngành với tổng cơ sở. Cho phép nguồn bỏ khóa bằng 0. | G012 và G129–134 bác bỏ lưới khi mất số liệu dương. Dữ liệu thưa hợp lệ vẫn tải được. |

## Mười hai lỗi P2

| Mã | Kết quả đã kiểm chứng |
|---|---|
| AI-03 | Khi đọc phản hồi và phát lại lịch sử, lọc tọa độ ngoài địa giới, sai kiểu và trùng trước khi giới hạn số ghim. |
| GIS-03 | Xác định ô chứa mẫu bằng H3. Sáu điểm sát cạnh và hai trường hợp đảo thứ tự đều khớp bộ tham chiếu. |
| GIS-04 | Dùng tâm H3 chuẩn và tính cả biên. Đối chiếu 144 trường hợp trên biên và lệch khoảng 10 cm. |
| GIS-05 | Phát hiện mã trùng nhưng khác dân số, thu nhập hoặc cung giữa các dải. Giữ một bản nếu dữ liệu trùng khớp. |
| GIS-06 | Kiểm tra mã, cấp 8 và đường bao theo H3. Chấp nhận đỉnh đầu khác, hướng ngược và độ chính xác sáu chữ số của nguồn. |
| NET-01 | Báo mất mạng khi truy vấn bị tạm dừng. Bảng xếp hạng tự tải khi có mạng lại. |
| NET-02 | 401 tại danh mục hoặc dải lưới hiện liên kết đăng nhập. 503 cho thử lại. Đã thử cả 401 không có mã lỗi trong nội dung. |
| REG-B1 | Tổng 38 cơ sở, thiếu phân nhóm thì chỉ báo thiếu phân nhóm. |
| REG-B2 | Thiếu mật độ thì dùng 38 cơ sở / 3 km² cho 12,67 trên bảng và CSV. Nếu không đủ dữ liệu để tính thì để trống giá trị. |
| UI-01 | Dịch nhãn số bị chồng, giữ tâm thật và đường nối. Kiểm tra năm nhãn ở 1024 × 768 và trên phiên thật. |
| UI-02 | Năm trọng số 0 vẫn xếp được theo thiếu cung, không tạo điểm phù hợp giả. Chế độ phù hợp vẫn yêu cầu trọng số dương. |
| UI-03 | Khi bấm Tính hòa vốn từ thẻ điểm, cả thao tác chọn mẫu lẫn vẽ vùng đều kết thúc. |

## Bốn lỗi P3

| Mã | Kết quả đã kiểm chứng |
|---|---|
| AI-02 | Công cụ trả lỗi rõ ràng với 0, 0,5 và 0,999 đồng. Giá 1 đồng cho kết quả hợp lệ. |
| NET-03 | Khi truy vấn địa giới lỗi, thông báo thiếu tên phường xã kèm nút tải lại. Tên xuất hiện sau khi phục hồi. |
| REG-B3 | Nhãn Đổi điểm hiển thị trọn vẹn sau khi chọn tâm khảo sát. |
| UI-04 | Nút chọn và vẽ bị khóa khi bản đồ chưa sẵn sàng. Cả hai dùng được sau khi tải xong. |

## Xác minh trên Supabase Cloud

Lượt bổ sung dùng **một tài khoản QA** vừa tạo theo yêu cầu. Trình duyệt Chromium đăng nhập bằng biểu mẫu ứng dụng trên bản production chạy tại 127.0.0.1. Phần quản trị chỉ dùng để cấp tài khoản. Ứng dụng, báo cáo và AI dùng phiên người dùng thường, qua RLS. Không giả lập REST hoặc SSR trong lượt này. Không thay schema, chạy migration hay cập nhật dữ liệu GIS dùng chung.

- **AI-A02 và AI-01**. Production mặc định trả 503 khi chưa bật AI cục bộ. Đã giữ bằng chứng, bật nhà cung cấp hiện có riêng cho tiến trình kiểm thử trên loopback và bấm Thử lại. Dữ liệu thật kỳ 13/12/2026 có 4.223 ô. Với dân số tối thiểu 5.000, tối đa 10 cơ sở ăn uống và trọng số dân số 50, có 24 ô phù hợp. AI dùng một lượt xếp hạng và năm lượt khảo sát bán kính, không có lỗi công cụ. [Năm ghim](../../output/qa/phase-1-retest/live/ai-reply.png) khớp thứ tự và tọa độ hiển thị, hạng đầu tại Hoàng Mai 82,66/100. Mất khoảng 68,5 giây đến lúc ghi nhận kết quả, gồm cả thời gian chờ của kiểm thử.
- **Tương đồng**. Chọn mẫu Tây Mỗ rồi [vẽ vùng bốn đỉnh](../../output/qa/phase-1-retest/live/area.png). Vùng có bốn tâm ô, 15.234 dân ước tính, 57 cơ sở theo ô và 54 địa điểm trong đường biên. Loại ô mẫu còn ba ứng viên. [AI trả đúng ba ghim](../../output/qa/phase-1-retest/live/area-reply.png) theo thứ tự Sơn Đồng, An Khánh và Xuân Phương.
- **Mô phỏng**. Bấm Hỏi AI về hòa vốn. Hai lượt tính tương ứng với tiền thuê 25 và 30 triệu/tháng. [Kết quả](../../output/qa/phase-1-retest/live/finance.png) chuyển từ 86 lên 92 đơn/ngày. Lợi nhuận ở 150 đơn/ngày giảm 5 triệu còn 51,625 triệu/tháng.
- **UI-T55 và REG-16**. Mở báo cáo bán kính 1 km tại 105,836179° Đ và 21,024583° B. Đã đọc [CSV đơn vòng](../../output/qa/phase-1-retest/live/radius.csv) gồm 67 dòng, mỗi dòng 7 cột, và [PDF hai trang](../../output/qa/phase-1-retest/live/radius.pdf). Khớp 136.154 dân ước tính, thu nhập 7.550.000 đồng/người/tháng và 3.162 POI. [CSV đa vành](../../output/qa/phase-1-retest/live/rings.csv) có 3 dòng số liệu.
- **QA-41, QA-44, QA-45**. Lưu và [so sánh hai kịch bản](../../output/qa/phase-1-retest/live/comparison.png), nhập [một lớp cá nhân](../../output/qa/phase-1-retest/live/layer.png). Đăng xuất trở về quyền khách. Đăng nhập lại thấy đúng dữ liệu riêng và [phát lại đủ năm ghim](../../output/qa/phase-1-retest/live/replay.png). Kiểm tra trong phạm vi một tài khoản. [Nhật ký phiên thật đã loại thông tin đăng nhập](../../output/qa/phase-1-retest/live/checks.json).

Sau kiểm thử, đã xóa hai kịch bản và lớp GeoJSON vừa tạo, xác nhận danh sách trống và đăng xuất. Tài khoản QA và lịch sử trao đổi thử với AI vẫn được giữ riêng. Thông tin đăng nhập nằm trong Windows Credential Manager của người dùng hiện tại. Đã tắt tiến trình thử ở cổng 3211.

### Kiểm tra bổ sung về phiên ở nhiều tab

[Trước khi sửa](../../output/qa/phase-1-retest/live/firefox-tabs-before.json), sau khi đăng xuất ở tab thứ hai, cookie đã bị xóa nhưng tab bản đồ vẫn hiển thị tài khoản và xếp hạng cũ khi quay lại. Đã bổ sung [đồng bộ phiên](../../frontend/src/lib/supabase/use-session-sync.ts) để kiểm tra thay đổi tài khoản khi nhận sự kiện xác thực, quay lại cửa sổ hoặc mở lại trang. Khi phiên thay đổi, trang tải lại để xác định quyền từ máy chủ và bỏ trạng thái cũ.

[Firefox 159](../../output/qa/phase-1-retest/live/firefox-final.json) và [Chromium 148](../../output/qa/phase-1-retest/live/chromium-final.json) đã qua kiểm thử đăng nhập, tải lưới, ba định dạng giá đơn, năm nhãn vị trí và đăng xuất ở tab khác. Quay lại tab đầu thấy lời mời đăng nhập và không còn bảng xếp hạng, ghim hoặc tên tài khoản cũ. Đây là phép thử đăng xuất chủ động. Hết hạn tự nhiên vẫn chưa được kiểm chứng.

## Kết quả chạy lại và giới hạn

| Phạm vi | Bằng chứng |
|---|---|
| Chất lượng mã | Frontend [lint](../../output/qa/phase-1-retest/core/lint.log), [typecheck](../../output/qa/phase-1-retest/core/typecheck.log), [build](../../output/qa/phase-1-retest/core/build.log), MCP typecheck và build đều trả mã 0. `git diff --check` đạt. |
| Tự động | [17/17 kiểm thử MCP và bộ tính](../../output/qa/phase-1-retest/core/mcp-test.log), [5/5 kiểm thử tích hợp AI](../../output/qa/phase-1-retest/core/ai-regression.log) đạt. |
| Tài chính | [64/64 ca so với Decimal độc lập](../../output/qa/phase-1-retest/core/cases.json). [Kiểm tra nhập giá, ±1 đơn, ±1 đồng](../../output/qa/phase-1-retest/core/finance-browser.log) đạt. |
| GIS | [161/161](../../output/qa/phase-1-retest/gis/findings.md), gồm 128 ca cũ và 33 ca mới. Cả 14 ca lỗi cũ đã đạt. Dùng ảnh chụp dữ liệu Cloud từ lần đầu, đối chiếu H3 và phép tính độc lập. |
| Trình duyệt | [55/56 ca gốc](../../output/qa/phase-1-retest/ui/summary.md) đạt với phiên mô phỏng. Ca còn lại UI-T55 đạt trong phiên thật bên trên. Sau khi bổ sung đồng bộ phiên, [49/49 kiểm tra](../../output/qa/phase-1-retest/core/last-browser.log) đạt trên bản build cuối, gồm 20 kiểm tra mặt bằng và tài chính, 8 kiểm tra mạng, 3 kiểm tra bán kính và 18 kiểm tra hiển thị, chạm ở 8 kích cỡ. |
| AI có kiểm soát | [12 câu và hai đối chứng](../../output/qa/phase-1-retest/ai/findings.md). Nhà cung cấp và tiến trình công cụ thật, phiên SSR và REST mô phỏng. Giữ lại các lần không đạt đầu tiên của Q2, Q9 và nút đề xuất. Sau khi làm rõ chế độ phù hợp, tăng thời gian chờ khởi động công cụ và chạy lại, các ca này đều đạt. Chưa đo tỷ lệ gián đoạn dài hạn. |
| Tải và lỗi | Đã thử 503, mất mạng, phiên 401, lưới rỗng, dữ liệu thiếu, tải chậm, đổi tab và [thao tác lặp](../../output/qa/phase-1-retest/ui/stress.json). Mất mạng lúc trình duyệt đang nạp worker có thể cần bấm Thử lại. Chưa đủ bằng chứng loại trừ rò bộ nhớ dài hạn. |

Giới hạn còn lại gồm chuyển từ tài khoản A sang B, chờ phiên thật hết hạn tự nhiên, Safari, bàn phím điện thoại vật lý, kiểm toán WCAG đầy đủ, CI Ubuntu, pgTAP và triển khai từ xa. Kiểm thử 401 là mô phỏng. Trên Firefox chỉ chạy các ca nêu trong mục nhiều tab. QA-09 liên quan đến các tệp chưa được đưa vào Git, nằm ngoài 21 lỗi. Kết quả áp dụng cho cây làm việc hiện tại, chưa commit. Tệp bằng chứng trong `output/qa/phase-1-retest/` được lưu cục bộ và Git bỏ qua.

## Chạy hồi quy

Từ gốc dự án với Node.js 22 và cấu hình frontend theo [hướng dẫn phát triển](../DEVELOPMENT_GUIDE.md), dùng các lệnh sau. Các bài kiểm thử tự động này không cần tạo tài khoản.

```powershell
npm ci --prefix mcp-server
npm ci --prefix frontend
npm run typecheck --prefix mcp-server
npm test --prefix mcp-server
node --test qa/phase-1/ai-regression.test.cjs
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
npm run start --prefix frontend -- --port 3211 --hostname 127.0.0.1
```

Ở cửa sổ thứ hai, dùng Python 3.11+ có Playwright và Chromium. Chạy `python qa/phase-1/browser-regression.py --stress`. Mặc định bộ thử tạo lưới nhỏ trong bộ nhớ. Thêm `--cache output/qa/phase-1/gis/cloud.json` để phát lại dữ liệu có sẵn trên máy. Xem [bộ kiểm thử tính toán](../../mcp-server/tests/phase-one-regression.test.mjs), [kiểm thử AI](../../qa/phase-1/ai-regression.test.cjs) và [kiểm thử trình duyệt](../../qa/phase-1/browser-regression.py).

Riêng [kiểm thử nhiều tab](../../qa/phase-1/session-regression.py) cần tài khoản QA được cấp qua hai biến môi trường riêng của tiến trình `QA_EMAIL`, `QA_PASSWORD`. Dùng `python qa/phase-1/session-regression.py --browser firefox` và lặp với `--browser chromium`. Bài thử đăng xuất phiên do chính nó tạo.
