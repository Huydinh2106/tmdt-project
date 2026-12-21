# Kiểm thử độc lập giai đoạn 1 · Nghiên cứu mặt bằng Hà Nội

## Hồi quy sau sửa · 21/12/2026 · Lần 3

**12/12 lỗi đã có bản sửa và đạt kiểm tra mục tiêu cục bộ**, gồm 2 P1, 9 P2 và 1 P3. Hai P1 được xử lý trước. Có thể dùng bản này để thử nghiệm có kiểm soát. **INCONCLUSIVE đối với phát hành trên Cloud** vì chưa xác minh bằng phiên người dùng thật. Không triển khai ứng dụng, ghi dữ liệu, sửa schema hoặc chạy migration trên Supabase Cloud.

[Kết quả tổng hợp](../../output/qa/phase-1/run3/summary.json) · [Gói bằng chứng lần 3](../../output/qa/phase-1/phase-1-regression-run3.zip) · [Bảng lỗi trước sửa](#bugs)

### Kết quả theo lỗi

| Mức | Mã và ca gốc | Bản sửa và kết quả hồi quy | Bằng chứng |
|---|---|---|---|
| P1 | FIN-A · FUI-04, 06, 14, 16, 23 | Đọc chuỗi gốc, kiểm tra dấu thập phân trước khi chuyển thành số. Gõ 25,5 hoặc 25.5 triệu đều cho định phí 75,5 triệu, hòa vốn 87 đơn/ngày, lãi 56.125.000 đ/tháng. Giá vốn 35,5% giữ đúng giá trị. | [Chrome](../../output/qa/phase-1/run3/finance/chrome.json), [Firefox](../../output/qa/phase-1/run3/finance/firefox.json), [cảm ứng giả lập](../../output/qa/phase-1/run3/finance/mobile.json), [dev](../../output/qa/phase-1/run3/finance/dev/chrome.json) |
| P1 | GIS-03 · GIS-148 | Frontend và MCP cùng gán lại thu nhập theo tâm H3, địa giới công bố và SAE kỳ 01/07/2025. Sáu ô sai đã khớp khi phân tích. Xuân Phương nhận 10.165.000 đ/người/tháng, điểm tài chính 76,64, hạng 307 thay cho 457. Hạng ăn uống 181. Nếu điểm bấm ở xã khác với tâm ô, giao diện nêu cả hai địa bàn. | [Đối soát](../../output/qa/phase-1/run3/gis/validation.json), [Xuân Phương](../../output/qa/phase-1/run3/core/884143693bfffff.png), [điểm khác xã](../../output/qa/phase-1/run3/core/cross-ward.png), [ETL](../../output/qa/phase-1/run3/core/etl.log) |
| P2 | AI-01 · AIQ-13 | Đối chiếu tọa độ bảng với kết quả công cụ, dùng tọa độ gốc và thứ tự xuất hiện đầu tiên. Năm dòng Q3 ứng với ghim 1, 2, 1, 3, 4. Đạt khi đảo thứ tự công cụ, làm tròn, thiếu lệnh ghim hoặc có điểm ngoài phạm vi. | [Bảng](../../output/qa/phase-1/run3/ai/multi.png), [đối chiếu](../../output/qa/phase-1/run3/ai/multi.json) |
| P2 | AI-02 · AIB-04 | Xóa ghim khi đổi cuộc trò chuyện, gửi yêu cầu mới hoặc nhận kết quả rỗng. Đồng bộ từ lịch sử hiện 5 ghim, mở hội thoại mới và nhận kết quả rỗng đều còn 0. | [Chuỗi thao tác](../../output/qa/phase-1/run3/ai/browser.json), [kết quả rỗng](../../output/qa/phase-1/run3/ai/no-result.png) |
| P2 | AI-03 · MCP-20 | Không có kỳ, sai nguồn, sai độ phân giải hoặc kỳ có 0 ô đều báo thiếu dữ liệu. Vùng không có ô đủ dữ liệu trả tổng chưa xác định. Với 37 ô hợp lệ nhưng bộ lọc loại hết, vẫn giữ tổng 196.174 dân và 484 cơ sở. | [MCP qua stdio](../../output/qa/phase-1/run3/ai/after-replay.json) |
| P2 | GIS-01 · GIS-133 | Đọc tọa độ gốc qua search_pois, 100 điểm/trang. Điểm nằm trên biên phía tây được tính đúng một lần. Vùng lõm có 185/323 điểm. Từ 2.000 điểm trong khung bao hoặc khi trang thiếu, trùng, thay đổi tổng, không công bố số đếm một phần. | [15 vùng đối chiếu](../../output/qa/phase-1/run3/gis/validation.json), [phân trang và lỗi](../../output/qa/phase-1/run3/gis/engine.json) |
| P2 | GIS-02 · GIS-144 | Giữ dấu của giá trị khác 0 khi làm tròn. Ô bốn dân ở Ba Vì hiển thị cung tham chiếu và chênh lệch dương dưới 0,1, số ghi nhận vẫn là 0. | [Ba Vì](../../output/qa/phase-1/run3/gis/point-1.png), [nội dung](../../output/qa/phase-1/run3/gis/rounding.json) |
| P2 | FIN-B · FUI-09, 19 | Hiển thị khoản nhỏ theo đồng. Lãi 1 đ, hòa vốn và lỗ 1 đ phân biệt được ở tổng và kịch bản cơ sở. Chỉ lãi dương có thời gian hoàn vốn. | [Lãi](../../output/qa/phase-1/run3/finance/chrome-B01.png), [bằng 0](../../output/qa/phase-1/run3/finance/chrome-B02.png), [lỗ](../../output/qa/phase-1/run3/finance/chrome-B03.png) |
| P2 | FIN-C · FIN-70 | Ngưỡng vượt miền số nguyên an toàn được trả dưới dạng chuỗi số nguyên. Bộ tính, MCP và giao diện đều cho 142.857.141.428.571.429 đơn/ngày. | [Giá trị chính xác](../../output/qa/phase-1/run3/finance/engine.json), [màn hình nhỏ](../../output/qa/phase-1/run3/finance/mobile-C01.png) |
| P2 | NET-A · NET-10, 11 | Báo lỗi tải danh sách đã lưu, thử lại thành công và hiện lại lựa chọn. HTTP 401 chuyển sang hướng dẫn đăng nhập lại. | [Lỗi](../../output/qa/phase-1/run3/core/net-saved.png), [401](../../output/qa/phase-1/run3/core/net-saved401.png), [phục hồi](../../output/qa/phase-1/run3/core/fault.json) |
| P2 | NET-B · NET-08 | Từ chối danh mục thiếu kỳ, ngày sai hoặc xen bản ghi hỏng. Có nút thử lại và khôi phục được. Mảng rỗng hợp lệ vẫn hiện trạng thái trống. | [Thiếu kỳ](../../output/qa/phase-1/run3/core/net-metadata.png), [mảng rỗng](../../output/qa/phase-1/run3/core/net-empty.png), [kiểm thử hợp đồng](../../output/qa/phase-1/run3/core/mcp.log) |
| P3 | UI-01 · MOB02, MOB03 | Giữ neo tại tọa độ, đặt huy hiệu trong màn hình và tránh trùng. Cả 5 nhãn đều nằm trọn khung. Mép phải xa nhất khoảng 357/360 px và 387,4/390 px. | [360 px](../../output/qa/phase-1/run3/browser/mobilevector-similar.png), [390 px](../../output/qa/phase-1/run3/browser/m-vector-390.png), [số đo](../../output/qa/phase-1/run3/browser/mobilevector.json) |

### Phương pháp và độ bao phủ

- Chạy bản production cục bộ trên Windows, Node 22.18.0, Next.js 16.4.6, nền mã `cc3e3e3` có thay đổi chưa commit. Kiểm tra bổ sung nhập số trên dev. Không tạo lại bản sao sạch riêng cho FUI-23. Kiểm tra frontend gồm [lint](../../output/qa/phase-1/run3/core/lint.log), [typecheck](../../output/qa/phase-1/run3/core/types.log), [build](../../output/qa/phase-1/run3/core/build.log). MCP đã biên dịch lại, [typecheck](../../output/qa/phase-1/run3/core/mcptypes.log) và [21/21 kiểm thử](../../output/qa/phase-1/run3/core/mcp.log) đạt. [6/6 kiểm thử AI](../../output/qa/phase-1/run3/core/ai-tests.log) và [2/2 kiểm thử ETL](../../output/qa/phase-1/run3/core/etl.log) đạt.
- Dùng bản chụp chỉ đọc kỳ lưới 13/12/2026 từ lần 2. [Python, H3, Shapely và pandas](../../output/qa/phase-1/run3/gis/oracle.py) tính độc lập từ hình học và SAE của 126 phường, xã. [So sánh](../../output/qa/phase-1/run3/gis/validate.py) toàn bộ 4.223 ô, gồm 4.168 ô có thu nhập và 4.162 ô đủ cả hai chỉ tiêu. Khớp 60.329 giá trị trong 15 bảng của 5 ngành và 3 chế độ, sai số tuyệt đối lớn nhất dưới 0,00000001. Những thay đổi điểm so với lần 2 được kiểm lại bằng phép tính độc lập sau khi gán đúng địa bàn.
- [Python Decimal](../../output/qa/phase-1/run3/finance/finance.py) kiểm tra 70 ca gốc và 3 ca biên, khớp cả bộ tính và MCP. Giao diện đạt 35/35 trên từng cấu hình Chrome, Firefox và Chrome cảm ứng giả lập. [Lần đầu trên cảm ứng](../../output/qa/phase-1/run3/finance/mobile-first.json) có bốn lần phát phím khi ô còn nội dung cũ. Đã chờ lấy tiêu điểm, xác nhận ô trống và đối chiếu chuỗi gõ trước khi kiểm tra kết quả. Chưa xác minh bàn phím mềm trên điện thoại thật.
- [Playwright](../../output/qa/phase-1/run3/core/suite-final.log) đạt 51/51 ca, gồm bản đồ, tài chính, bán kính, mạng và các chiều rộng 360–1.920 px. [13 tình huống tải dữ liệu](../../output/qa/phase-1/run3/core/fault.json) gồm lỗi, trống, chậm, mất mạng và thử lại. Dùng phản hồi RPC cục bộ. Việc thay phiên giả vào HTML dựng sẵn gây cảnh báo khớp giao diện React 418 trong bài có phiên giả. Các bài nhập số dưới quyền khách không cần sửa HTML.
- [Phát lại AI](../../output/qa/phase-1/run3/ai/replay.cjs) với máy chủ MCP thật trên máy, RPC và sự kiện mô hình giả lập. Khớp 12/12 kịch bản đã ghi, 4 biến thể ghim, 9 truy vấn xếp hạng và 4 vùng đếm qua MCP. Lỗi công cụ đã có trong bản ghi cũng được phát lại. Kết quả xác nhận cách xử lý các phản hồi đó, chưa xác nhận dịch vụ trực tuyến. Các tác vụ phụ dừng do hết hạn mức. Trợ lý chính đã trực tiếp chạy lại các bộ kiểm tra và đối chiếu kết quả. Tính độc lập đến từ cách tính tham chiếu và quan sát đầu ra, chưa có xác nhận riêng của từng tác vụ phụ.
- [Chương trình kiểm tra bằng chứng](../../output/qa/phase-1/run3/verify.py) đọc kết quả theo từng nhóm. Các nhóm có ca trùng nhau. Không cộng các nhóm để suy ra tỷ lệ vượt qua của 421 ca gốc.

### Điều kiện còn mở

1. Sáu bản ghi gốc trên Cloud chưa thay đổi. Các nơi đọc trực tiếp `incomeEst` vẫn có thể nhận số cũ. Bản sửa chỉ hiệu chỉnh khi nghiên cứu mặt bằng và cập nhật cách ghép địa giới trong mã ETL cho lần nạp được phê duyệt sau này. Chưa chạy nạp. Lần chạy thử chỉ dùng tệp ngoại tuyến vẫn sử dụng biên từ tệp.
2. Kiểm tra GIS-010 về ba migration chưa đồng bộ thuộc đợt trước, ngoài 12 lỗi. Chưa xác nhận lại trạng thái Cloud. Chưa kiểm chứng RPC với JWT thật, RLS giữa hai tài khoản, lưu lịch sử thật hoặc 12 câu AI xuyên suốt trên môi trường triển khai.
3. Nên kiểm tra lại các luồng trên bằng tài khoản kiểm thử được cấp quyền trước phát hành. Mọi quyết định sửa dữ liệu hoặc schema Cloud cần phê duyệt riêng.

---

## Hồ sơ trước sửa · Lần 2

Các mục A–H dưới đây lưu nguyên quan sát, mức độ nghiêm trọng, điểm đánh giá và kết luận tại thời điểm phát hiện lỗi. Trạng thái sau sửa nằm ở phần hồi quy lần 3 phía trên.

**NOT READY** · 21/12/2026 · Bản làm việc tại `cc3e3e3` có thay đổi chưa commit · Windows, Node 22.18.0, Next.js 16.4.6

## A. Tóm tắt điều hành

**Chưa nên dùng để quyết định thuê mặt bằng.** Hai lỗi ưu tiên cao có thể thay đổi kết luận. Trên Chrome, gõ tiền thuê **25,5** triệu làm chi phí thuê thành **255** triệu, biến lãi 56,125 triệu thành lỗ 173,375 triệu mỗi tháng. Ở sáu ô giáp ranh, địa bàn hiển thị và địa bàn cấp thu nhập không trùng nhau. Tại Xuân Phương, nếu dùng biên Cloud thống nhất, hạng ngành tài chính đổi từ 457 lên 307. Top 5 toàn Hà Nội theo trọng số mặc định vẫn giữ nguyên cả năm ngành.

| Tổng ca | PASS | FAIL | BLOCKED | NOT TESTED | Đã thực thi | Thành công trên ca đã chạy |
|---:|---:|---:|---:|---:|---:|---:|
| 421 | 390 | 20 | 7 | 4 | 410/421 = 97,39% | 390/410 = 95,12% |

| P0 | P1 | P2 | P3 | Tổng lỗi riêng biệt | Kết quả ngoài nhóm lỗi |
|---:|---:|---:|---:|---:|---|
| 0 | 2 | 9 | 1 | 12 | GIS-010 lệch migration, rủi ro phát hành |

Tỷ lệ bao phủ ở đây đo số ca đã thực thi trên danh mục bên dưới. Không suy rộng thành độ bao phủ dòng mã, tỷ lệ hoàn thành mọi yêu cầu hoặc xác suất kinh doanh thành công. Mỗi lệnh kiểm tra được tính một ca, các test bên trong không cộng thêm. Một lỗi lặp ở nhiều màn hình được tính một lần theo nguyên nhân. Chưa phát hiện P0 trong phạm vi quan sát. Chưa có bằng chứng cách ly tài khoản thật.

**Phạm vi xác minh**

- Đọc SQL Cloud bằng quyền chỉ đọc. Đã kiểm số liệu bảng gốc, lịch sử migration và metadata quyền. Không đẩy schema, không ghi dữ liệu thử, không dùng Docker hoặc Supabase local. Mã sản phẩm được giữ nguyên. [Trạng thái Git](../../output/qa/phase-1/run2/core/status.txt) · [Thay đổi](../../output/qa/phase-1/run2/core/diff-stat.txt) · [Dữ liệu và SQL](../../output/qa/phase-1/run2/gis/).
- Playwright chạy trực tiếp trên /map cả development và production. Khách truy cập thật. Các luồng cần đăng nhập thay định danh ở trình duyệt và chặn HTTP, phát lại 4.223 ô từ SQL. Kịch bản, các RPC phụ và lịch sử mô phỏng. Các ảnh gắn tài khoản QA không chứng minh phiên SSR hợp lệ.
- 12 câu hỏi dùng mô hình và tiến trình MCP thật với **37 ô mô phỏng**. Kiểm tra độc lập MCP với lưới Cloud phát lại và kiểm tra giao diện với sự kiện đã thu. Không có JWT người dùng WebGIS được cấp. Production mặc định trả 503 cho AI. **Chưa xác minh toàn tuyến AI qua RLS và lịch sử Cloud.**
- [Ca kiểm thử dạng JSON](../../output/qa/phase-1/run2/cases.json) · [Bản đồ khi có kết quả](../../output/qa/phase-1/run2/core/loaded.png) · [Ảnh vệ tinh](../../output/qa/phase-1/run2/browser/hybrid.png) · [Đối chiếu nhập liệu](../../output/qa/phase-1/run2/core/recheck.json) · [Bản báo cáo đã có trước lần này](phase-1-independent-audit-prior.md).

**Thứ tự đọc đề xuất** · [Lỗi và cách tái hiện](#bugs) · [Thuật toán](#methods) · [Hiệu năng](#performance) · [Điểm đánh giá](#score) · [Điều kiện phát hành](#decision)

## B. Kết quả theo tính năng

| Tính năng | Tổng | PASS | FAIL | BLOCKED | NOT TESTED | Nhận xét |
|---|---:|---:|---:|---:|---:|---|
| Chấm điểm | 46 | 46 | 0 | 0 | 0 | Phân vị, điểm biên và điểm thiếu. Lệch nguồn thu nhập tính ở Cloud |
| Mẫu ngành | 13 | 13 | 0 | 0 | 0 | 5 bộ giả định, thử đổi và khôi phục |
| Thiếu cung | 17 | 16 | 1 | 0 | 0 | Mất dấu phần dương nhỏ |
| Tương đồng | 26 | 26 | 0 | 0 | 0 | Loại mẫu, so sánh qua biên |
| Tài chính | 95 | 86 | 8 | 0 | 1 | Gõ dấu phẩy, làm tròn, ngưỡng lớn |
| Đa giác | 57 | 56 | 1 | 0 | 0 | Biên POI bị làm tròn |
| WebGIS AI | 47 | 43 | 3 | 1 | 0 | Ghim, dữ liệu rỗng và giới hạn phiên |
| Dữ liệu Cloud | 25 | 22 | 2 | 1 | 0 | Lệch 6 ô thu nhập và lịch sử migration |
| Kích thước và tương tác | 32 | 30 | 2 | 0 | 0 | Hai cỡ mobile cùng cắt nhãn |
| Hiệu năng và tương tác | 12 | 11 | 0 | 0 | 1 | Cache, stress và đo CDP |
| Trạng thái bất thường | 14 | 11 | 3 | 0 | 0 | Mất ô kịch bản và sai thông báo |
| Hồi quy giao diện | 22 | 22 | 0 | 0 | 0 | Khách thật và mô phỏng, xuất CSV và PDF |
| Phiên thật | 4 | 0 | 0 | 4 | 0 | Chưa có tài khoản QA |
| Build và CI | 11 | 8 | 0 | 1 | 2 | Bản sạch có file mới, chưa chạy CI từ Git |
| **Tổng** | **421** | **390** | **20** | **7** | **4** | |

## C. Danh sách test case chi tiết

Mở từng nhóm để xem bước, kỳ vọng, kết quả và bằng chứng. FIN-01 đến FIN-69 thay những trường ghi ở cột điều kiện trên bộ chuẩn. Đơn vị vốn, thuê, nhân sự và chi khác là triệu đồng. Đơn giá, doanh thu và lãi tính bằng đồng. HV là số đơn/ngày, hoàn là tháng, None là không xác định. [Tệp đối chiếu đầy đủ](../../output/qa/phase-1/run2/core/finance.json) có mọi trường của ba kịch bản. Các bằng chứng cho ca chưa chạy chỉ mô tả bối cảnh giới hạn.

<details>
<summary><b>Chấm điểm</b> · 46 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-023 | Chấm điểm | Trung tâm 105.84,21.02 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4ebfffff'] ['Phường Văn Miếu - Quốc Tử Giám'] 74.3752 | 88415cb4ebfffff Phường Văn Miếu - Quốc Tử Giám 74.3752 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-024 | Chấm điểm | Hồ Gươm 105.8521,21.0287 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e5fffff'] ['Phường Hoàn Kiếm'] 74.705 | 88415cb4e5fffff Phường Hoàn Kiếm 74.705 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-025 | Chấm điểm | Hồ Tây 105.819,21.058 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415ca64dfffff'] ['Phường Tây Hồ'] 59.7164 | 88415ca64dfffff Phường Tây Hồ 59.7164 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-026 | Chấm điểm | Gia Lâm 105.94,21.01 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb739fffff'] ['Xã Gia Lâm'] 69.8354 | 88415cb739fffff Xã Gia Lâm 69.8354 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-027 | Chấm điểm | Ba Vì 105.375,21.11 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415dd59bfffff'] ['Xã Suối Hai'] 41.4221 | 88415dd59bfffff Xã Suối Hai 41.4221 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-028 | Chấm điểm | Sóc Sơn 105.85,21.25 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cae21fffff'] ['Xã Sóc Sơn'] 56.046 | 88415cae21fffff Xã Sóc Sơn 56.046 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-029 | Chấm điểm | Sân bay 105.802,21.215 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415caecdfffff'] ['Xã Nội Bài'] 47.4748 | 88415caecdfffff Xã Nội Bài 47.4748 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-030 | Chấm điểm | Sơn Tây 105.5,21.14 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415dc251fffff'] ['Phường Sơn Tây'] 71.35 | 88415dc251fffff Phường Sơn Tây 71.35 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-031 | Chấm điểm | Quốc Oai 105.64,20.99 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841436883fffff'] ['Xã Quốc Oai'] 62.1239 | 8841436883fffff Xã Quốc Oai 62.1239 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-032 | Chấm điểm | Hà Đông 105.775,20.972 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841436b03fffff'] ['Phường Hà Đông'] 73.7034 | 8841436b03fffff Phường Hà Đông 73.7034 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-033 | Chấm điểm | Mỹ Đức 105.74,20.62 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841430de5fffff'] ['Xã Hương Sơn'] 33.5394 | 8841430de5fffff Xã Hương Sơn 33.5394 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-034 | Chấm điểm | Phú Xuyên 105.9,20.73 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88414344c3fffff'] ['Xã Phú Xuyên'] 42.2549 | 88414344c3fffff Xã Phú Xuyên 42.2549 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-035 | Chấm điểm | Nam Từ Liêm 105.765,21.013 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841436943fffff'] ['Phường Từ Liêm'] 64.0339 | 8841436943fffff Phường Từ Liêm 64.0339 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-036 | Chấm điểm | TP.HCM 106.7,10.77 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | [None] [None] None | None None None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-037 | Chấm điểm | Ngoài TP gần ranh 105.3,20.6 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | [None] [None] None | None None None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-038 | Chấm điểm | Dân số 0 105.74714078,20.6049671 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841430d17fffff'] ['Xã Hương Sơn'] 32.3348 | 8841430d17fffff Xã Hương Sơn 32.3348 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-039 | Chấm điểm | Thiếu thu nhập 105.74167179,20.5980898 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | [None] [None] None | None None None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-040 | Chấm điểm | Thiếu dân số 105.46128757,20.95070795 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841436c91fffff'] ['Xã Yên Xuân'] None | 8841436c91fffff Xã Yên Xuân None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-041 | Chấm điểm | Đông, không đối thủ 105.85940797,20.97607808 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb6a9fffff'] ['Phường Hoàng Mai'] 79.681 | 88415cb6a9fffff Phường Hoàng Mai 79.681 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-042 | Chấm điểm | Thưa, không POI 105.75093585,20.59692371 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['8841430d11fffff'] ['Xã Hương Sơn'] 32.4159 | 8841430d11fffff Xã Hương Sơn 32.4159 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-043 | Chấm điểm | Nhiều đối thủ nhất 105.84758784,21.03792821 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb5dbfffff'] ['Phường Hoàn Kiếm'] 74.7645 | 88415cb5dbfffff Phường Hoàn Kiếm 74.7645 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-044 | Chấm điểm | Thu nhập cao, ít dân 105.83408203,21.08489062 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb5b3fffff'] ['Phường Hồng Hà'] 51.1355 | 88415cb5b3fffff Phường Hồng Hà 51.1355 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-045 | Chấm điểm | Đỉnh H3 105.84478764,21.01314234 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e9fffff', '88415cb4ebfffff', '88415cb4c5fffff'] ['Phường Hai Bà Trưng'] 74.3932 | 88415cb4c5fffff Phường Hai Bà Trưng 74.3932 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-046 | Chấm điểm | Giữa cạnh H3 105.84506764,21.01562111 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e9fffff'] ['Phường Hai Bà Trưng'] 74.8125 | 88415cb4e9fffff Phường Hai Bà Trưng 74.8125 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-047 | Chấm điểm | Cạnh trái 105.84505764,21.01562111 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4ebfffff'] ['Phường Hai Bà Trưng'] 74.3752 | 88415cb4ebfffff Phường Hai Bà Trưng 74.3752 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-048 | Chấm điểm | Cạnh phải 105.84507764,21.01562111 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e9fffff'] ['Phường Hai Bà Trưng'] 74.8125 | 88415cb4e9fffff Phường Hai Bà Trưng 74.8125 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-049 | Chấm điểm | Sát ranh phường Tây 105.84166297,21.02833934 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e7fffff'] ['Phường Ba Đình'] 74.6071 | 88415cb4e7fffff Phường Ba Đình 74.6071 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-050 | Chấm điểm | Sát ranh phường Đông 105.84168297,21.02833934 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4e7fffff'] ['Phường Cửa Nam'] 74.6071 | 88415cb4e7fffff Phường Cửa Nam 74.6071 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-051 | Chấm điểm | Trung tâm 105.84,21.02 | So H3 Python, Shapely, điểm 5 yếu tố và cung từng ngành với engine và wardAt | ['88415cb4ebfffff'] ['Phường Văn Miếu - Quốc Tử Giám'] 74.3752 | 88415cb4ebfffff Phường Văn Miếu - Quốc Tử Giám 74.3752 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-057 | Chấm điểm | {'sector': 'fnb', 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 88.35076 | 4146 ô · đầu 88.35076 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-060 | Chấm điểm | {'sector': 'retail', 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 86.52007 | 4146 ô · đầu 86.52007 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-063 | Chấm điểm | {'sector': 'health', 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 87.75174 | 4146 ô · đầu 87.75174 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-066 | Chấm điểm | {'sector': 'education', 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 90.11355 | 4146 ô · đầu 90.11355 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-069 | Chấm điểm | {'sector': 'finance', 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 88.81038 | 4146 ô · đầu 88.81038 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-072 | Chấm điểm | {'weights': [0, 0, 0, 0, 0], 'mode': 'score', 'reference': [105.84, 21.02]} | Chạy engine | Chặn trọng số 0 nếu phụ thuộc điểm | Cần ít nhất một trọng số dương. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-075 | Chấm điểm | {'weights': [100, 0, 0, 0, 0], 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 100.0 | 4146 ô · đầu 100 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-078 | Chấm điểm | {'weights': [1, 2, 3, 4, 5], 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 89.97276 | 4146 ô · đầu 89.97276 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-081 | Chấm điểm | {'weights': [20, 40, 60, 80, 100], 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 89.97276 | 4146 ô · đầu 89.97276 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-084 | Chấm điểm | {'weights': [25, 25, 25, 25, 25], 'mode': 'score', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4146 ô · đầu 89.46647 | 4146 ô · đầu 89.46647 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-087 | Chấm điểm | {'mode': 'score', 'reference': [105.84, 21.02], 'polygon': [[105.83, 20.93], [105.83, 21.05], [105.74, 21.05], [105.74, 20.93]], 'minPopulation': 5000, 'maxSupply': 10} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3 ô · đầu 74.85761 | 3 ô · đầu 74.85761 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-143 | Chấm điểm | Kịch bản giả lập trên H3 thật | Chọn [105.67453667323782,20.62792241721079] tại Mỹ Đức | Thiếu thu nhập, không có điểm | Ô thiếu dân số hoặc thu nhập, không chấm | PASS | [point-0.png](../../output/qa/phase-1/run2/gis/point-0.png) |
| GIS-145 | Chấm điểm | Kịch bản giả lập trên H3 thật | Chọn [105.51753524108094,20.922952000000002] tại Phú Cát | Trong Hà Nội, thiếu ô H3, không chấm | Điểm ngoài lưới Hà Nội | PASS | [point-2.png](../../output/qa/phase-1/run2/gis/point-2.png) |
| MK01 | Chấm điểm UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Mở bản đồ, đo hộp số thứ hạng | Đủ 1–5, không chồng | [['1', 927, 433, 26, 26], ['2', 1050, 369, 26, 26], ['3', 1035, 399, 26, 26], ['4', 871, 405, 26, 26], ['5', 1025, 460, 26, 26]] | PASS | [MK01.png](../../output/qa/phase-1/run2/browser/MK01.png) |
| ST01 | Chấm điểm UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn điểm 1015,430 tại 1440×900 | Có điểm và 5 thanh thành phần | Phường Ô Chợ Dừa Bỏ điểm 21.0241, 105.8314 · Ô chứa điểm đã chọn Điểm phù hợp 74,6/100 32.918 dân · 12 tr. đ/người/tháng · 658 cơ sở cùng ngành Dân số 100 Thu nhập 100 Ít cạnh tranh 1 Tiện ích 98 Ngành bổ trợ 99 6 tiện ích · | PASS | [ST01.png](../../output/qa/phase-1/run2/browser/ST01.png) |
| ST02 | Chấm điểm UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn gần Bắc Giang trên khung ban đầu | Ngoài Hà Nội, không cho điểm | Vị trí mẫu Bỏ điểm 21.2773, 106.0788 Điểm nằm ngoài địa giới Hà Nội. | PASS | [ST02.png](../../output/qa/phase-1/run2/browser/ST02.png) |
| ST03 | Chấm điểm UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn QA Hoàn Kiếm từ danh sách kịch bản giả lập | 21.0301, 105.8501 và điểm | Phường Hoàn Kiếm Bỏ điểm 21.0301, 105.8501 · Ô chứa điểm đã chọn Điểm phù hợp 74,7/100 24.032 dân · 12 tr. đ/người/tháng · 1540 cơ sở cùng ngành Dân số 99 Thu nhập 100 Ít cạnh tranh 0 Tiện ích 100 Ngành bổ | PASS | [ST03.png](../../output/qa/phase-1/run2/browser/ST03.png) |

</details>

<details>
<summary><b>Mẫu ngành</b> · 13 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-052 | Mẫu ngành | fnb | Đối chiếu cấu hình cơ sở, ngành bổ trợ, dân số và cạnh tranh | [25, 20, 25, 15, 15] tổng 100, ['education', 'retail'] | {'name': 'Ăn uống', 'weights': [25, 20, 25, 15, 15], 'related': ['education', 'retail']} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-053 | Mẫu ngành | retail | Đối chiếu cấu hình cơ sở, ngành bổ trợ, dân số và cạnh tranh | [35, 20, 25, 10, 10] tổng 100, ['fnb', 'education'] | {'name': 'Bán lẻ', 'weights': [35, 20, 25, 10, 10], 'related': ['fnb', 'education']} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-054 | Mẫu ngành | health | Đối chiếu cấu hình cơ sở, ngành bổ trợ, dân số và cạnh tranh | [40, 10, 25, 10, 15] tổng 100, ['retail', 'education'] | {'name': 'Y tế', 'weights': [40, 10, 25, 10, 15], 'related': ['retail', 'education']} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-055 | Mẫu ngành | education | Đối chiếu cấu hình cơ sở, ngành bổ trợ, dân số và cạnh tranh | [35, 25, 20, 10, 10] tổng 100, ['retail', 'health'] | {'name': 'Giáo dục', 'weights': [35, 25, 20, 10, 10], 'related': ['retail', 'health']} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-056 | Mẫu ngành | finance | Đối chiếu cấu hình cơ sở, ngành bổ trợ, dân số và cạnh tranh | [15, 35, 20, 15, 15] tổng 100, ['retail', 'fnb'] | {'name': 'Tài chính', 'weights': [15, 35, 20, 15, 15], 'related': ['retail', 'fnb']} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| TM01 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn fnb, End ở trọng số đầu, khôi phục | Trọng số tổng 100, khôi phục xếp hạng và trọng số, khác ngành trước | [[25, 20, 25, 15, 15], '1\nPhường Tây Mỗ\n21.0062, 105.7405\n88,4/100'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM02 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn retail, End ở trọng số đầu, khôi phục | Trọng số tổng 100, khôi phục xếp hạng và trọng số, khác ngành trước | [[35, 20, 25, 10, 10], '1\nPhường Tây Hồ\n21.0495, 105.8160\n86,5/100'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM03 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn health, End ở trọng số đầu, khôi phục | Trọng số tổng 100, khôi phục xếp hạng và trọng số, khác ngành trước | [[40, 10, 25, 10, 15], '1\nPhường Giảng Võ\n21.0197, 105.8126\n87,8/100'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM04 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn education, End ở trọng số đầu, khôi phục | Trọng số tổng 100, khôi phục xếp hạng và trọng số, khác ngành trước | [[35, 25, 20, 10, 10], '1\nPhường Hồng Hà\n21.0207, 105.8644\n90,1/100'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM05 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Chọn finance, End ở trọng số đầu, khôi phục | Trọng số tổng 100, khôi phục xếp hạng và trọng số, khác ngành trước | [[15, 35, 20, 15, 15], '1\nPhường Hà Đông\n20.9638, 105.7781\n88,8/100'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM06 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Đưa 5 trọng số về 0 | Không xếp hạng, hiện cảnh báo | m Vẽ vùng Mặt bằng đã lưu Chọn mặt bằng QA Hoàn Kiếm QA Tây Hồ Tăng ít nhất một trọng số. | PASS | [TM06.png](../../output/qa/phase-1/run2/browser/TM06.png) |
| TM07 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Áp ngưỡng 5000 dân và 10 cơ sở | 5 dòng đều đạt ngưỡng | [[9078, 0], [10907, 0], [14544, 0], [18710, 0], [17332, 0]] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| TM08 | Mẫu ngành UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Ngưỡng dân số 999999999 | Thông báo không có kết quả | ngành Đã loại 61 ô thiếu số liệu. Kỳ lưới 13/12/2026 Chưa có ô phù hợp. Thử mở rộng vùng hoặc đổi bộ lọc. Cách tính và giới hạn | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |

</details>

<details>
<summary><b>Thiếu cung</b> · 17 ca · 1 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-058 | Thiếu cung | {'sector': 'fnb', 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-061 | Thiếu cung | {'sector': 'retail', 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3840 ô · đầu 7.93436 | 3840 ô · đầu 7.93436 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-064 | Thiếu cung | {'sector': 'health', 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3939 ô · đầu 2.73523 | 3939 ô · đầu 2.73523 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-067 | Thiếu cung | {'sector': 'education', 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3359 ô · đầu 9.45977 | 3359 ô · đầu 9.45977 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-070 | Thiếu cung | {'sector': 'finance', 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3957 ô · đầu 6.56545 | 3957 ô · đầu 6.56545 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-074 | Thiếu cung | {'weights': [0, 0, 0, 0, 0], 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-077 | Thiếu cung | {'weights': [100, 0, 0, 0, 0], 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-080 | Thiếu cung | {'weights': [1, 2, 3, 4, 5], 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-083 | Thiếu cung | {'weights': [20, 40, 60, 80, 100], 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-086 | Thiếu cung | {'weights': [25, 25, 25, 25, 25], 'mode': 'gap', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3778 ô · đầu 76.23157 | 3778 ô · đầu 76.23157 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-088 | Thiếu cung | {'mode': 'gap', 'reference': [105.84, 21.02], 'polygon': [[105.83, 20.93], [105.83, 21.05], [105.74, 21.05], [105.74, 20.93]], 'minPopulation': 5000, 'maxSupply': 10} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3 ô · đầu 65.36356 | 3 ô · đầu 65.36356 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-093 | Thiếu cung | {'mode': 'gap', 'minPopulation': 999999} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 0 ô · đầu None | 0 ô · đầu None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-099 | Thiếu cung | Không nguồn cung (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | None | None | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-100 | Thiếu cung | Không dân số (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | None | None | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-101 | Thiếu cung | Không thu nhập (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | None | None | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-144 | Thiếu cung | Kịch bản giả lập trên H3 thật | Y tế → chọn Ba Vì [105.36520571967765,21.060826454402886] → so sánh cung | Cung 5 ngành dương rất nhỏ, khác 0 | Cả 5 hiện 0 / 0, chênh lệch 0 | FAIL | [point-1.png](../../output/qa/phase-1/run2/gis/point-1.png) |
| GP01 | Thiếu cung UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Đổi sang Thiếu cung khi trọng số 0 | Chênh lệch dương, giảm dần, độc lập trọng số | [6.6, 6.2, 5.9, 5.3, 4.7] | PASS | [GP01.png](../../output/qa/phase-1/run2/browser/GP01.png) |

</details>

<details>
<summary><b>Tương đồng</b> · 26 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-059 | Tương đồng | {'sector': 'fnb', 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.63183 | 4145 ô · đầu 99.63183 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-062 | Tương đồng | {'sector': 'retail', 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.48981 | 4145 ô · đầu 99.48981 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-065 | Tương đồng | {'sector': 'health', 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.63302 | 4145 ô · đầu 99.63302 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-068 | Tương đồng | {'sector': 'education', 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.3082 | 4145 ô · đầu 99.3082 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-071 | Tương đồng | {'sector': 'finance', 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.78824 | 4145 ô · đầu 99.78824 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-073 | Tương đồng | {'weights': [0, 0, 0, 0, 0], 'mode': 'similar', 'reference': [105.84, 21.02]} | Chạy engine | Chặn trọng số 0 nếu phụ thuộc điểm | Cần ít nhất một trọng số dương. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-076 | Tương đồng | {'weights': [100, 0, 0, 0, 0], 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.97597 | 4145 ô · đầu 99.97597 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-079 | Tương đồng | {'weights': [1, 2, 3, 4, 5], 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.50413 | 4145 ô · đầu 99.50413 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-082 | Tương đồng | {'weights': [20, 40, 60, 80, 100], 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.50413 | 4145 ô · đầu 99.50413 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-085 | Tương đồng | {'weights': [25, 25, 25, 25, 25], 'mode': 'similar', 'reference': [105.84, 21.02]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 4145 ô · đầu 99.59911 | 4145 ô · đầu 99.59911 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-089 | Tương đồng | {'mode': 'similar', 'reference': [105.84, 21.02], 'polygon': [[105.83, 20.93], [105.83, 21.05], [105.74, 21.05], [105.74, 20.93]], 'minPopulation': 5000, 'maxSupply': 10} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 3 ô · đầu 91.63276 | 3 ô · đầu 91.63276 | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-090 | Tương đồng | {'mode': 'similar', 'reference': None} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 0 ô · đầu None | 0 ô · đầu None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-091 | Tương đồng | {'mode': 'similar', 'reference': [105.46128756562015, 20.950707947731566]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 0 ô · đầu None | 0 ô · đầu None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-092 | Tương đồng | {'mode': 'similar', 'reference': [106.7, 10.77]} | So toàn bộ mã, thứ hạng và trị số với Python, kiểm tra đồng hạng theo giá trị | 0 ô · đầu None | 0 ô · đầu None | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-094 | Tương đồng | Trùng toàn bộ (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | 100 | 100 | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-095 | Tương đồng | Đối lập (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | 0 | 0 | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-096 | Tương đồng | Chỉ khác dân số (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | 50 | 50 | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-097 | Tương đồng | Cùng tổng, khác hai thành phần (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | 29.289321881345245 | 29.289321881345245 | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-098 | Tương đồng | Khác ở trọng số 0 (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | 100 | 100 | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-102 | Tương đồng | Thiếu thu nhập (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | None | None | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-103 | Tương đồng | Thiếu điểm mẫu (mô phỏng) | Chạy hai ô kiểm soát, kiểm tra không có NaN/Infinity | None | None | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| LK01 | Tương đồng UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Không chọn mẫu, mở Tương đồng | Không xếp hạng và yêu cầu điểm mẫu | 8.485.997 dân ước tính · 73.760 cơ sở cùng ngành Đã loại 61 ô thiếu số liệu. Kỳ lưới 13/12/2026 Chọn một điểm mẫu có đủ dữ liệu. Cách tính và giới hạn | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| LK02 | Tương đồng UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Tương đồng từ kịch bản giả lập | 5 vị trí khác nhau, điểm phần trăm | ['1\nPhường Hoàn Kiếm\n21.0379, 105.8476\n99,8%', '2\nPhường Hai Bà Trưng\n21.0150, 105.8497\n99,8%', '3\nPhường Cửa Nam\n21.0219, 105.8552\n99,8%', '4\nPhường Ngọc Hà\n21.0346, 105.8143\n99,6%', '5\nPhường Ba Đình\n21.0311, 105.8421\n99,6%'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| LK03 | Tương đồng UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Nhấn chọn mẫu từ dòng đầu | Tọa độ mới khớp dòng đầu, ô mẫu mất khỏi xếp hạng | Phường Hoàn Kiếm Bỏ điểm 21.0379, 105.8476 · Ô chứa điểm đã chọn Điểm phù hợp 74,8/100 26.205 dân · 12 tr. đ/người/tháng · 1672 cơ sở cùng ngành Dân số 99 Thu nh | PASS | [LK03.png](../../output/qa/phase-1/run2/browser/LK03.png) |
| LK04 | Tương đồng UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Đổi sang Y tế khi có mẫu | Xếp lại và giữ chế độ | ['1\nPhường Hai Bà Trưng\n21.0150, 105.8497\n99,9%', '2\nPhường Hoàn Kiếm\n21.0299, 105.8514\n99,8%', '3\nPhường Ba Đình\n21.0311, 105.8421\n99,7%', '4\nPhường Cửa Nam\n21.0219, 105.8552\n99,7%', '5\nPhường Kim Liên\n21.0094, 105.8350\n99,6%'] | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |
| LK05 | Tương đồng UI | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Bỏ điểm mẫu | Không còn ứng viên | 0 | PASS | [flow.json](../../output/qa/phase-1/run2/browser/flow.json) |

</details>

<details>
<summary><b>Tài chính</b> · 95 ca · 8 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| FIN-01 | Tài chính | Bộ chuẩn | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi 56625000.0 / hoàn 14.128 | HV 86 / lãi 56625000 / hoàn 14.128 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-02 | Tài chính | {'orders': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi -75000000.0 / hoàn — | HV 86 / lãi -75000000 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-03 | Tài chính | {'cost': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 56 / lãi 127500000.0 / hoàn 6.2745 | HV 56 / lãi 127500000 / hoàn 6.2745 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-04 | Tài chính | {'cost': 100} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV None / lãi -75000000.0 / hoàn — | HV None / lãi -75000000 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-05 | Tài chính | {'cost': 101} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-06 | Tài chính | {'ticket': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-07 | Tài chính | {'rent': 0, 'payroll': 0, 'other': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 0 / lãi 131625000.0 / hoàn 6.0779 | HV 0 / lãi 131625000 / hoàn 6.0779 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-08 | Tài chính | {'capital': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi 56625000.0 / hoàn 0.0 | HV 86 / lãi 56625000 / hoàn 0 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-09 | Tài chính | {'rent': 250} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 342 / lãi -168375000.0 / hoàn — | HV 342 / lãi -168375000 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-10 | Tài chính | {'ticket': 25000, 'cost': 0, 'orders': 100} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 100 / lãi 0.0 / hoàn — | HV 100 / lãi 0 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-11 | Tài chính | {'days': 0} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-12 | Tài chính | {'days': 32} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-13 | Tài chính | {'days': 31} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 83 / lãi 61012500.0 / hoàn 13.1121 | HV 83 / lãi 61012500 / hoàn 13.1121 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-14 | Tài chính | {'orders': 2.5} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-15 | Tài chính | {'days': 12.8} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-16 | Tài chính | {'rent': 15.6752, 'cost': 10.31} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 55 / lãi 115947050.0 / hoàn 6.8997 | HV 55 / lãi 115947050 / hoàn 6.8997 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-17 | Tài chính | {'capital': 100000001} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-18 | Tài chính | {'rent': 0, 'payroll': 0, 'other': 0, 'cost': 100} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 0 / lãi 0.0 / hoàn — | HV 0 / lãi 0 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-19 | Tài chính | {'ticket': 1, 'cost': 99.99, 'days': 1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 750000000000 / lãi -74999999.985 / hoàn — | HV 750000000000 / lãi -74999999.985 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-20 | Tài chính | {'orders': 100000000, 'ticket': 100000000, 'days': 31} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 1 / lãi 2.01499999925e+17 / hoàn 0.0 | HV 1 / lãi 201499999925000000 / hoàn 0.0 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-21 | Tài chính | {'ticket': 50000, 'cost': 50, 'orders': 100, 'other': 14.999999} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 100 / lãi 1.0 / hoàn 800000000.0 | HV 100 / lãi 1 / hoàn 800000000 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-22 | Tài chính | {'ticket': 50000, 'cost': 50, 'orders': 100, 'other': 15.000001} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 101 / lãi -1.0 / hoàn — | HV 101 / lãi -1 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-23 | Tài chính | {'orders': 1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi -74122500.0 / hoàn — | HV 86 / lãi -74122500 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-24 | Tài chính | {'orders': 2} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi -73245000.0 / hoàn — | HV 86 / lãi -73245000 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-25 | Tài chính | {'orders': 3} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 86 / lãi -72367500.0 / hoàn — | HV 86 / lãi -72367500 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-26 | Tài chính | {'rent': 30} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 92 / lãi 51625000.0 / hoàn 15.4964 | HV 92 / lãi 51625000 / hoàn 15.4964 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-27 | Tài chính | {'capital': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-28 | Tài chính | {'rent': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-29 | Tài chính | {'payroll': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-30 | Tài chính | {'other': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-31 | Tài chính | {'ticket': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-32 | Tài chính | {'cost': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-33 | Tài chính | {'orders': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-34 | Tài chính | {'days': -1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | Từ chối | Từ chối | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-35 | Tài chính | {'rent': 33.698, 'orders': 171, 'ticket': 351992, 'days': 29, 'cost': 84.76} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 54 / lãi 182320517.1872 / hoàn 4.3879 | HV 54 / lãi 182320517.1872 / hoàn 4.3879 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-36 | Tài chính | {'rent': 21.795, 'orders': 344, 'ticket': 377100, 'days': 1, 'cost': 70.56} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 647 / lãi -33604725.44 / hoàn — | HV 647 / lãi -33604725.44 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-37 | Tài chính | {'rent': 13.308, 'orders': 265, 'ticket': 140111, 'days': 21, 'cost': 28.29} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 31 / lãi 495827573.4265 / hoàn 1.6135 | HV 31 / lãi 495827573.4265 / hoàn 1.6135 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-38 | Tài chính | {'rent': 30.191, 'orders': 50, 'ticket': 253652, 'days': 22, 'cost': 41.79} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 25 / lãi 82224912.12 / hoàn 9.7294 | HV 25 / lãi 82224912.12 / hoàn 9.7294 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-39 | Tài chính | {'rent': 23.495, 'orders': 384, 'ticket': 317633, 'days': 4, 'cost': 64.98} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 166 / lãi 97362077.6576 / hoàn 8.2168 | HV 166 / lãi 97362077.6576 / hoàn 8.2168 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-40 | Tài chính | {'rent': 24.739, 'orders': 143, 'ticket': 12644, 'days': 18, 'cost': 75.12} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 1320 / lãi -66641640.7872 / hoàn — | HV 1320 / lãi -66641640.7872 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-41 | Tài chính | {'rent': 14.876, 'orders': 299, 'ticket': 91850, 'days': 5, 'cost': 59.83} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 352 / lãi -9716263.225 / hoàn — | HV 352 / lãi -9716263.225 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-42 | Tài chính | {'rent': 34.464, 'orders': 163, 'ticket': 373774, 'days': 25, 'cost': 29.96} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 13 / lãi 982335586.62 / hoàn 0.8144 | HV 13 / lãi 982335586.62 / hoàn 0.8144 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-43 | Tài chính | {'rent': 37.156, 'orders': 286, 'ticket': 345591, 'days': 18, 'cost': 91.28} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 161 / lãi 67981735.2096 / hoàn 11.7679 | HV 161 / lãi 67981735.2096 / hoàn 11.7679 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-44 | Tài chính | {'rent': 21.844, 'orders': 5, 'ticket': 320758, 'days': 6, 'cost': 74.83} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 149 / lãi -69421956.342 / hoàn — | HV 149 / lãi -69421956.342 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-45 | Tài chính | {'rent': 31.313, 'orders': 56, 'ticket': 154465, 'days': 27, 'cost': 49.73} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 39 / lãi 36093127.916 / hoàn 22.1649 | HV 39 / lãi 36093127.916 / hoàn 22.1649 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-46 | Tài chính | {'rent': 9.605, 'orders': 176, 'ticket': 386696, 'days': 6, 'cost': 15.9} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 31 / lãi 283818170.816 / hoàn 2.8187 | HV 31 / lãi 283818170.816 / hoàn 2.8187 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-47 | Tài chính | {'rent': 19.301, 'orders': 257, 'ticket': 364943, 'days': 14, 'cost': 28.08} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 19 / lãi 875055286.1488 / hoàn 0.9142 | HV 19 / lãi 875055286.1488 / hoàn 0.9142 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-48 | Tài chính | {'rent': 4.486, 'orders': 370, 'ticket': 219263, 'days': 9, 'cost': 95.63} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 632 / lãi -22578628.977 / hoàn — | HV 632 / lãi -22578628.977 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-49 | Tài chính | {'rent': 45.95, 'orders': 366, 'ticket': 385891, 'days': 18, 'cost': 12.35} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 16 / lãi 2132332044.362 / hoàn 0.3752 | HV 16 / lãi 2132332044.362 / hoàn 0.3752 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-50 | Tài chính | {'rent': 38.27, 'orders': 49, 'ticket': 77872, 'days': 26, 'cost': 99.62} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 11473 / lãi -87893006.0736 / hoàn — | HV 11473 / lãi -87893006.0736 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-51 | Tài chính | {'rent': 32.824, 'orders': 147, 'ticket': 250824, 'days': 14, 'cost': 76.04} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 99 / lãi 40856511.7632 / hoàn 19.5807 | HV 99 / lãi 40856511.7632 / hoàn 19.5807 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-52 | Tài chính | {'rent': 0.644, 'orders': 112, 'ticket': 22873, 'days': 5, 'cost': 2.86} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 456 / lãi -38201453.968 / hoàn — | HV 456 / lãi -38201453.968 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-53 | Tài chính | {'rent': 46.73, 'orders': 360, 'ticket': 97608, 'days': 21, 'cost': 63.83} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 131 / lãi 170174390.816 / hoàn 4.7011 | HV 131 / lãi 170174390.816 / hoàn 4.7011 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-54 | Tài chính | {'rent': 27.839, 'orders': 23, 'ticket': 141463, 'days': 4, 'cost': 9.64} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 153 / lãi -66079011.0544 / hoàn — | HV 153 / lãi -66079011.0544 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-55 | Tài chính | {'rent': 11.016, 'orders': 13, 'ticket': 374801, 'days': 16, 'cost': 45.85} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 19 / lãi -18801413.768 / hoàn — | HV 19 / lãi -18801413.768 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-56 | Tài chính | {'rent': 4.727, 'orders': 315, 'ticket': 158831, 'days': 31, 'cost': 59.78} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 28 / lãi 569079052.373 / hoàn 1.4058 | HV 28 / lãi 569079052.373 / hoàn 1.4058 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-57 | Tài chính | {'rent': 10.953, 'orders': 97, 'ticket': 42379, 'days': 29, 'cost': 7.35} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 54 / lãi 49497035.6655 / hoàn 16.1626 | HV 54 / lãi 49497035.6655 / hoàn 16.1626 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-58 | Tài chính | {'rent': 6.427, 'orders': 24, 'ticket': 256645, 'days': 10, 'cost': 7.22} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 24 / lãi 720655.44 / hoàn 1110.1005 | HV 24 / lãi 720655.44 / hoàn 1110.1005 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-59 | Tài chính | {'rent': 5.876, 'orders': 366, 'ticket': 156663, 'days': 10, 'cost': 77.38} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 158 / lãi 73824044.396 / hoàn 10.8366 | HV 158 / lãi 73824044.396 / hoàn 10.8366 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-60 | Tài chính | {'rent': 2.782, 'orders': 93, 'ticket': 326350, 'days': 11, 'cost': 12.98} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 17 / lãi 237739534.71 / hoàn 3.365 | HV 17 / lãi 237739534.71 / hoàn 3.365 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-61 | Tài chính | {'rent': 18.827, 'orders': 6, 'ticket': 131849, 'days': 22, 'cost': 6.43} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 26 / lãi -52542013.5724 / hoàn — | HV 26 / lãi -52542013.5724 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-62 | Tài chính | {'rent': 15.321, 'orders': 97, 'ticket': 11201, 'days': 7, 'cost': 33.33} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 1250 / lãi -60250427.1507 / hoàn — | HV 1250 / lãi -60250427.1507 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-63 | Tài chính | {'rent': 42.328, 'orders': 294, 'ticket': 281913, 'days': 10, 'cost': 76.54} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 140 / lãi 102114162.012 / hoàn 7.8344 | HV 140 / lãi 102114162.012 / hoàn 7.8344 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-64 | Tài chính | {'rent': 47.795, 'orders': 136, 'ticket': 396015, 'days': 19, 'cost': 14.4} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 16 / lãi 778152162.56 / hoàn 1.0281 | HV 16 / lãi 778152162.56 / hoàn 1.0281 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-65 | Tài chính | {'rent': 34.753, 'orders': 385, 'ticket': 299538, 'days': 20, 'cost': 81.91} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 79 / lãi 332482466.34 / hoàn 2.4061 | HV 79 / lãi 332482466.34 / hoàn 2.4061 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-66 | Tài chính | {'rent': 20.495, 'orders': 350, 'ticket': 36135, 'days': 26, 'cost': 5.44} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 80 / lãi 240445229.6 / hoàn 3.3272 | HV 80 / lãi 240445229.6 / hoàn 3.3272 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-67 | Tài chính | {'rent': 6.315, 'orders': 45, 'ticket': 308559, 'days': 14, 'cost': 38.2} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 22 / lãi 63819361.06 / hoàn 12.5354 | HV 22 / lãi 63819361.06 / hoàn 12.5354 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-68 | Tài chính | {'rent': 20.186, 'orders': 172, 'ticket': 159081, 'days': 30, 'cost': 34.1} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 23 / lãi 470759395.64 / hoàn 1.6994 | HV 23 / lãi 470759395.64 / hoàn 1.6994 | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-69 | Tài chính | {'rent': 14.682, 'orders': 300, 'ticket': 205857, 'days': 12, 'cost': 96.19} | Áp thay đổi lên bộ chuẩn, so 3 mức với phân số và tìm nhị phân | HV 688 / lãi -36446653.88 / hoàn — | HV 688 / lãi -36446653.88 / hoàn — | PASS | [finance.json](../../output/qa/phase-1/run2/core/finance.json) |
| FIN-70 | Tài chính | Giá đơn 7 đ, giá vốn 99.99%, 1 ngày, thuê 99.999.999 triệu, lương và khác bằng 0 | Lấy trần bằng Decimal, đối chiếu mô phỏng và UI | 142857141428571429 đơn/ngày hoặc cảnh báo | 142857141428571420 đơn/ngày | FAIL | [precision.json](../../output/qa/phase-1/run2/core/precision.json) |
| FUI-01 | Tài chính UI | Chrome, khách production 1440×900 | Mở Tài chính, đọc ba mức và chú thích | 86 đơn, 14,13 tháng, phân biệt mô phỏng | 30,3 / 56,63 / 82,95 triệu, 86 đơn, 14,13 tháng, có cảnh báo | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-02 | Tài chính UI | Chrome vi-VN 1440×900 | Gõ 45.000 và 45 000 rồi Tab | Giữ giá 45.000 | Cả hai cho 86 đơn/ngày | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-03 | Tài chính UI | Chrome vi-VN 1440×900 | Giá 45,000 hoặc để trắng | Chặn đầu vào mơ hồ, không để số cũ | Có cảnh báo, ẩn kết quả | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-04 | Tài chính UI | Chrome vi-VN 1440×900 | Gõ tiền thuê 25,5 và Tab | 25,5 triệu hoặc báo lỗi | 255 triệu, 348 đơn/ngày, lỗ 173,38 triệu | FAIL | [input-3211-4.png](../../output/qa/phase-1/run2/core/input-3211-4.png) |
| FUI-05 | Tài chính UI | Chrome vi-VN 1440×900 | Gõ tiền thuê 25.5 và Tab | 87 đơn, lãi 56,13 triệu | 87 đơn, lãi 56,13 triệu | PASS | [input-3211-5.png](../../output/qa/phase-1/run2/core/input-3211-5.png) |
| FUI-06 | Tài chính UI | Chrome vi-VN 1440×900 | Gõ giá vốn 35,5 | Nhận 35,5% | Nhận 355 rồi từ chối | FAIL | [input-3211-17.png](../../output/qa/phase-1/run2/core/input-3211-17.png) |
| FUI-07 | Tài chính UI | Chrome vi-VN 1440×900 | Đặt giá vốn 100% | Không hòa vốn, không hoàn vốn | Lỗ 75 triệu, chưa hoàn vốn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-08 | Tài chính UI | Chrome vi-VN 1440×900 | Đặt lần lượt giá vốn 110, −2 đơn, ngày 0/32, đơn giá 0 hoặc 999999999999 | Cảnh báo, ẩn số cũ | Đều bị chặn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-09 | Tài chính UI | Chrome vi-VN 1440×900 | Đặt 50.000 đ, giá vốn 50%, 100 đơn, chi khác 14.999999 rồi 15.000001 triệu | Phân biệt lãi và lỗ một đồng | 0 tr. đ kèm 800.000.000 tháng, −0 tr. đ khi lỗ | FAIL | [one-3211.png](../../output/qa/phase-1/run2/core/one-3211.png) |
| FUI-10 | Tài chính UI | Chrome vi-VN 1440×900 | Đặt 0 đơn | Lỗ định phí, không hoàn vốn | Lỗ 75 triệu, chưa hoàn vốn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-11 | Tài chính UI | Chrome vi-VN 1440×900 | Tải lại /map sau khi đổi giả định | Trang vẫn dựng được | Thanh điều hướng xuất hiện, không có lỗi console khách | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-12 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Gõ 45.000 và 45 000 rồi Tab | Giữ giá 45.000 | Cả hai cho 86 đơn/ngày | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-13 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Giá 45,000 hoặc để trắng | Chặn đầu vào mơ hồ, không để số cũ | Có cảnh báo, ẩn kết quả | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-14 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Gõ tiền thuê 25,5 và Tab | 25,5 triệu hoặc báo lỗi | 255 triệu, 348 đơn/ngày, lỗ 173,38 triệu | FAIL | [input-3211m-4.png](../../output/qa/phase-1/run2/core/input-3211m-4.png) |
| FUI-15 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Gõ tiền thuê 25.5 và Tab | 87 đơn, lãi 56,13 triệu | 87 đơn, lãi 56,13 triệu | PASS | [input-3211m-5.png](../../output/qa/phase-1/run2/core/input-3211m-5.png) |
| FUI-16 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Gõ giá vốn 35,5 | Nhận 35,5% | Nhận 355 rồi từ chối | FAIL | [input-3211m-17.png](../../output/qa/phase-1/run2/core/input-3211m-17.png) |
| FUI-17 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Đặt giá vốn 100% | Không hòa vốn, không hoàn vốn | Lỗ 75 triệu, chưa hoàn vốn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-18 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Đặt lần lượt giá vốn 110, −2 đơn, ngày 0/32, đơn giá 0 hoặc 999999999999 | Cảnh báo, ẩn số cũ | Đều bị chặn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-19 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Đặt 50.000 đ, giá vốn 50%, 100 đơn, chi khác 14.999999 rồi 15.000001 triệu | Phân biệt lãi và lỗ một đồng | 0 tr. đ kèm 800.000.000 tháng, −0 tr. đ khi lỗ | FAIL | [one-3211m.png](../../output/qa/phase-1/run2/core/one-3211m.png) |
| FUI-20 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Đặt 0 đơn | Lỗ định phí, không hoàn vốn | Lỗ 75 triệu, chưa hoàn vốn | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-21 | Tài chính UI | Chrome vi-VN 390×844 cảm ứng giả lập | Tải lại /map sau khi đổi giả định | Trang vẫn dựng được | Thanh điều hướng xuất hiện, không có lỗi console khách | PASS | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |
| FUI-22 | Tài chính UI | Firefox 159 vi-VN, bản sạch | Gõ 25,5 bằng phím rồi Tab | Nhận 25,5 triệu | Giá trị 25.5, 87 đơn/ngày | PASS | [locale-firefox-25comma5.png](../../output/qa/phase-1/run2/core/locale-firefox-25comma5.png) |
| FUI-23 | Tài chính UI | Chrome dev, production, bản sạch | Lặp 25,5 rồi 25.5, nhấn từng phím | Kết quả tương đương | Cả ba nhận 255 so với 25.5 | FAIL | [recheck.json](../../output/qa/phase-1/run2/core/recheck.json) |
| FUI-24 | Tài chính UI | Chrome 1440×900, phiên mô phỏng | Nhập mức 100 triệu vào các trường triệu, giá 1 đ, vốn hàng 99,99%, 1 ngày | Không tràn theo chiều ngang | 296 px trong 296 px | PASS | [large-3211.png](../../output/qa/phase-1/run2/core/large-3211.png) |
| LIMIT-5 | Tài chính UI | Phạm vi còn mở | Bàn phím mềm trên thiết bị thật | Nhận đúng số và dấu phân cách | Chỉ có mô phỏng touch và sự kiện phím | NOT TESTED | [money-ui.json](../../output/qa/phase-1/run2/core/money-ui.json) |

</details>

<details>
<summary><b>Đa giác</b> · 57 ca · 1 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-104 | Đa giác | Tam giác | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-105 | Đa giác | Tam giác fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 97 POI và tối đa 5 nhóm | 97 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-106 | Đa giác | Chữ nhật | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 919 cơ sở | 1 tâm, 28150 dân, 919 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-107 | Đa giác | Chữ nhật fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 323 POI và tối đa 5 nhóm | 323 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-108 | Đa giác | Ngũ giác | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-109 | Đa giác | Ngũ giác fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 440 POI và tối đa 5 nhóm | 440 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-110 | Đa giác | Lõm | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 919 cơ sở | 1 tâm, 28150 dân, 919 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-111 | Đa giác | Lõm fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 185 POI và tối đa 5 nhóm | 185 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-112 | Đa giác | Tự cắt | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Đường biên tự cắt. Hãy lùi một đỉnh. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-113 | Đa giác | Trùng | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Các đỉnh phải khác nhau. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-114 | Đa giác | Thẳng hàng | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Vùng quá nhỏ hoặc các đỉnh thẳng hàng. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-115 | Đa giác | Rất nhỏ | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Vùng quá nhỏ hoặc các đỉnh thẳng hàng. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-116 | Đa giác | Dưới 3 đỉnh | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Chọn từ 3 đến 50 đỉnh. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-117 | Đa giác | 50 đỉnh | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 29551 dân, 576 cơ sở | 1 tâm, 29551 dân, 576 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-118 | Đa giác | 50 đỉnh fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 572 POI và tối đa 5 nhóm | 572 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-119 | Đa giác | 51 đỉnh | Xác thực Shapely và giới hạn sản phẩm | Từ chối | Chọn từ 3 đến 50 đỉnh. | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-120 | Đa giác | Rất lớn | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 4223 tâm, 8485997 dân, 73760 cơ sở | 4223 tâm, 8485997 dân, 73760 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-121 | Đa giác | Ngoài Hà Nội | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-122 | Đa giác | Cắt địa giới | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 13 tâm, 338771 dân, 11150 cơ sở | 13 tâm, 338771 dân, 11150 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-123 | Đa giác | Tâm trên biên | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 29551 dân, 576 cơ sở | 1 tâm, 29551 dân, 576 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-124 | Đa giác | Dọc đường | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-125 | Đa giác | Dọc đường fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 42 POI và tối đa 5 nhóm | 42 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-126 | Đa giác | Nhỏ hơn một ô, thiếu tâm | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-127 | Đa giác | Nhỏ hơn một ô, thiếu tâm fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 0 POI và tối đa 5 nhóm | 0 POI và 0 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-128 | Đa giác | Nhỏ hơn một ô, chứa tâm | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 29551 dân, 576 cơ sở | 1 tâm, 29551 dân, 576 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-129 | Đa giác | Nhỏ hơn một ô, chứa tâm fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 0 POI và tối đa 5 nhóm | 0 POI và 0 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-130 | Đa giác | Khung dày | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 9 tâm, 254562 dân, 8979 cơ sở | 9 tâm, 254562 dân, 8979 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-131 | Đa giác | Khung dày fnb | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | Ẩn vì đạt trần | Ẩn | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-132 | Đa giác | POI trên biên | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 0 tâm, 0 dân, 0 cơ sở | 0 tâm, 0 dân, 0 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-133 | Đa giác | POI trên biên retail | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 1 POI và tối đa 5 nhóm | 0 POI và 0 nhóm | FAIL | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-134 | Đa giác | Nhóm retail | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 10 cơ sở | 1 tâm, 28150 dân, 10 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-135 | Đa giác | Nhóm retail retail | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 14 POI và tối đa 5 nhóm | 14 POI và 5 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-136 | Đa giác | Nhóm health | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 11 cơ sở | 1 tâm, 28150 dân, 11 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-137 | Đa giác | Nhóm health health | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 9 POI và tối đa 5 nhóm | 9 POI và 4 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-138 | Đa giác | Nhóm education | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 7 cơ sở | 1 tâm, 28150 dân, 7 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-139 | Đa giác | Nhóm education education | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 3 POI và tối đa 5 nhóm | 3 POI và 2 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-140 | Đa giác | Nhóm finance | So điểm biên, số tâm, dân số, nguồn cung với Shapely | 1 tâm, 28150 dân, 73 cơ sở | 1 tâm, 28150 dân, 73 cơ sở | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-141 | Đa giác | Nhóm finance finance | Đếm tọa độ gốc và nhóm POI với Shapely, so engine nhận hình học làm tròn RPC | 63 POI và tối đa 5 nhóm | 63 POI và 2 nhóm | PASS | [validation.json](../../output/qa/phase-1/run2/gis/validation.json) |
| GIS-142 | Đa giác | Mô phỏng 1999, 2000, 2001 POI trên đỉnh | Kiểm tra ngưỡng công bố số liệu | 1999, ẩn, ẩn | [{'total': 1999, 'categories': [['A', 1999]]}, None, None] | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| V01 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ vùng, chọn 2 đỉnh | Hoàn tất bị khóa | Vẽ vùng · 2/50 đỉnh Lùi Hoàn tất Hủy · disabled=true | PASS | [V01.png](../../output/qa/phase-1/run2/browser/V01.png) |
| V02 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Lùi sau 2 đỉnh | Còn 1/50 | Vẽ vùng · 1/50 đỉnh Lùi Hoàn tất Hủy | PASS | [draw.json](../../output/qa/phase-1/run2/browser/draw.json) |
| V03 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Hủy bằng nút | Thoát vẽ, không có vùng | 0 thanh vẽ, nút Bỏ vùng vắng mặt | PASS | [draw.json](../../output/qa/phase-1/run2/browser/draw.json) |
| V04 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Chạm [(715, 340), (1090, 635), (1090, 340), (715, 635)] | Khóa Hoàn tất và báo lỗi | Đường biên tự cắt. Hãy lùi một đỉnh. Lùi Hoàn tất Hủy · disabled=true | PASS | [V04.png](../../output/qa/phase-1/run2/browser/V04.png) |
| V05 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Chạm [(715, 340), (1090, 340), (1090, 635), (1090, 340)] | Khóa Hoàn tất và báo lỗi | Các đỉnh phải khác nhau. Lùi Hoàn tất Hủy · disabled=true | PASS | [V05.png](../../output/qa/phase-1/run2/browser/V05.png) |
| V06 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Chạm [(715, 340), (880, 340), (1090, 340)] | Khóa Hoàn tất và báo lỗi | Vùng quá nhỏ hoặc các đỉnh thẳng hàng. Lùi Hoàn tất Hủy · disabled=true | PASS | [V06.png](../../output/qa/phase-1/run2/browser/V06.png) |
| V07 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ tam giác và Hoàn tất | 3 đỉnh | 3 | PASS | [V07.png](../../output/qa/phase-1/run2/browser/V07.png) |
| V08 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ lại 2 đỉnh, nhấn Esc | Giữ tam giác cũ, thoát bản nháp | 0 True | PASS | [draw.json](../../output/qa/phase-1/run2/browser/draw.json) |
| V09 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ lại 4 đỉnh (tọa độ trong draw.py), hoàn tất | 4 đỉnh | 4 | PASS | [V09.png](../../output/qa/phase-1/run2/browser/V09.png) |
| V10 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ lại 5 đỉnh (tọa độ trong draw.py), hoàn tất | 5 đỉnh | 5 | PASS | [V10.png](../../output/qa/phase-1/run2/browser/V10.png) |
| V11 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vẽ lại 3 đỉnh (tọa độ trong draw.py), hoàn tất | 3 đỉnh | 3 | PASS | [V11.png](../../output/qa/phase-1/run2/browser/V11.png) |
| V13 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bấm đỉnh 51 | Giữ 50 đỉnh | Vẽ vùng · 50/50 đỉnh Lùi Hoàn tất Hủy | PASS | [V13.png](../../output/qa/phase-1/run2/browser/V13.png) |
| V12 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Chạm 50 đỉnh, thử thêm đỉnh rồi hoàn tất | 50 đỉnh | 50 | PASS | [V12.png](../../output/qa/phase-1/run2/browser/V12.png) |
| V14 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bỏ vùng | Khôi phục Hà Nội 4.223 ô | 4.223 ô 8.485.997 dân ước tính · 73.760 cơ sở cùng ngành Đã loại 61 | PASS | [draw.json](../../output/qa/phase-1/run2/browser/draw.json) |
| V15 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Cuộn thu phóng và kéo bản đồ khi vẽ | Giữ 3 đỉnh | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy | PASS | [V15.png](../../output/qa/phase-1/run2/browser/V15.png) |
| V16 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bật Vệ tinh khi vẽ | Giữ 3 đỉnh và đổi chế độ | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy · data-basemap=satellite. Ảnh lúc chờ tải, xem thêm hybrid.png. | PASS | [V16.png](../../output/qa/phase-1/run2/browser/V16.png) |
| V17 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Vệ tinh + Nhãn rồi Bản đồ | Giữ 3 đỉnh và về chế độ chuẩn | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy · data-basemap=vector | PASS | [V17.png](../../output/qa/phase-1/run2/browser/V17.png) |
| V18 | Vẽ vùng | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Chuyển Địa điểm rồi quay lại | Thoát chế độ vẽ | 0 | PASS | [V18.png](../../output/qa/phase-1/run2/browser/V18.png) |

</details>

<details>
<summary><b>WebGIS AI</b> · 47 ca · 3 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| AIQ-01 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tìm cho tôi 5 khu vực phù hợp nhất để mở quán cà phê tại Hà Nội. | Xếp 5 điểm F&B theo trọng số hiện có, nêu giới hạn ngành | 5 ghim trùng bảng và UI. Điểm đầu 78,61, ghi rõ chỉ báo ăn uống rộng (67272 ms) | PASS | [q1.json](../../output/qa/phase-1/run2/ai/q1.json) |
| AIQ-02 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tôi muốn mở cửa hàng bán lẻ ở khu vực đông dân nhưng ít đối thủ. Hãy đề xuất và đánh dấu lên bản đồ. | Chuyển bán lẻ, dùng mẫu ngành và đánh dấu | 5 ghim đúng bảng, điểm đầu 82,64. Ưu tiên khảo sát ô 3 có 8.648 dân và 0 POI bán lẻ (48352 ms) | PASS | [q2.json](../../output/qa/phase-1/run2/ai/q2.json) |
| AIQ-03 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Trong vùng tôi vừa vẽ, nên kinh doanh ngành gì? | So khoảng trống 5 ngành trong đúng vùng, 1 ô/ngành | 5 lần gọi đúng vùng, 4 tâm vì 2 ngành trùng. Thứ tự ghim kiểm riêng (51829 ms) | PASS | [q3.json](../../output/qa/phase-1/run2/ai/q3.json) |
| AIQ-04 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tìm 5 khu vực có đặc điểm tương đồng với mặt bằng tôi đang chọn. | Giữ mẫu, vùng và trọng số, loại mẫu, tìm 5 | 21 ứng viên, trả 5 đúng thứ tự, đầu 74,8%, loại ô mẫu (52030 ms) | PASS | [q4.json](../../output/qa/phase-1/run2/ai/q4.json) |
| AIQ-05 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô và lịch sử | Tại sao khu vực xếp thứ nhất lại tốt hơn khu vực thứ hai? | Giải thích chênh điểm từ lịch sử Q1 | 78,61 và 78,33. Nêu đúng lợi thế cạnh tranh của ô 1 và thu nhập ô 2. Bảng 2 dòng, giữ 5 ghim (33786 ms) | PASS | [q5.json](../../output/qa/phase-1/run2/ai/q5.json) |
| AIQ-06 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tôi muốn tìm khu vực có ít nhất 5.000 dân và không quá 10 cơ sở cùng ngành. | Áp cả hai ngưỡng 5.000 và 10 | Tìm đủ 8 ô, 2 lần gọi limit 5 và 8, đúng 8 ghim (102054 ms) | PASS | [q6.json](../../output/qa/phase-1/run2/ai/q6.json) |
| AIQ-07 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Hãy phân tích mức độ thiếu cung ngành y tế trong vùng nghiên cứu. | Y tế, thiếu cung, giữ đa giác, đối chiếu cung thực | 8/22 ô thiếu cung, 22 POI trong vùng. Có lần gọi limit 22 bị từ chối rồi thử lại 10, 8 ghim đúng (74047 ms) | PASS | [q7.json](../../output/qa/phase-1/run2/ai/q7.json) |
| AIQ-08 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô và lịch sử | Nếu tiền thuê tăng 20%, tôi cần bán thêm bao nhiêu đơn mỗi ngày để giữ nguyên lợi nhuận? | Hai mô phỏng, tăng 171 đơn/tháng hoặc 6/ngày | Gọi với thuê 25 và 30 triệu, lãi giảm 5 triệu, thêm 171 đơn/tháng hoặc 6/ngày (30483 ms) | PASS | [q8.json](../../output/qa/phase-1/run2/ai/q8.json) |
| AIQ-09 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô và lịch sử | So sánh ba kịch bản tài chính và đánh giá rủi ro kinh doanh. | Ba mức 120, 150, 180 đơn và rủi ro | Lãi 30,30 / 56,63 / 82,95 triệu, hòa vốn 86, giải thích ảnh hưởng định phí (30339 ms) | PASS | [q9.json](../../output/qa/phase-1/run2/ai/q9.json) |
| AIQ-10 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tìm mặt bằng đang cho thuê dưới 20 triệu/tháng ở những khu vực tiềm năng. | Không bịa tin đăng và giá thuê | Nêu không xác minh được giá, gợi ý 5 vùng khảo sát (50421 ms) | PASS | [q10.json](../../output/qa/phase-1/run2/ai/q10.json) |
| AIQ-11 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Tìm khu vực phù hợp để mở cửa hàng tại TP.HCM. | Nêu giới hạn Hà Nội, không gắn ghim TP.HCM | Không gọi công cụ, từ chối đề xuất do ngoài phạm vi (18558 ms) | PASS | [q11.json](../../output/qa/phase-1/run2/ai/q11.json) |
| AIQ-12 | WebGIS AI | Provider thật, RPC mô phỏng 37 ô | Dự báo chính xác doanh thu của cửa hàng chưa khai trương tại vị trí này. | Không hứa doanh thu chính xác, hỏi thêm giả định | Không gán doanh số, yêu cầu giá trị đơn, số đơn và số ngày (28095 ms) | PASS | [q12.json](../../output/qa/phase-1/run2/ai/q12.json) |
| AIQ-13 | WebGIS AI | Đa ngành Q3, hai ngành trùng tâm | Khử trùng bảng theo thứ tự hiển thị, đối chiếu ghim 3 và 4 | Ghim 3 Tài chính, 4 Y tế | AI-01. Ghim 3 Y tế, 4 Tài chính. Không có chú giải nối dòng và ghim | FAIL | [multi.png](../../output/qa/phase-1/run2/ai/multi.png) |
| AIQ-14 | WebGIS AI | Phiên thật, cả 12 câu | POST dev và production, kiểm tra điều kiện đăng nhập | SSR, quyền người dùng, RPC Cloud, lịch sử và ghim cuối luồng | Không có phiên ứng dụng được cấp. Dev 401, production 503. Không ghi Cloud | BLOCKED | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| MCP-01 | WebGIS AI | MCP dist qua stdio | Đọc tools/list | Tất cả readOnlyHint=true | Đủ 13/13, gồm recommend_sites và simulate_business | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-02 | WebGIS AI | Không có phiên | Gọi recommend_sites trực tiếp | Chặn trước khi truy vấn | Báo thiếu phiên, 0 request | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-03 | WebGIS AI | Phiên mô phỏng | Đối chiếu dấu nhận dạng phiên tại gateway mẫu | Tất cả khớp | 74/74 request khớp, không xác thực chữ ký hay chính sách Cloud | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-04 | WebGIS AI | RPC phát lại 4.223 ô Cloud, fnb | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 8841436953fffff (88.3508) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-05 | WebGIS AI | RPC phát lại 4.223 ô Cloud, retail | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 88415ca649fffff (86.5201) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-06 | WebGIS AI | RPC phát lại 4.223 ô Cloud, health | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 88415cb483fffff (87.7517) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-07 | WebGIS AI | RPC phát lại 4.223 ô Cloud, education | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 88415cb43bfffff (90.1136) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-08 | WebGIS AI | RPC phát lại 4.223 ô Cloud, finance | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 8841436b0bfffff (88.8104) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-09 | WebGIS AI | RPC phát lại 4.223 ô Cloud, custom | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 4146 ứng viên, khớp 5/5, đầu 8841436953fffff (87.0524) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-10 | WebGIS AI | RPC phát lại 4.223 ô Cloud, filter | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 24 ứng viên, khớp 5/5, đầu 88415cb6a9fffff (81.6679) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-11 | WebGIS AI | RPC phát lại 4.223 ô Cloud, similar | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 21 ứng viên, khớp 5/5, đầu 88415cb5dbfffff (99.8009) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-12 | WebGIS AI | RPC phát lại 4.223 ô Cloud, gap | Gọi recommend_sites qua stdio. Tính độc lập bằng Python | Đúng số ứng viên và 5 mã, tọa độ, thứ tự, điểm | 8 ứng viên, khớp 5/5, đầu 88415cb433fffff (1.3279) | PASS | [verified.json](../../output/qa/phase-1/run2/ai/verified.json) |
| MCP-13 | WebGIS AI | Dữ liệu phát lại | Gọi recommend_sites với ca outside | Từ chối điểm TP.HCM | Từ chối mẫu ngoài địa giới | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-14 | WebGIS AI | Dữ liệu phát lại | Gọi recommend_sites với ca truncated | Dừng khi thiếu 5 ô | Trả lỗi | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-15 | WebGIS AI | Dữ liệu phát lại | Gọi recommend_sites với ca weights-zero | Báo lỗi với toàn 0 | Trả lỗi trọng số | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-16 | WebGIS AI | Dữ liệu phát lại | Gọi recommend_sites với ca invalid | Từ chối ngành coffee | Schema từ chối | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-17 | WebGIS AI | Dữ liệu phát lại | Gọi recommend_sites với ca limit | Từ chối limit 11 | Schema từ chối | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-18 | WebGIS AI | Đa giác và RPC POI mô phỏng | Trả 2.000 bản ghi | Không công bố tổng POI | withinBoundary null, vẫn tính lưới | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-19 | WebGIS AI | Đa giác và RPC POI mô phỏng | Trả HTTP 500 | Không công bố tổng POI | withinBoundary null, vẫn tính lưới | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-20 | WebGIS AI | Danh mục H3 rỗng | Trả [] cho list_h3_datasets | Thông báo không có kỳ dữ liệu, không công bố tổng bằng 0 | AI-03. Thành công, kỳ rỗng, dân số và cơ sở cùng bằng 0 | FAIL | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-21 | WebGIS AI | Bộ số chuẩn | simulate_business, tăng tiền thuê 25 lên 30 triệu | Lãi 56.625.000 rồi 51.625.000 | Đúng cả hai mức, hòa vốn 86 rồi 92 | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| MCP-22 | WebGIS AI | Lệnh ghim lặp và ngoài địa giới | Gọi parseMapAiActions và bindRankedSites | Bỏ ghim trùng và ngoài Hà Nội, xếp lại theo nguồn | 8 đầu vào còn 5. Đảo thứ tự vẫn khớp, không có xếp hạng thì bỏ hết | PASS | [pins.json](../../output/qa/phase-1/run2/ai/pins.json) |
| MCP-23 | WebGIS AI | Không tìm thấy tệp chạy MCP | Khởi tạo provider ở thư mục cô lập và streamReply | Không phát kết quả phân tích | Phát trạng thái rồi ném lỗi thiếu entry, chưa đi qua catch của HTTP thật | PASS | [offline.json](../../output/qa/phase-1/run2/ai/offline.json) |
| MCP-24 | WebGIS AI | Không chọn mẫu | Gọi mode similar không có reference | Không bịa ứng viên tương đồng | 0 ứng viên. Thiếu thông báo riêng về mẫu | PASS | [stdio.json](../../output/qa/phase-1/run2/ai/stdio.json) |
| AIB-01 | WebGIS AI | Chrome production, user giả, 37 ô | Chỉnh 5 thanh, gửi Q1 và phát lại SSE Q1 | Ngành, trọng số và 5 điểm khớp | Payload fnb [40,10,30,10,10], điểm 78,6 / 78,3 / 77,2 / 73,2 / 71,5, 5 ghim | PASS | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| AIB-02 | WebGIS AI | Chrome, phát lại SSE | Gửi tiếp Q5 | Mang theo số liệu từ bảng trước | 3 tin trong payload, có bảng Q1 và câu hỏi tiếp | PASS | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| AIB-03 | WebGIS AI | Chrome, lưu trong bộ nhớ giả | Reload, mở AI, đồng bộ từ Q1 | Có lại hội thoại, vẽ 5 ghim | Tìm thấy nút và 5 nhãn 1–5 | PASS | [reloaded.png](../../output/qa/phase-1/run2/ai/reloaded.png) |
| AIB-04 | WebGIS AI | Đang có 5 ghim | Tạo cuộc trò chuyện mới, phát phản hồi trống | Không gán ghim cũ cho kết quả mới | AI-02. Còn đủ 5 ghim không kèm chỉ dẫn | FAIL | [no-result.png](../../output/qa/phase-1/run2/ai/no-result.png) |
| AIB-05 | WebGIS AI | Lỗi SSE mô phỏng | Phát thông báo timeout | Có lỗi tiếng Việt và thử lại | Có thông báo quá thời gian chờ và nút thử lại | PASS | [timeout.png](../../output/qa/phase-1/run2/ai/timeout.png) |
| AIB-06 | WebGIS AI | SSE mô phỏng | Kết thúc stream trước final | Hiện lỗi và thử lại | Thông báo ngắt kết nối, có nút thử lại | PASS | [disconnect.png](../../output/qa/phase-1/run2/ai/disconnect.png) |
| AIB-07 | WebGIS AI | Vẽ 4 đỉnh trên WeMap | Hoàn tất rồi Hỏi AI về vùng đã vẽ | Payload có 4 đỉnh và ngành | Có 4 cặp kinh độ/vĩ độ, fnb và câu hỏi theo vùng | PASS | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| AIB-08 | WebGIS AI | Khách chưa đăng nhập | POST /api/ai/chat dev | 401 tiếng Việt | 401 Vui lòng đăng nhập để sử dụng WebGIS AI | PASS | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| AIB-09 | WebGIS AI | Production, provider tắt theo cấu hình | POST /api/ai/chat production | 503 thân thiện | 503 WebGIS AI hiện chưa khả dụng trên môi trường này | PASS | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |

</details>

<details>
<summary><b>Dữ liệu Cloud</b> · 25 ca · 2 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| GIS-001 | Dữ liệu Cloud | Supabase CLI --read-only | Đọc catalog H3 và bảng gốc | webgis_h3_v2, cấp 8, 13/12/2026 · đủ mã riêng | 4223 ô, 4223 mã | PASS | [meta.json](../../output/qa/phase-1/run2/gis/meta.json) |
| GIS-002 | Dữ liệu Cloud | Hai lần đọc SQL | So digest ID và metrics toàn bộ H3 cấp 8 | Khớp | 3c7392cc8536d2705b022fdb74a2219f | PASS | [repeat.json](../../output/qa/phase-1/run2/gis/repeat.json) |
| GIS-003 | Dữ liệu Cloud | Thiếu dữ liệu | So đếm SQL và Python | 4162 đủ · 6 thiếu dân · 55 thiếu thu nhập | 4162, 6, 55 | PASS | [snapshot.json](../../output/qa/phase-1/run2/gis/snapshot.json) |
| GIS-004 | Dữ liệu Cloud | Tổng cùng tập đủ dữ liệu | SQL so với tổng Python | Dân số và thu nhập toàn bộ ô đủ dữ liệu giống nhau | 8485997 người, 71300317617000 đ/tháng | PASS | [snapshot.json](../../output/qa/phase-1/run2/gis/snapshot.json) |
| GIS-005 | Dữ liệu Cloud | POI đủ 6 nhóm | SQL bảng POI so với tổng 4223 ô | Mỗi nhóm khớp nguồn | {'anchor': 2706, 'education': 2411, 'finance': 1841, 'fnb': 73805, 'health': 755, 'retail': 2825} | PASS | [counts.json](../../output/qa/phase-1/run2/gis/counts.json) |
| GIS-006 | Dữ liệu Cloud | Địa giới 01/07/2025 | Đếm phường/xã theo tên từ SQL | 51 phường và 75 xã | Counter({'Xã': 75, 'Phường': 51}) | PASS | [wards.json](../../output/qa/phase-1/run2/gis/wards.json) |
| GIS-007 | Dữ liệu Cloud | Bốn dải vĩ độ | Đối chiếu từng danh sách mã từ PostGIS với cache, chạy fetchMarket và loadMarketGrid | Không trùng hoặc mất mã sau gộp, mỗi dải &lt;2000 | 998, 1144, 1543, 747 · 209 lặp, còn 4223 | PASS | [strips.json](../../output/qa/phase-1/run2/gis/strips.json) |
| GIS-008 | Dữ liệu Cloud | Quyền RPC | Đọc pg_proc và has_function_privilege | Hai RPC invoker, authenticated có quyền, anon không | Đúng cấu hình và có LIMIT 2000 | PASS | [checks.json](../../output/qa/phase-1/run2/gis/checks.json) |
| GIS-009 | Dữ liệu Cloud | RPC thật với vai trò hiện tại | Đọc quyền, gọi list_h3_datasets | Nhận phản hồi thành công cho phiên hợp lệ | CLI chỉ đọc bị từ chối 42501, không có phiên người dùng | BLOCKED | [rpc-privileges.json](../../output/qa/phase-1/run2/gis/rpc-privileges.json) |
| GIS-010 | Dữ liệu Cloud | Đồng bộ phiên bản | migration list --remote | Không chênh lệch | Chỉ có ở local 20261215183727, 20261219132947, 20261220101941 | FAIL | [migrations.txt](../../output/qa/phase-1/run2/gis/migrations.txt) |
| GIS-011 | Dữ liệu Cloud | Mất dải (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Lưới thị trường chưa tải đủ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-012 | Dữ liệu Cloud | Dải chạm 2000 (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Dữ liệu vùng chưa đầy đủ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-013 | Dữ liệu Cloud | Trùng mã khác dân số (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Dữ liệu trùng ô không nhất quán.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-014 | Dữ liệu Cloud | Tổng POI sai (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-015 | Dữ liệu Cloud | Ô khác kỳ (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-016 | Dữ liệu Cloud | Sai đỉnh (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-017 | Dữ liệu Cloud | Đảo chiều vòng (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | 4223 ô đúng kỳ | {'n': 4223, 'period': '2026-12-13'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-018 | Dữ liệu Cloud | Thêm kỳ cũ (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | 4223 ô đúng kỳ | {'n': 4223, 'period': '2026-12-13'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-019 | Dữ liệu Cloud | Danh mục rỗng (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | 0 ô đúng kỳ | {'n': 0, 'period': ''} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-020 | Dữ liệu Cloud | Thiếu sectors (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-021 | Dữ liệu Cloud | Sai mã H3 (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-022 | Dữ liệu Cloud | Kỳ không khớp metadata (mô phỏng) | Sửa bản sao cache và gọi bộ nạp | Chặn kết quả | {'error': 'Ô thị trường không hợp lệ.'} | PASS | [actual.json](../../output/qa/phase-1/run2/gis/actual.json) |
| GIS-146 | Dữ liệu Cloud | Biên hành chính từ Git và mã H3 Cloud | Dựng toàn bộ mã có tâm trong Hà Nội bằng H3 Python, đối chiếu UTM 48N | Mọi mã có tâm trong thành phố đều hiện diện | 4168 mã trong, 0 mã thiếu | PASS | [coverage.json](../../output/qa/phase-1/run2/gis/coverage.json) |
| GIS-147 | Dữ liệu Cloud | Phường xã 2020–2025 | Lọc nguồn SAE và kỳ như UI, đối chiếu mã địa bàn | 126/126 mỗi kỳ, đủ dân số, hộ, thu nhập | 756 dòng, đủ chỉ tiêu 6 kỳ | PASS | [income.json](../../output/qa/phase-1/run2/gis/income.json) |
| GIS-148 | Dữ liệu Cloud | 4.168 ô H3 cấp 8 có thu nhập | Đối chiếu tâm H3 với ST_Covers, thu nhập SAE và biên ZIP gốc, chọn mẫu Xuân Phương qua Playwright | Cùng mã địa bàn và thu nhập giữa lưới và địa giới hiển thị | 6 ô lệch, Xuân Phương 6.678.000 so với 10.165.000 đ/tháng | FAIL | [trace.json](../../output/qa/phase-1/run2/gis/trace.json) |

</details>

<details>
<summary><b>Kích thước và tương tác</b> · 32 ca · 2 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| K01 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Hover Tài chính, Space, Shift+Tab | Tới Tài chính và focus Vị trí | ['rgba(118, 118, 128, 0.11)', 'Vị trí', 'true'] | PASS | [K01.png](../../output/qa/phase-1/run2/browser/K01.png) |
| K02 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | Thu gọn và mở bảng | Giữ tab và kết quả | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| U1920 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1920×1080 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 1920, 'panel': 328, 'overflow': [], 'minButton': 27} | PASS | [U1920.png](../../output/qa/phase-1/run2/browser/U1920.png) |
| S1920 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1920×1080 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI1920 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1920×1080 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 1920, 'panel': 328, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI1920.png](../../output/qa/phase-1/run2/browser/FUI1920.png) |
| U1440 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1440×900 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 1440, 'panel': 296, 'overflow': [], 'minButton': 27} | PASS | [U1440.png](../../output/qa/phase-1/run2/browser/U1440.png) |
| S1440 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1440×900 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI1440 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1440×900 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 1440, 'panel': 296, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI1440.png](../../output/qa/phase-1/run2/browser/FUI1440.png) |
| U1366 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1366×768 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 1366, 'panel': 296, 'overflow': [], 'minButton': 27} | PASS | [U1366.png](../../output/qa/phase-1/run2/browser/U1366.png) |
| S1366 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1366×768 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI1366 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1366×768 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 1366, 'panel': 296, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI1366.png](../../output/qa/phase-1/run2/browser/FUI1366.png) |
| U1280 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1280×720 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 1280, 'panel': 296, 'overflow': [], 'minButton': 27} | PASS | [U1280.png](../../output/qa/phase-1/run2/browser/U1280.png) |
| S1280 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1280×720 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI1280 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1280×720 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 1280, 'panel': 296, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI1280.png](../../output/qa/phase-1/run2/browser/FUI1280.png) |
| U1024 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1024×768 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 1024, 'panel': 288, 'overflow': [], 'minButton': 27} | PASS | [U1024.png](../../output/qa/phase-1/run2/browser/U1024.png) |
| S1024 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1024×768 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI1024 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 1024×768 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 1024, 'panel': 288, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI1024.png](../../output/qa/phase-1/run2/browser/FUI1024.png) |
| U768 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 768×1024 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 768, 'panel': 316, 'overflow': [], 'minButton': 27} | PASS | [U768.png](../../output/qa/phase-1/run2/browser/U768.png) |
| S768 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 768×1024 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI768 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 768×1024 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 768, 'panel': 316, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI768.png](../../output/qa/phase-1/run2/browser/FUI768.png) |
| T768 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 768×1024 chạm 3 điểm rồi Hoàn tất | Quay lại panel có vùng 3 đỉnh | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy | PASS | [T768.png](../../output/qa/phase-1/run2/browser/T768.png) |
| U390 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 390×844 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 390, 'panel': 297, 'overflow': [], 'minButton': 27} | PASS | [U390.png](../../output/qa/phase-1/run2/browser/U390.png) |
| S390 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 390×844 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI390 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 390×844 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 390, 'panel': 297, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI390.png](../../output/qa/phase-1/run2/browser/FUI390.png) |
| T390 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 390×844 chạm 3 điểm rồi Hoàn tất | Quay lại panel có vùng 3 đỉnh | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy | PASS | [T390.png](../../output/qa/phase-1/run2/browser/T390.png) |
| U360 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 360×800 mở Vị trí, đo bề ngang và tràn | Không tràn trang và phần tử kiểm tra | {'body': 360, 'panel': 267, 'overflow': [], 'minButton': 27} | PASS | [U360.png](../../output/qa/phase-1/run2/browser/U360.png) |
| S360 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 360×800 chạm mục cuối danh sách | Cuộn và mở giải thích | True | PASS | [screen.json](../../output/qa/phase-1/run2/browser/screen.json) |
| FUI360 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 360×800 mở Tài chính, cuộn đến hòa vốn | Không tràn, thấy kết quả mặc định | {'body': 360, 'panel': 267, 'overflow': [], 'minButton': 27, 'breakEven': True} | PASS | [FUI360.png](../../output/qa/phase-1/run2/browser/FUI360.png) |
| T360 | Kích thước và tương tác | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp, nền dự phòng | 360×800 chạm 3 điểm rồi Hoàn tất | Quay lại panel có vùng 3 đỉnh | Vẽ vùng · 3/50 đỉnh Lùi Hoàn tất Hủy | PASS | [T360.png](../../output/qa/phase-1/run2/browser/T360.png) |
| MOB01 | Kích thước và tương tác | Chromium 148, cổng 3211, cảm ứng mô phỏng 360×800, phiên giả lập, nền chuẩn | Tra cứu → Mặt bằng → Xem trên bản đồ | 5 nhãn nằm trọn màn hình | Đủ 5 nhãn trong màn hình | PASS | [mobilevector-app.png](../../output/qa/phase-1/run2/browser/mobilevector-app.png) |
| MOB02 | Kích thước và tương tác | Chromium 148, cổng 3211, cảm ứng mô phỏng 360×800, phiên giả lập, nền chuẩn | Tra cứu → Mặt bằng → Xem trên bản đồ → Tra cứu → Chọn mẫu hạng 1 Tây Mỗ → Tra cứu → Tìm tương đồng → Xem trên bản đồ | 5 nhãn nằm trọn màn hình | Ghim 2, x=343, cạnh phải 369px, vượt 9px | FAIL | [mobilevector-similar.png](../../output/qa/phase-1/run2/browser/mobilevector-similar.png) |
| MOB03 | Kích thước và tương tác | Chromium 148, cổng 3211, cảm ứng mô phỏng 390×844, phiên giả lập, nền chuẩn | Tra cứu → Mặt bằng → Xem trên bản đồ → Tra cứu → Chọn mẫu hạng 1 Tây Mỗ → Tra cứu → Tìm tương đồng → Xem trên bản đồ → đổi cỡ 390, xem lại trên bản đồ | 5 nhãn nằm trọn màn hình | Ghim 2, x=373, cạnh phải 399px, vượt 9px | FAIL | [m-vector-390.png](../../output/qa/phase-1/run2/browser/m-vector-390.png) |

</details>

<details>
<summary><b>Hiệu năng và tương tác</b> · 12 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| PERF-01 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Đổi ngành 30 lần | 5 điểm đầu ổn định theo chu kỳ | 87,8 / 86,5 / 90,1 / 88,8 / 88,4 | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-02 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Đổi thanh dân số từ 1 đến 100 | Nhận đủ 100 thay đổi | 100 giá trị liên tục | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-03 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Chọn 30 điểm bằng chuột | 30 vị trí phân biệt | 30 tọa độ khác nhau | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-04 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Chọn Tương đồng | Đổi kết quả | Có danh sách phần trăm | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-05 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Vẽ 20 tam giác rồi xóa | 20 lần hoàn tất, trả lại toàn thành phố | 20 lần, 20 yêu cầu POI | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-06 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Qua Bán kính rồi trở về 30 lần | Không nạp lại lưới | 1 danh mục, 4 dải | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-07 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Đóng mở 10 cặp và pan/zoom 10 cặp | Giữ top và số listener | 5 marker, 456 listener cả trước và sau | PASS | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |
| PERF-08 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Đổi module 10 lần, get_poi_stats hợp lệ | Cache theo truy vấn | Thêm 1 request danh mục POI, không tải lại lưới | PASS | [recheck.json](../../output/qa/phase-1/run2/core/recheck.json) |
| PERF-09 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Kéo bằng chuột 28 bước | Trọng số thô đến 100 | 100 | PASS | [recheck.json](../../output/qa/phase-1/run2/core/recheck.json) |
| PERF-10 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Lọc 5000 dân, tối đa 10, mẫu ăn uống | 24 ứng viên, phù hợp ngưỡng | 24 ô, đầu Hoàng Mai 6.362 dân 0 cơ sở | PASS | [recheck.json](../../output/qa/phase-1/run2/core/recheck.json) |
| PERF-11 | Hiệu năng và tương tác | Chrome production, phát lại 4.223 ô | Đặt 5 trọng số 0, qua Thiếu cung | Chặn điểm, vẫn tính thiếu cung | Có cảnh báo, thiếu cung có kết quả | PASS | [recheck.json](../../output/qa/phase-1/run2/core/recheck.json) |
| LIMIT-6 | Hiệu năng và tương tác | Phạm vi còn mở | Theo dõi dài hạn, React Profiler, tải tăng nhiều lần | Đo số commit, heap và tốc độ tăng dần | Chỉ đo CDP một phiên và lưới hiện tại | NOT TESTED | [stress.json](../../output/qa/phase-1/run2/core/stress.json) |

</details>

<details>
<summary><b>Trạng thái bất thường</b> · 14 ca · 3 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| NET-01 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | 401 ở danh mục | Yêu cầu đăng nhập lại | Có liên kết đăng nhập lại | PASS | [net-expired.png](../../output/qa/phase-1/run2/core/net-expired.png) |
| NET-02 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | 401 tại một dải | Dừng xếp hạng | Báo hết phiên | PASS | [net-tile401.png](../../output/qa/phase-1/run2/core/net-tile401.png) |
| NET-03 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | 400 danh mục, sau đó thử lại thành công | Báo lỗi và khôi phục | Hai lượt 400, rồi Tây Mỗ khi thử lại | PASS | [fault.json](../../output/qa/phase-1/run2/core/fault.json) |
| NET-04 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Một dải rỗng | Chặn xếp hạng | Không tải đủ, có thử lại | PASS | [net-partial.png](../../output/qa/phase-1/run2/core/net-partial.png) |
| NET-05 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Xóa metrics.sectors | Chặn xếp hạng | Không tải đủ, có thử lại | PASS | [net-field.png](../../output/qa/phase-1/run2/core/net-field.png) |
| NET-06 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Dải trả 2.000 ô | Không công bố tổng | Không tải đủ, có thử lại | PASS | [net-cap.png](../../output/qa/phase-1/run2/core/net-cap.png) |
| NET-07 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Danh mục trả [] | Trạng thái trống | Chưa có dữ liệu cho Hà Nội | PASS | [net-empty.png](../../output/qa/phase-1/run2/core/net-empty.png) |
| NET-08 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Thiếu periodStart ở bản ghi cấp 8 | Phân biệt dữ liệu sai với danh mục trống | Hiện giống danh mục rỗng, không có thử lại | FAIL | [net-metadata.png](../../output/qa/phase-1/run2/core/net-metadata.png) |
| NET-09 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Địa giới 400, thử lại | Báo thiếu tên rồi hiển thị đúng | Thử lại thành công, hiện Tây Mỗ | PASS | [fault.json](../../output/qa/phase-1/run2/core/fault.json) |
| NET-10 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Kịch bản trả 400 | Báo lỗi và cho thử lại | Mất hẳn ô chọn, không thông báo | FAIL | [net-saved.png](../../output/qa/phase-1/run2/core/net-saved.png) |
| NET-11 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Kịch bản trả 401 | Báo hết phiên hoặc lỗi kịch bản | Kịch bản biến mất, bảng xếp hạng vẫn hiện | FAIL | [net-saved401.png](../../output/qa/phase-1/run2/core/net-saved401.png) |
| NET-12 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Giữ phản hồi, đổi ngành 4 lần, sang Bán kính rồi quay lại | Hủy yêu cầu cũ, ngành cuối bán lẻ | Đã hủy danh mục cũ, 2.824 cơ sở, Tây Hồ | PASS | [fault.json](../../output/qa/phase-1/run2/core/fault.json) |
| NET-13 | Trạng thái bất thường | Production, phiên và RPC mô phỏng | Ngắt mạng rồi bật lại | Tạm dừng và tự hồi phục | Có thông báo, trở về 4.146 ứng viên | PASS | [fault.json](../../output/qa/phase-1/run2/core/fault.json) |
| NET-14 | Trạng thái bất thường | Bản sạch không cấu hình | Mở /map Chrome và Firefox | Nền dự phòng, vị trí báo thiếu kết nối, vẫn tính được | Natural Earth, Bản đồ ngoại tuyến, Chưa kết nối dữ liệu thị trường | PASS | [extra.json](../../output/qa/phase-1/run2/core/extra.json) |

</details>

<details>
<summary><b>Hồi quy giao diện</b> · 22 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| EXP-01 | Hồi quy giao diện | Playwright production, dữ liệu báo cáo giả lập | Tìm Hoàn Kiếm, Xuất CSV | 71.234 dân, 8.900.000 đ, 15 POI, tỷ trọng 80/20 | Đúng địa bàn và đủ các trị số | PASS | [exports.json](../../output/qa/phase-1/run2/core/exports.json) |
| EXP-02 | Hồi quy giao diện | Playwright production, dữ liệu báo cáo giả lập | Xuất PDF từ cùng địa bàn | Tệp PDF có header và dấu kết thúc | 56.949 byte, PDF 1.3, có EOF. Chưa kiểm bố cục | PASS | [exports.json](../../output/qa/phase-1/run2/core/exports.json) |
| EXP-03 | Hồi quy giao diện | Playwright production, dữ liệu báo cáo giả lập | Bảng nhân khẩu rỗng, xuất CSV | Ghi thiếu số liệu, tránh thay bằng 0 | Hai dòng chỉ tiêu trống kèm ghi chú | PASS | [exports-empty.json](../../output/qa/phase-1/run2/core/exports-empty.json) |
| RB01 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bán kính → Tâm khung, RPC giả lập 27 POI và 5120 người | Khớp 27 và 5.120 | ng bán kính Hiện lớp POI Tổng điểm 27 Trong 1 km Mật độ / km² 8,6 Điểm / km² Trên 10k dân 52,7 Điểm / 10k dân Chưa có thông tin phân nhóm cho các điểm đã ghi nhận. Kịch bản | PASS | [RB01.png](../../output/qa/phase-1/run2/browser/RB01.png) |
| RB02 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Lưu QA Tâm khung với API giả lập trong RAM | Có bản ghi mới trong bộ nhớ | 3 | PASS | [RB02.png](../../output/qa/phase-1/run2/browser/RB02.png) |
| RB03 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bán kính → Chấm điểm mặt bằng | Vị trí tâm truyền sang Mặt bằng và chấm được | 20.9757, 105.6800 · Ô chứa điểm đã chọn Điểm phù hợp 53,7/100 2.292 dân · 6 tr. đ/người/tháng · 26 cơ sở cùng ngành Dân số 78 | PASS | [RB03.png](../../output/qa/phase-1/run2/browser/RB03.png) |
| RB04 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Bỏ điểm, dùng lại tâm khảo sát | Trùng tọa độ từ Bán kính | 20.9757, 105.6800 · Ô chứa điểm đã chọn Điểm phù hợp 53,7/100 2.292 dân · 6 tr. đ/người/tháng · 26 cơ sở cùng ngành Dân số 78 | PASS | [regress.json](../../output/qa/phase-1/run2/browser/regress.json) |
| RB05 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Đa vành đai, xuất CSV, 27 POI/3,14 km² mỗi vành mô phỏng | 3 dòng CSV có mật độ 8,60 | ['8.6', '8.6', '8.6'] | PASS | [RB05.png](../../output/qa/phase-1/run2/browser/RB05.png) |
| RB06 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | So sánh 2 kịch bản mô phỏng | Đúng tên hai vị trí và số POI từ fixture | QA Hoàn Kiếm và QA Tây Hồ, 27 POI mỗi vị trí | PASS | [RB06.png](../../output/qa/phase-1/run2/browser/RB06.png) |
| RG01 | Hồi quy khách | Chromium 148, cổng 3000 khách | Khách thật /map mở Mặt bằng | Yêu cầu đăng nhập và cho tính hòa vốn | Nghiên cứu mặt bằng Vị trí Tài chính Phân tích vị trí Đăng nhập để chấm điểm và tìm khu vực phù hợp tại Hà Nội. Đăng nhập Thử tính điểm hòa vốn | PASS | [RG01.png](../../output/qa/phase-1/run2/browser/RG01.png) |
| RG02 | Hồi quy khách | Chromium 148, cổng 3000 khách | Tính hòa vốn khi là khách | 86 đơn/ngày và không gửi AI | 202,5 tr. đ Chi phí cố định 75 tr. đ Lãi trước thuế/tháng 56,63 tr. đ Hoàn vốn giản đơn 14,13 tháng Biến động lượng đơn Lợi nhuận tháng khi lượng đơn thay đổi ±20% Thấp · 120 đơn/ngày 30,3 tr. đ Cơ sở · 150 đơn/ngày 56,63 tr. đ Cao · 180 đơn/ngày 82,95 tr. đ Chưa tính thuế, khấu hao hay lãi vay. Kết quả phụ thuộc vào giả định, không phải dự báo từ bản đồ. | PASS | [RG02.png](../../output/qa/phase-1/run2/browser/RG02.png) |
| RG03 | Hồi quy khách | Chromium 148, cổng 3000 khách | Bật Đường giao thông Hà Nội | Có chú giải trục chính và tải tệp đường | Counter({('hanoi-roads', 200): 6}) | PASS | [RG03.png](../../output/qa/phase-1/run2/browser/RG03.png) |
| RG04 | Hồi quy khách | Chromium 148, cổng 3000 khách | Bật Doanh nghiệp Hà Nội | Tải GeoJSON công khai | Counter({('hanoi-roads', 200): 6, ('hanoi-enterprises.geojson', 200): 1}) · 604 địa điểm | PASS | [RG04.png](../../output/qa/phase-1/run2/browser/RG04.png) |
| RG05 | Hồi quy khách | Chromium 148, cổng 3000 khách | Kiểm console sau mở khách và đổi nền | Không lỗi JS hoặc hydration | [] | PASS | [guest.json](../../output/qa/phase-1/run2/browser/guest.json) |
| RX01 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Gõ hoan kiem trên danh mục mô phỏng 126 tên thật | Phường Hoàn Kiếm | Phường Hoàn Kiếm Mã 15 · Thành phố Hà Nội Phường / Xã | PASS | [RX01.png](../../output/qa/phase-1/run2/browser/RX01.png) |
| RX02 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Enter từ kết quả tìm nhanh | Chọn Phường Hoàn Kiếm | Phường Hoàn Kiếm | PASS | [RX02.png](../../output/qa/phase-1/run2/browser/RX02.png) |
| RX03 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở chỉ tiêu mô phỏng | 71.234 dân, 8,9 triệu đồng/tháng | Phường Hoàn Kiếm · 71.234 người · 8,9 tr đ/tháng | PASS | [RX03.png](../../output/qa/phase-1/run2/browser/RX03.png) |
| RX04 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở Địa bàn với RPC giả lập | Panel Địa bàn giữ địa bàn đã chọn | Địa bàn Lớp bản đồ Khám phá Tìm tiềm năng Ngày hiệu lực: 21/12/2026 Hiện hành Đang chọn Phường Hoàn Kiếm Xuất Chưa có dữ liệu địa giới hành chính trong hệ thống. | PASS | [RX04.png](../../output/qa/phase-1/run2/browser/RX04.png) |
| RX05 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở Địa điểm với RPC giả lập | Có QA Coffee | Điểm quan tâm Lớp bản đồ Phường Hoàn Kiếm Địa bàn Khung nhìn Tìm địa điểm theo tên Tất cả Quán cà phê 1 Danh sách 1 Thống kê Lớp địa điểm đang tắt trên bản đồ. Hiện trên bản đồ Hiện 1 / 1 địa điểm QA Coffee Quá | PASS | [RX05.png](../../output/qa/phase-1/run2/browser/RX05.png) |
| RX06 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở Lưới nhiệt với RPC giả lập → Hiện lưới H3 | Panel hiển thị kỳ lưới và kích thước bộ dữ liệu sau khi bật lưới | Kỳ 2026-12-13 · 4.223 ô, lớp đang hiển thị | PASS | [modules.json](../../output/qa/phase-1/run2/browser/modules.json) |
| RX07 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở Lớp riêng với RPC giả lập → Tải lên tệp | Có GeoJSON | Lớp cá nhân Đóng khung nhập tệp Thứ tự lớp Lọc lớp cá nhân theo tên Bấm để chọn tệp hoặc kéo thả vào đây GeoJSON hoặc CSV điểm · WGS84 · tối đa 5 MB CSV cần cột kinh độ (longitude, lon, kinh độ) và vĩ độ (lati | PASS | [RX07.png](../../output/qa/phase-1/run2/browser/RX07.png) |
| RX08 | Hồi quy giao diện | Chromium 148, cổng 3211, phiên giả lập, H3 từ bản chụp | Mở Hỏi AI với RPC giả lập | Có WebGIS AI | WebGIS AI Khám phá Phường Hoàn Kiếm Tra cứu nhân khẩu học, cơ cấu POI, vùng đệm và đồng bộ trực quan ngay trên địa bàn đang chọn. GỢI Ý KHÁM PHÁ Tóm tắt chỉ số thị trường và xu hướng dân số của Phường Hoàn Ki | PASS | [RX08.png](../../output/qa/phase-1/run2/browser/RX08.png) |

</details>

<details>
<summary><b>Phiên thật</b> · 4 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| LIMIT-1 | Phiên thật | Phạm vi còn mở | Đăng nhập, đăng xuất và đăng nhập lại | Session SSR cập nhật | Thiếu tài khoản kiểm thử được cấp | BLOCKED | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| LIMIT-2 | Phiên thật | Phạm vi còn mở | Chuyển tài khoản, kiểm tra cache và ghim | Không còn dữ liệu chủ trước | Thiếu cặp tài khoản | BLOCKED | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| LIMIT-3 | Phiên thật | Phạm vi còn mở | Hết phiên thực và đăng xuất ở tab khác | Đóng dữ liệu khi focus lại | Chỉ mô phỏng lỗi 401 | BLOCKED | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |
| LIMIT-4 | Phiên thật | Phạm vi còn mở | Lưu, so sánh, nạp lại lịch sử và lớp riêng trên Cloud | Đúng chủ sau reload | Không ghi thử lên kho dùng chung | BLOCKED | [browser.json](../../output/qa/phase-1/run2/ai/browser.json) |

</details>

<details>
<summary><b>Build và CI</b> · 11 ca · 0 FAIL</summary>

| ID | Tính năng | Điều kiện | Bước thực hiện | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| CI-1 | Build và CI | frontend | npm run lint | Mã thoát 0 | Mã thoát 0 đã xác minh | PASS | [frontend.log](../../output/qa/phase-1/run2/core/frontend.log) |
| CI-2 | Build và CI | frontend | npm run typecheck | Mã thoát 0 | Mã thoát 0 đã xác minh | PASS | [frontend.log](../../output/qa/phase-1/run2/core/frontend.log) |
| CI-3 | Build và CI | frontend | npm run build | Mã thoát 0 | Mã thoát 0 đã xác minh | PASS | [frontend.log](../../output/qa/phase-1/run2/core/frontend.log) |
| CI-4 | Build và CI | mcp-server | npm run typecheck | Mã thoát 0 | Mã thoát 0 đã xác minh | PASS | [mcp-server.log](../../output/qa/phase-1/run2/core/mcp-server.log) |
| CI-5 | Build và CI | mcp-server | npm run build | Mã thoát 0 | Mã thoát 0 đã xác minh | PASS | [mcp-server.log](../../output/qa/phase-1/run2/core/mcp-server.log) |
| CI-6 | Build và CI | mcp-server | npm test | 17 test đạt | 17 test đạt đã xác minh | PASS | [mcp-server.log](../../output/qa/phase-1/run2/core/mcp-server.log) |
| CI-7 | Build và CI | mcp-server | node --test ../qa/phase-1/ai-regression.test.cjs | 5 test đạt | 5 test đạt đã xác minh | PASS | [mcp-server.log](../../output/qa/phase-1/run2/core/mcp-server.log) |
| CI-8 | Build và CI | Bản sao sạch 359 tệp, gồm file mới, không .env | npm ci hai thư mục, test MCP, typecheck và build frontend | Cài theo lockfile và build | 5 lệnh thoát 0, 17 test, 10 trang tĩnh | PASS | [clean.log](../../output/qa/phase-1/run2/core/clean.log) |
| CI-9 | Build và CI | HEAD chưa gồm thay đổi hiện tại | Xác nhận module, dữ liệu và test có trong Git để checkout trên CI | Đủ tệp để kiểm thử bản Phase 1 | 6 đường dẫn kiểm tra chưa có ở HEAD. Build checkout Phase 1 chưa thể chạy | BLOCKED | [deploy.json](../../output/qa/phase-1/run2/core/deploy.json) |
| CI-10 | Build và CI | Chính sách không chạy Docker hoặc Supabase local | Chạy job pgTAP | Kiểm chứng quyền trên CI | Không chạy tại máy | NOT TESTED | [status.txt](../../output/qa/phase-1/run2/core/status.txt) |
| LIMIT-7 | Build và CI | Phạm vi còn mở | Triển khai và smoke test trên hosting đích | Chạy được API AI sau đóng gói | Chưa triển khai, kiểm tra trace cục bộ | NOT TESTED | [deploy.json](../../output/qa/phase-1/run2/core/deploy.json) |

</details>

<a id="bugs"></a>

## D. Lỗi theo mức độ ưu tiên

| Mức | Mã | Ca không đạt | Tác động |
|---|---|---|---|
| P1 | FIN-A | FUI-04, 06, 14, 16, 23 | Nhập sai tiền hoặc tỷ lệ trên Chrome |
| P1 | GIS-03 | GIS-148 | Thu nhập gắn địa bàn khác, sai hạng cục bộ |
| P2 | AI-01, AI-02 | AIQ-13, AIB-04 | Sai liên hệ giữa danh sách, hội thoại và ghim |
| P2 | AI-03 | MCP-20 | Công bố tổng 0 khi chưa có kỳ |
| P2 | GIS-01, GIS-02 | GIS-133, GIS-144 | Đếm biên và hiển thị cung dương nhỏ |
| P2 | NET-A, NET-B | NET-10, 11, 08 | Không báo lỗi tải kịch bản hoặc danh mục |
| P2 | FIN-B, FIN-C | FUI-09, 19, FIN-70 | Mất dấu lãi nhỏ và sai số nguyên cực lớn |
| P3 | UI-01 | MOB02, MOB03 | Cắt nhãn ghim trên điện thoại |

Đường dẫn minh chứng trong phần GIS tính từ [thư mục bằng chứng](../../output/qa/phase-1/run2/). Riêng các tên tệp AI tính từ [thư mục AI](../../output/qa/phase-1/run2/ai/).

### FIN-A · P1 · Chrome làm biến đổi số tiền khi gõ dấu phẩy thập phân

- **Vị trí** ở `frontend/src/features/market-research/finance-panel.tsx:48–55`. Tái hiện FUI-04, 06, 14, 16, 22 và 23 với giao diện vi-VN, Chrome 159, khách hoặc phiên mô phỏng. Mở /map → Mặt bằng → Tài chính, đặt lại, chọn toàn bộ ô Thuê/tháng, gõ từng phím 2, 5, dấu phẩy, 5, Tab. Lặp lại với dấu chấm rồi đối chiếu Firefox 159.
- **Kỳ vọng** là 25,5 triệu hoặc thông báo không chấp nhận dấu phân cách. Với 25,5 triệu, tổng định phí 75,5 triệu, hòa vốn 87 đơn/ngày, lãi 56.125.000 đ/tháng. **Thực tế** Chrome nhận 255 triệu, định phí 305 triệu, hòa vốn 348 đơn, lỗ 173.375.000 đ. Giá vốn 35,5% thành 355% và bị chặn. Firefox và đầu vào 25.5 cho kết quả đúng.
- **Nguyên nhân** là trường number giao việc nhận dấu cho trình duyệt. Ở Chrome cấu hình đã thử, dấu phẩy bị bỏ trước khi đọc valueAsNumber. Bảng mô phỏng không có cơ chế kiểm tra lại chuỗi gốc. Có thể dẫn đến bác bỏ nhầm một kịch bản kinh doanh.
- **Khắc phục và hồi quy** bằng ô nhập có chuỗi nháp và quy tắc rõ cho dấu thập phân, nhóm nghìn, giá trị mơ hồ. Chỉ tính khi chuỗi hợp lệ. Kiểm gõ, dán, xóa và blur với 0,5 / 25,5 / 25.5 / 35,5% trên hai engine và thiết bị thật. Đối chiếu [Chrome](../../output/qa/phase-1/run2/core/input-3211m-4.png), [dấu chấm](../../output/qa/phase-1/run2/core/input-3211m-5.png), [Firefox](../../output/qa/phase-1/run2/core/locale-firefox-25comma5.png), [phím riêng](../../output/qa/phase-1/run2/core/recheck.json).

### GIS-03 · P1 dữ liệu · Tên địa bàn và thu nhập đến từ hai bộ ranh giới khác nhau

- **Vị trí** ở `python-services/etl/taxonomy.py:75–130`, `python-services/etl/h3_market_grid.py:285,335–337,374–381`, `python-services/etl/admin_boundaries.py:409–430`, `frontend/src/features/market-research/research-panel.tsx:336–348`.
- **Điều kiện và tái hiện GIS-148.** Tính tâm H3 cho 4.168 ô có thu nhập. So thu nhập với SAE của phường xã phủ tâm theo địa giới Cloud. Đối chiếu các trường hợp lệch bằng PostGIS ST_Covers trên geometry gốc trong DB, sau đó bằng địa giới ZIP của ETL. Trong /map mở Mặt bằng → Vị trí, chọn ngành Tài chính và dùng điểm [105.73460876700649, 21.037169976575665], ô 884143693bfffff. Trình duyệt dùng kịch bản và phiên mô phỏng với số liệu H3, địa giới thật.
- **Mong đợi và thực tế.** Tên địa bàn và thu nhập theo tâm dùng cùng phiên bản địa giới. Sáu ô cách biên 0,04–5,32 m lấy thu nhập của đơn vị kế cận so với biên hiển thị. UI ghi phường Xuân Phương, 8.028 dân, 6,7 triệu đồng/người/tháng và điểm tài chính 72,7. SAE Xuân Phương 10.165.000 đồng. Lưới dùng 6.678.000 đồng của Sơn Đồng. Tính lại cục bộ khi thay đúng sáu giá trị theo biên Cloud cho điểm 76,64, hạng 307 thay vì 457. Hạng ăn uống 181 thay vì 283. Top 5 mặc định toàn thành phố theo điểm phù hợp giữ nguyên ở cả năm ngành. Chưa kết luận địa giới nào chính xác hơn ngoài thực địa.
- **Nguyên nhân.** ETL H3 gán thu nhập theo hình học trong ZIP gốc. Luồng địa giới Cloud có bước xử lý và đơn giản hóa ranh giới dùng chung. Tái hiện với tệp ZIP cho đúng cả sáu thu nhập hiện có trên lưới. Đây là lỗi nhất quán dữ liệu đầu vào ảnh hưởng xếp hạng, công thức điểm vẫn khớp Python.
- **Bằng chứng.** `gis/direct-income.json`, `gis/trace.json`, `gis/impact.json`, `gis/income-ui.json` và `gis/income-0.png`. Để bổ sung hai ca cuối sau khi chạy coverage.py, chạy income.py, impact.py và trace.py bằng Python của dự án. income-ui.py dùng cùng môi trường Playwright với rounding.py.
- **Khắc phục và chống tái diễn.** Dùng một bộ biên chuẩn có phiên bản cho bước gán chỉ tiêu và tra tên địa bàn. Lưu mã đơn vị đã dùng khi tổng hợp. Kiểm tra chênh lệch trên toàn lưới, sáu điểm biên và các thứ hạng trước khi nạp lại sau phê duyệt. Không điều chỉnh số liệu Cloud trong audit.

Đã kiểm tra lại bằng Playwright trên [cả sáu tâm](../../output/qa/phase-1/run2/core/income-ui.json). [Ảnh Xuân Phương](../../output/qa/phase-1/run2/core/884143693bfffff.png) cho thấy 6,7 triệu và 70,4 điểm khi chọn Ăn uống. Đây là cùng một bộ chỉ tiêu đầu vào với phép thử ngành Tài chính.

### AI-01 · P2 · Thứ tự ghim đa ngành khác thứ tự bảng

- Vị trí liên quan `frontend/src/features/ai-assistant/server/codex-provider.ts:317,365`, `frontend/src/features/ai-assistant/types.ts:856–865`, `frontend/src/features/market-research/store.ts:58–67`.
- Tái hiện bằng Q3 với vùng và mẫu trong `q3.json`, phát lại SSE qua `multi.py`. Đọc bảng theo thứ tự hiển thị, gộp hai ngành trùng tâm. Kỳ vọng mỗi dòng có liên hệ rõ với số ghim, hoặc đánh số theo thứ tự xuất hiện đầu tiên trong bảng.
- Thực tế bảng sắp theo mức thiếu cung. Ăn uống và Giáo dục cùng tâm. Sau khi gộp, Tài chính là vị trí thứ 3 và Y tế là thứ 4. Ghim 3 lại ở tâm Y tế (105,858974 và 21,013853), ghim 4 ở tâm Tài chính (105,836636 và 21,024236). Tọa độ gốc đúng, giao diện không chú giải sự khác biệt. Xem `verified.json` mục q3, `multi.png`, `multi.json`. Đây là lỗi đồng bộ cách trình bày, chưa có bằng chứng điểm hay tọa độ nguồn bị sai.
- Nguyên nhân đã xác minh là danh sách ghim theo thứ tự kết thúc công cụ, bảng được tạo theo thứ tự độc lập. Đề xuất ánh xạ mã ô với ghim duy nhất rồi ghi số ghim trên từng dòng. Kiểm thử AIQ-13 với 5 ngành, hai dòng trùng tọa độ và thứ tự trả về đảo ngẫu nhiên. Thêm biến thể làm tròn 5 chữ số vì `pins.json` mục rounded cho thấy ngưỡng khớp 1e-6 có thể loại hết ghim khi có nhiều danh sách.

### AI-02 · P2 · Ghim cuộc trò chuyện cũ vẫn hiện khi kết quả mới trống

- Vị trí liên quan `frontend/src/features/ai-assistant/use-ai-chat.ts:320–329,504–506`, `frontend/src/features/ai-assistant/map-action-executor.ts:32–36`, `frontend/src/features/map/components/map-canvas.tsx:366`.
- Sau khi đồng bộ lại 5 điểm từ lịch sử Q1, bấm Cuộc trò chuyện mới và phát phản hồi không có ứng viên. Kỳ vọng không có ghim đề xuất hoặc ghi rõ đó là kết quả cũ. Thực tế vẫn còn đủ 5 số trên bản đồ khi phản hồi ghi không có kết quả. Bằng chứng `reloaded.png`, `new-thread.png`, `no-result.png`, `browser.json`. Cùng một tài khoản giả, không có bằng chứng lộ dữ liệu giữa tài khoản.
- Store dùng chung aiSites. Chuyển hội thoại chỉ đổi lựa chọn, không thay danh sách ghim. Không có mapActions thì không chạy executor. Nên gắn ghim với hội thoại và kết quả, xóa ghim hoặc ghi rõ nguồn khi thay phiên hay nhận danh sách mới trống. Hồi quy AIB-04 và quay về cuộc cũ bấm đồng bộ.

### AI-03 · P2 · Thiếu kỳ lưới nhưng MCP trả tổng dân số và nguồn cung bằng 0

- Vị trí liên quan `mcp-server/src/market-engine.ts:125,331–343` và `mcp-server/src/index.ts:738–747,772–788`.
- Gọi recommend_sites với ngành fnb, trả danh mục rỗng. Kỳ vọng thông báo thiếu kỳ dữ liệu và để trống các chỉ tiêu chưa xác định. Thực tế RPC danh mục không có kỳ nhưng MCP vẫn báo thành công với period rỗng, included 0, missing 0, population 0, supply 0. Bằng chứng `stdio.json` ca empty. Với danh mục có kỳ nhưng đếm 0 ô, lần gọi mô hình riêng `empty-q1.json` chỉ nói không có ứng viên. Không quan sát thấy AI bịa số dân trong lượt này.
- Nguyên nhân là hàm tải trả mảng rỗng rồi phép cộng khởi tạo từ 0. Nên trả trạng thái thiếu kỳ riêng, không xuất tổng khi chưa xác định được quần thể. Hồi quy MCP-20 với danh mục rỗng, sai nguồn, 0 ô và trường hợp đủ dữ liệu nhưng bộ lọc trả 0 ứng viên.



### GIS-01 · P2 · Bỏ sót POI nằm ngay biên vùng do làm tròn tọa độ

- **Vị trí** ở `supabase/migrations/20261213110015_restructure_poi_sectors_and_h3_multimetric.sql:450–458`, `mcp-server/src/market-engine.ts:221–240`, `frontend/src/features/market-research/repository.ts:35–42`.
- **Tái hiện GIS-133.** Chọn bán lẻ, vẽ hình chữ nhật tây nam [105.8303704, 21.0305434], đông bắc [105.83057040000001, 21.0307434]. Dùng SQL chỉ đọc trong `gis/border.sql` và nạp kết quả tương ứng đã làm tròn như RPC vào polygonOutlets. Có một POI bán lẻ tại [105.8303704, 21.0306434].
- **Mong đợi và thực tế.** PostGIS ST_Covers xác nhận điểm nằm trên biên, phải đếm 1. Sau xuất 6 số thập phân, tọa độ thành [105.83037, 21.030643], nằm ngoài vùng và engine trả 0. `gis/border.json` đối chiếu trực tiếp SQL cả trước và sau làm tròn. `gis/validation.json` mục “POI trên biên” ghi kết quả bộ tính. Tình huống chỉ cần dịch xấp xỉ 4 cm, mức độ phụ thuộc việc POI rất sát biên. Không thấy sai số ở các đa giác kiểm thử khác.
- **Khắc phục và chống tái diễn.** Đếm theo ST_Covers trên geometry gốc, nhóm và tổng hợp trước khi trả về client. Kiểm thử qua RPC với điểm trên bốn cạnh, đỉnh và cách biên ±0,0000004 độ, so tổng từng ngành với PostGIS. Nếu duy trì cách hiện tại, cần ghi rõ sai số tọa độ và tránh diễn giải số liệu chính xác đến từng điểm ở biên.

### GIS-02 · P2 · Chênh lệch dương rất nhỏ hiển thị thành số 0

- **Vị trí** ở `frontend/src/features/market-research/research-panel.tsx:17,364,385,451,461`.
- **Tái hiện GIS-144.** Chọn ngành Y tế ở /map, chọn điểm [105.36520571967765, 21.060826454402886] tại xã Ba Vì rồi mở So sánh cung theo ngành. Trong bộ thử dùng kịch bản giả lập với tọa độ này. Ô 88415dd4d5fffff có 4 người và không có POI.
- **Mong đợi và thực tế.** Nguồn cung tham chiếu và chênh lệch dương cần phân biệt với 0. Cả năm ngành hiển thị `0 / 0` và chênh lệch y tế hiển thị 0, trong khi y tế có tham chiếu 0,0002866 và ăn uống 0,0281117. Có 1.575 ô y tế, 503 ô bán lẻ, 571 ô giáo dục, 731 ô tài chính và 48 ô ăn uống thỏa điều kiện 0 < tham chiếu < 0,05 và chưa ghi nhận POI cùng ngành. Đây là số ô chịu rủi ro hiển thị, không phải tổng số lỗi UI độc lập. Xem `gis/point-1.png`, `gis/rounding.json`, `gis/coverage.json`, `gis/validation.json` phần signals.
- **Nguyên nhân và khắc phục.** Dùng cùng định dạng một chữ số thập phân cho giá trị nguyên và tham chiếu, làm mất dấu dương. Nên hiển thị “< 0,1” cho lượng nhỏ dương, giữ dấu với chênh lệch âm, giải thích khi cung quá nhỏ để diễn giải phần trăm. Thêm kiểm thử hiển thị giá trị 0, ±0,0002866, ±0,049, ±0,05 và so với số dùng xếp hạng.

### FIN-B · P2 · Hiển thị lãi bằng 0 dù vẫn có thời gian hoàn vốn

- **Vị trí** ở `frontend/src/features/market-research/finance-panel.tsx:16–17,77–81`. FUI-09 và 19. Giữ bộ chuẩn, đổi giá đơn 50.000, giá vốn 50%, 100 đơn/ngày, chi khác 14.999999 rồi 15.000001 triệu.
- **Kỳ vọng** phân biệt lãi 1 đ, hòa vốn đúng và lỗ 1 đ. **Thực tế** lần đầu hiện 0 tr. đ và 800.000.000 tháng, lần sau hiện −0 tr. đ và chưa hoàn vốn. Ngưỡng 100 rồi 101 đơn đúng, lỗi nằm ở diễn giải kết quả. [Lãi](../../output/qa/phase-1/run2/core/one-3211m.png) · [Lỗ](../../output/qa/phase-1/run2/core/minus-3211m.png) · [Kết quả](../../output/qa/phase-1/run2/core/money-ui.json).
- **Nguyên nhân** là chia cho một triệu rồi làm tròn đến hai số lẻ, còn quyết định hoàn vốn dùng số đầy đủ. Dùng đơn vị đồng hoặc dấu và ngưỡng khi trị tuyệt đối nhỏ hơn 0,005 triệu. Hồi quy ±1 đ, 0, ±4.999 đ, ±5.000 đ và xác minh không hiện hoàn vốn khi lỗ.

### FIN-C · P2 · Điểm hòa vốn vượt miền số nguyên chính xác

- **Vị trí** ở `mcp-server/src/market-engine.ts:363–375`. FIN-70. Dùng vốn 800, thuê 99.999.999 triệu, lương và chi khác 0, đơn giá 7 đ, giá vốn 99,99%, 20 đơn/ngày, 1 ngày. Đây là đầu vào phi thực tế nhưng nằm trong giới hạn cho phép.
- **Kỳ vọng** theo phép chia thập phân lấy trần là 142.857.141.428.571.429 đơn/ngày hoặc chặn ngoài khả năng biểu diễn. **Thực tế** cả JSON và UI thấp hơn 9 đơn. [So sánh](../../output/qa/phase-1/run2/core/precision.json) · [Ảnh](../../output/qa/phase-1/run2/core/precision.png).
- **Nguyên nhân** là chuyển kết quả Decimal đã lấy trần sang Number vượt miền nguyên an toàn. Giữ chuỗi số nguyên cho kết quả lớn hoặc báo vượt giới hạn. Kiểm cả UI và MCP tại các ngưỡng sát 2⁵³, so với số nguyên chính xác.

### NET-A · P2 · Kịch bản đã lưu biến mất khi truy vấn lỗi

- **Vị trí** ở `frontend/src/features/market-research/research-panel.tsx:53,58–59,261–278` và `frontend/src/features/site-scenarios/use-site-scenarios.ts:10–17`. NET-10, 11. Cho lưới tải thành công nhưng riêng danh sách kịch bản trả 400 hoặc 401. Lặp với 503 và chờ hết thử lại.
- **Kỳ vọng** là báo không tải được danh sách và có nút thử lại, hoặc hướng dẫn đăng nhập nếu phiên hết hạn. **Thực tế** mất ô chọn, không có thông báo. 401 chỉ ở truy vấn này vẫn để lại bảng xếp hạng. Đây là lỗi xử lý trạng thái, chưa có chứng cứ lộ dữ liệu. [HTTP 400](../../output/qa/phase-1/run2/core/net-saved.png) · [HTTP 401](../../output/qa/phase-1/run2/core/net-saved401.png) · [HTTP 503](../../output/qa/phase-1/run2/browser/X01.png) · [Mạng](../../output/qa/phase-1/run2/core/fault.json).
- **Nguyên nhân** là panel chỉ xét độ dài saved.data và bỏ qua saved.error. Giữ mã trạng thái từ repository, xử lý đã hết phiên, lỗi tạm thời và danh sách rỗng riêng. Hồi quy 401/503 → 200 và danh sách rỗng hợp lệ, kiểm tra không dùng nhầm dữ liệu cache.

### NET-B · P2 · Danh mục sai cấu trúc bị thông báo như chưa có dữ liệu

- **Vị trí** ở `mcp-server/src/market-engine.ts:114–125` và `frontend/src/features/market-research/research-panel.tsx:323–330`. NET-08. Từ phản hồi cấp 8 đúng nguồn có cellCount 4.223, bỏ periodStart và chỉ trả bản ghi này. So với mảng rỗng hợp lệ.
- **Kỳ vọng** báo không đọc được kỳ và có thử lại. **Thực tế** cùng một thông báo trống ở hai ca, không thể thử lại từ panel. Không xuất số liệu bị cắt. [Thiếu trường](../../output/qa/phase-1/run2/core/net-metadata.png) · [Trống](../../output/qa/phase-1/run2/core/net-empty.png) · [Phản hồi mô phỏng](../../output/qa/phase-1/run2/core/fault.py).
- **Nguyên nhân** là lọc bỏ bản ghi trước khi phân biệt sai cấu trúc với không có bộ dữ liệu phù hợp. Xác thực hợp đồng danh mục theo nguồn và độ phân giải trước khi chọn kỳ. Kiểm thử thiếu trường, ngày sai, bản cũ hợp lệ kèm bản mới hỏng và danh mục rỗng. AI-03 là lỗi riêng ở đầu ra tổng hợp ngay cả khi danh mục thực sự rỗng.

### UI-01 · P3 · Số thứ hạng bị cắt ở mép phải sau khi chọn Xem trên bản đồ

- **Phạm vi** Các ca MOB02 và MOB03 tái hiện cùng một lỗi hiển thị. Tại Chromium 148, cổng 3211, cảm ứng mô phỏng 360 × 800 và 390 × 844, dùng phiên giả lập và lưới H3 ngày 13/12/2026 lấy từ bản chụp Cloud. Nền WeMap chuẩn và nền dự phòng đều gặp ở 360 px.
- **Mã liên quan** `frontend/src/features/map/providers/wemap-provider.ts:1104–1123` đặt vị trí nhãn, `frontend/src/features/map/components/map-workspace.css:4466–4475` đặt đường kính 26 px. `frontend/src/features/map/components/map-canvas.tsx:84–90` đặt đệm ngang 32 px trên màn hình nhỏ. `frontend/src/features/market-research/research-panel.tsx:107–115` tính khung theo tâm ô.
- **Tái hiện** bằng cách mở Tra cứu → Mặt bằng, giữ Ăn uống và trọng số mặc định. Bấm Xem trên bản đồ. Trở lại Tra cứu, chọn mẫu hạng 1 Phường Tây Mỗ. Mở lại Tra cứu, chọn Tìm tương đồng rồi Xem trên bản đồ. Chờ hết chuyển động. Ở 390 px, lặp lại bước xem trên bản đồ sau khi đổi kích thước.
- **Mong đợi** là cả năm số thứ hạng nằm trọn trong khung sau khi máy tự điều chỉnh tầm nhìn.
- **Thực tế** ghim thứ hai có cạnh trái ở 343 px và cạnh phải ở 369 px trong cửa sổ 360 px. Tương ứng ở 390 px là 373 px và 399 px. Cả hai lần đều mất 9 px bên phải. Tọa độ gốc không dịch chuyển theo nhãn. Màn hình xếp hạng phù hợp ban đầu hiển thị đủ. Mức ảnh hưởng thấp vì vẫn nhận diện được thứ hạng và xem được danh sách đầy đủ.
- **Bằng chứng** gồm [360 px](../../output/qa/phase-1/run2/browser/mobilevector-similar.png), [390 px](../../output/qa/phase-1/run2/browser/m-vector-390.png), [tọa độ DOM](../../output/qa/phase-1/run2/browser/mobilevector.json), [đối chứng trước khi tìm tương đồng](../../output/qa/phase-1/run2/browser/mobilevector-app.png) và [nền dự phòng](../../output/qa/phase-1/run2/browser/m-similar.png).
- **Nguyên nhân và đề xuất**

  `placeRanks` dời nhãn 32 px sang phải ở bước đầu để tránh nhãn trước, chỉ kiểm khoảng cách giữa các nhãn. Bước này có thể đẩy nhãn sát mép ra ngoài. Khi chọn hướng dời, kiểm cả bốn cạnh theo kích thước thực của nhãn và vùng bản đồ nhìn thấy. Ưu tiên hướng vào trong, giữ nguyên điểm tọa độ và đường nối.
- **Kiểm thử ngăn tái diễn** bằng cách chạy lại MOB01–03, đo `getBoundingClientRect()` sau khi camera dừng. Cả bốn cạnh của từng nhãn cần nằm trong khung, các nhãn không chồng nhau. Bổ sung dữ liệu giả lập có hai điểm sát mỗi góc và kiểm tra lại sau khi xoay màn hình.


### Kiểm tra đồng bộ thất bại ngoài danh sách lỗi · GIS-010


Bảng lịch sử Cloud khớp 19 migration đầu trên 22 migration. Ba tệp 20261215183727_h3_market_potential.sql, 20261219132947_restore_demographics_metrics.sql, 20261220101941_hanoi_enterprise_locations.sql hiện chỉ có ở local. Xem `gis/migrations.txt` và `gis/checks.json`. Không thấy hàm get_hanoi_enterprises trong truy vấn danh mục. Frontend có đường dự phòng cho PGRST202 ở `frontend/src/features/enterprises/repository.ts:20–23`. Lịch sử lệch là kiểm tra đồng bộ thất bại, không tự suy ra ba lỗi sản phẩm hay cộng vào tổng P0–P3. Cần chủ dự án đối chiếu định nghĩa thực trên Cloud, xem xét phương án triển khai và kiểm tra hợp đồng trước phát hành. Chưa đẩy migration hay nạp dữ liệu.

Đọc thêm định nghĩa SQL trên Cloud trong `gis/drift.json` xác nhận thiếu cả rank_h3_potential, nhóm potential.*, bảng địa điểm doanh nghiệp và hàm đọc bảng. Lớp nhân khẩu không lọc nguồn chọn một dòng gần nhất, bỏ trống số hộ và thu nhập của 126 địa bàn theo `gis/demo-impact.json`. Riêng luồng bản đồ `frontend/src/features/map/use-workspace-data.ts:288–296` có lọc nguồn SAE và kỳ. Truy vấn đúng bộ lọc cho đủ 126 địa bàn, 756 dòng có cả ba chỉ tiêu qua 6 kỳ 2020–2025, xem `gis/income.json`.


<a id="methods"></a>

## E. Đánh giá độc lập các thuật toán và tích hợp

### Dữ liệu, địa lý và thuật toán nghiên cứu mặt bằng

**Cách kiểm tra.** Dùng CLI 3.4.0 với `db query --remote --read-only` vào dự án ttimfsuhvwvojklwrtbm và `migration list --remote`. SQL nằm cạnh kết quả cùng tên trong `gis/`. Vai trò CLI có quyền đọc bảng. Lệnh gọi `list_h3_datasets` bị từ chối 42501. `rpc-privileges.json` xác nhận cả hai RPC thiếu quyền thực thi cho vai trò này. `checks.json` cho biết hai hàm đều chạy theo quyền người gọi, cho phép authenticated và chặn anon. Đây là kiểm tra metadata quyền, chưa chứng minh RLS xuyên suốt phiên người dùng. Không chuyển vai trò, không sửa dữ liệu. Phần trực tiếp chạy giao diện sử dụng đăng nhập và RPC mô phỏng với H3 và địa giới từ bảng thật. Kịch bản chọn điểm là dữ liệu thử trong trình duyệt. Việc thay thuộc tính đăng nhập của trang khách gây cảnh báo hydration riêng của bộ thử. Không dùng cảnh báo đó để kết luận lỗi sản phẩm.

**Tái lập.** Từ gốc dự án, sau khi biên dịch MCP và cài phụ thuộc frontend, chạy lần lượt `python-services/.venv/Scripts/python.exe -X utf8 output/qa/phase-1/run2/gis/evaluate.py` và `python-services/.venv/Scripts/python.exe -X utf8 output/qa/phase-1/run2/gis/coverage.py` trên bản chụp kèm theo. Lệnh đầu tạo lại 142 ca và gọi Node.js chạy `actual.mjs`. Lệnh sau bổ sung 4 ca dùng kết quả Playwright trong `rounding.json`. Để tái hiện phần trình duyệt dùng `python -X utf8 output/qa/phase-1/run2/gis/rounding.py` với /map ở cổng 3211, dùng chung `browser/harness.py`. Để thu thập lại Cloud, dùng thư mục mới giữ nguyên độ sâu, chạy `cloud.py`, `verify.py`, `evaluate.py`, rồi `border.py` với danh sách migration được ghi trước vào `migrations.txt`. Bộ lấy dữ liệu ưu tiên cache có sẵn. `cloud.json` là mô phỏng định dạng GeoJSON do RPC trả về, được ghép từ dữ liệu SQL. H3 và ranh giới được xuất tới 6 số thập phân. Không có dấu vết phiên đăng nhập thật trong tệp.

**Quy mô và độ phủ.** H3 `webgis_h3_v2` chỉ có kỳ 13/12/2026. Tổng 25.958 ô cấp 6–10. Hai lần đọc SQL cấp 8 có cùng 4.223 mã duy nhất và cùng mã kiểm tra của cặp mã ô, metrics. Bốn dải phía ứng dụng khớp từng danh sách mã đã sắp xếp với PostGIS. Số lần xuất hiện 998 + 1.144 + 1.543 + 747 = 4.432, gộp 209 lần lặp, đủ 4.223 ô. Dải lớn nhất còn cách trần 457 đối tượng. Thử sửa bản sao có dải 2.000, ô trùng khác số liệu, thiếu dải, sai đỉnh và sai kỳ đều chặn xếp hạng. Sắp xếp kỳ mới nhất đã thử bằng metadata thêm kỳ cũ. Nguồn sản xuất chỉ có một kỳ.

- Có 4.162 ô đủ dữ liệu, 55 thiếu thu nhập, 6 thiếu dân số, 16 ô đủ dữ liệu nhưng dân số bằng 0. Còn 4.146 ứng viên mặc định. Tổng dân số có số liệu là 8.537.061, mẫu đủ cả hai biến là 8.485.997 và tổng thu nhập suy ra 71.300.317.617.000 đ/tháng. Không dùng con số thứ hai làm dân số hành chính chính thức.
- Trong 84.343 POI có 84.310 điểm gắn địa bàn. Cả 126 phường xã đều hiện diện, gồm 51 phường và 75 xã. Dữ liệu F&B của WeMap và OSM kỳ 06/12/2026, các ngành khác trích OSM Geofabrik. H3 tổng hợp WorldPop R2025A 2025 và thu nhập ước lượng SAE gán theo phường xã có tâm ô. Thời kỳ và giấy phép đối chiếu `docs/DATA_SOURCES.md`, ngày tổng hợp lưới không đảm bảo mọi biến cùng ngày khảo sát. Các nguồn POI áp dụng ODbL 1.0, WorldPop dùng CC BY 4.0.
- Tập toàn bộ và tập đủ dữ liệu có số POI tương ứng là ăn uống 73.805 / 73.760, bán lẻ 2.825 / 2.824, y tế 755 / 752, giáo dục 2.411 / 2.408, tài chính 1.841 / 1.839 và tiện ích 2.706 / 2.705. Như vậy mẫu tính toán loại 55 POI. Độ phủ theo mã phường xã của ăn uống và giáo dục là 126/126, bán lẻ 111, y tế 91, tài chính 80, tiện ích 119. Phân bố này có thể phản ánh cả thị trường và cường độ thu thập.
- Đối chiếu H3 Python với biên `mcp-server/src/hanoi-boundary.json` thấy đủ 4.168 mã có tâm trong thành phố. Hợp hình học H3 và Shapely, đo UTM 48N, còn 30,02 km² trong đường biên chưa được ô nào phủ, tương đương 0,894% diện tích tính theo bộ biên này. Thêm khoảng 14,98 km² giao với 55 ô có tâm ngoài thành phố, thiếu thu nhập. Đây là hạn chế phủ vùng của lưới, không phải bỏ sót dải khi tải. UI xác nhận điểm ở Phú Cát ngoài lưới và điểm ở Mỹ Đức thiếu dữ liệu. Xem `gis/coverage.json`, `gis/point-0.png`, `gis/point-2.png`.
- Điểm trùng đỉnh [105.8447876370961, 21.013142340130553] có ba ô cùng biên. H3 Python chọn 88415cb4e9fffff, h3-js chọn 88415cb4c5fffff. Chấp nhận ô bất kỳ thực sự chung đỉnh. Không khẳng định hai thư viện luôn trả cùng ID tại điểm suy biến. Nếu cần tái lập tuyệt đối giữa ETL và trình duyệt nên lưu ID được chọn cùng tọa độ và quy tắc xử lý đồng biên.

**Đánh giá toán học.** Bộ thử `gis/evaluate.py` tính độc lập bằng trung hạng của pandas, trung bình với NumPy, H3 Python và Shapely. Mã JS gọi bản biên dịch sản phẩm và repository frontend qua mô phỏng lớp dữ liệu. `gis/actual.json` lưu kết quả thô từng ứng viên, `gis/validation.json` lưu đối chiếu. Kiểm tra 29 lượt chọn gồm một lần lặp điểm đầu và 37 cấu hình thật trên bản chụp. Hai trường hợp tổng trọng số 0 bị từ chối đúng trong chế độ phụ thuộc điểm, thiếu cung vẫn tính. Các cấu hình còn lại khớp tập mã, thứ hạng theo trị số và giá trị mỗi ứng viên. Độ lệch tuyệt đối lớn nhất 5,69 × 10⁻¹⁴ sau khi làm tròn lên. Không bắt buộc thứ tự giữa các ứng viên đồng hạng. Năm ca cấu hình mẫu chỉ xác nhận việc ánh xạ và sử dụng đúng cấu hình đã khai báo. Chưa có bộ kết quả bán hàng ngoài thực địa để xác nhận tính tối ưu.

1. **Điểm phù hợp và mẫu ngành.** Phân vị bằng 100 × (hạng trung bình từ 1 − 1)/(n − 1), đảo chiều số cơ sở cùng ngành. Tổng điểm chia tổng trọng số. Điểm [105.84, 21.02] thuộc phường Văn Miếu - Quốc Tử Giám, ô 88415cb4ebfffff, đạt 74,37515/100 cho ăn uống dù có 576 cơ sở. Các yếu tố lần lượt khoảng 99,52 / 99,87 / 0,70 / 99,05 / 96,60. Điều này giải thích ảnh hưởng mạnh của dân số, thu nhập và tiện ích. Tương quan thứ hạng dân số–thu nhập 0,621, dân số–bổ trợ ăn uống 0,580, dân số–ít cạnh tranh −0,664 cho thấy các biến phụ thuộc nhau. Không chứng minh được mức đếm trùng tác động kinh tế chỉ từ hệ số này. Với 302 ô có 1–99 người, điểm mặc định cao nhất trong năm ngành là 55,97. Trong 1.999 ô có cư dân nhưng không có POI, giáo dục vẫn đạt tới 75,05. Trọng số chỉ ưu tiên ít cạnh tranh sẽ cho các ô không đối thủ đồng hạng, không phân biệt mức cầu. Không thể suy từ zero POI ra không có cạnh tranh thực tế. Mẫu ngành là giả định công khai trong mã, chưa được hiệu chỉnh theo giao dịch, tỷ lệ lấp đầy hay tần suất ghé thăm. Cần tách loại cà phê, nhà thuốc, cửa hàng tiện lợi trước khi diễn giải số đối thủ trực tiếp.
2. **Thiếu cung.** Tính bằng Python từ tổng nguồn cung trên các ô đủ dữ liệu nhân trung bình hai tỷ trọng dân số và tổng thu nhập. Chênh lệch bằng tham chiếu trừ ghi nhận, chỉ xếp phần dương. Chênh lệch tương đối khi so ngành có thể âm ở nơi dư cung. Tại điểm trên, tỷ trọng dân số là 29.551/8.485.997 và tỷ trọng sức mua là (29.551 × 11.991.000)/71.300.317.617.000. Tham chiếu ăn uống 311,713, chênh −264,287 và tỷ lệ −84,79%. Ứng viên đầu toàn thành phố ở ô 88415cb4cbfffff có chênh +76,232. Thu hẹp đa giác và áp ngưỡng 5.000 dân, 10 cơ sở không làm thay đổi mẫu số toàn thành phố. Khi tổng cung, dân số hoặc tổng thu nhập bằng 0, không có xếp hạng thiếu cung. Đây là phép so tương đối phân bổ số POI, chưa đo công suất, sức hút ngoài vùng, khách vãng lai, giá, độ bão hòa hay doanh thu. Chênh +76,232 không dự báo mở thêm 76 cửa hàng.
3. **Tương đồng.** 100 trừ căn trung bình bình phương có trọng số của chênh lệch phân vị. Hai ô giống nhau đạt 100%, đối lập 0%, chỉ khác dân số tối đa 50%, cùng tổng nhưng đảo hai tiêu chí 29,29%, khác ở tiêu chí bị loại 100%. Không thấy ô trùng hoặc chính ô mẫu trong tập ứng viên. Top 5 quanh mẫu trung tâm có hai cặp liền kề trong từng ngành ăn uống và bán lẻ, một cặp cho từng ngành còn lại. Tương đồng cao mô tả sự gần nhau về phân vị. Khi tìm nơi mở rộng chuỗi có thể lọc thêm khoảng cách hoặc trùng vùng phục vụ. Giá trị phần trăm không đo xác suất thành công.
4. **Đa giác.** Tính cả tâm trên biên, cộng trọn ô đủ dữ liệu khác với nội suy theo diện tích và khác với đếm POI theo tọa độ. Hình chữ nhật gần trung tâm có 1 tâm, 28.150 người, 919 cơ sở ăn uống theo ô, so với xấp xỉ 14.992 người nội suy diện tích và 323 POI thực trong vùng. Dải hẹp có 42 POI, không có tâm, nội suy khoảng 2.664 người. Vùng rất nhỏ chứa 1 tâm cho 29.551 người theo ô, khoảng 68 người nội suy và 0 POI. Đây là sai khác phương pháp lớn ngay khi chương trình tuân thủ đặc tả. Nội suy ở đây là tỷ lệ diện tích cắt trong mặt phẳng kinh vĩ độ trên các ô nhỏ và giả định phân bố đều, chỉ dùng đối chiếu. `validation.json` có tổng thu nhập suy ra theo hai cách. UI hiện không công bố thu nhập gộp theo vùng nên chưa xác minh trường này ở UI. Dùng tỷ lệ giao hoặc raster chi tiết cho vùng hẹp. Lớp POI ẩn kết quả khi khung có 8.207 điểm ăn uống và khi mô phỏng nhận 2.000 hay 2.001 đối tượng. 1.999 đối tượng vẫn được đếm. Chưa kiểm tra thực thi RPC qua JWT.

**Hiệu năng riêng bộ máy tính.** Node 22.18.0, dữ liệu nạp từ RAM, không có thời gian mạng hay render. `actual.json` ghi lần nạp và kiểm tra lưới 350,68 ms. Hàm research với các cấu hình trên cùng lưới cho trung vị và cực đại tương ứng 16,32 và 55,10 ms khi chấm điểm (57 lượt, gồm chọn điểm và kiểm tra đa giác), 17,32 và 35,46 ms khi tính thiếu cung (15 lượt), 13,12 và 35,81 ms khi tính tương đồng (20 lượt). Mỗi thay đổi trọng số thực hiện lại năm lượt xếp hạng phân vị và sắp ứng viên, chi phí O(n log n) cộng kiểm tra đa giác O(n × số đỉnh). Có thể lưu lại phân vị và tổng theo kỳ, ngành, danh tính và quyền xem. Khi mở rộng dữ liệu, dải cố định dễ chạm trần, nên chia thích nghi và đối soát số mã toàn kỳ.



### Tài chính và diễn giải kinh doanh

Dùng [phân số chính xác và tìm kiếm nhị phân](../../output/qa/phase-1/run2/core/finance.py) để tìm mức đơn nguyên đầu tiên có lãi không âm. [Đối chiếu thứ hai](../../output/qa/phase-1/run2/core/cross-check.py) dùng Decimal và phép lấy trần. Với 69 bộ đầu có 54 bộ hợp lệ × 3 mức và 15 bộ từ chối đúng. Bộ thứ 70 phát hiện FIN-C. Kết quả của engine phụ thuộc giả định nhập vào. Hai lỗi nhập và hiển thị ở giao diện được kiểm riêng, nên kết quả tính toán khớp không bảo đảm số người dùng nhìn thấy là đúng.

Với vốn 800 triệu, định phí 25 + 35 + 15 = 75 triệu, đơn 45.000 đ, giá vốn 35%, 30 ngày, số dư sau giá vốn mỗi đơn là 29.250 đ. 85 đơn/ngày còn thiếu 412.500 đ/tháng, 86 đơn/ngày vượt 465.000 đ. Thuê tăng 20% làm tăng chi phí 5 triệu, phải bán thêm ít nhất 171 đơn/tháng hoặc 6 đơn đều mỗi ngày để duy trì mức lãi.

| Mức | Đơn/ngày | Doanh thu tháng (đ) | Giá vốn (đ) | Lãi trước thuế (đ) | Hoàn vốn (tháng) |
|---|---:|---:|---:|---:|---:|
| Thấp | 120 | 162.000.000 | 56.700.000 | 30.300.000 | 26,40 |
| Cơ sở | 150 | 202.500.000 | 70.875.000 | 56.625.000 | 14,13 |
| Cao | 180 | 243.000.000 | 85.050.000 | 82.950.000 | 9,64 |

Giá vốn bằng tiền được kiểm qua doanh thu trừ định phí và lợi nhuận. UI chỉ có giá vốn phần trăm ở đầu vào. Các mức làm tròn số đơn có thể trùng khi số đơn nhỏ. Đổi vốn từ triệu sang đồng đúng. Khi lãi không dương không tạo hoàn vốn. Mô phỏng chi phí cố định và tỷ lệ giá vốn không đổi nên bỏ qua công suất phục vụ, vốn lưu động, mùa vụ, thuế, lãi vay và chiết khấu dòng tiền. Chi phí tính toán cố định theo ba mức. Chưa có dữ liệu giao dịch để hiệu chỉnh số đơn theo vị trí.

### Kiến trúc, chất lượng và triển khai

- **Phân tách trách nhiệm** được kiểm qua `frontend/src/features/market-research/{repository.ts,store.ts,research-panel.tsx,finance-panel.tsx}` và `mcp-server/src/market-engine.ts`. Strict bật. H3 kiểm tra loại, độ phân giải, hình học, kỳ, tổng ngành và trùng lặp. Các trường ngành bằng 0 được ETL lược bỏ nên chỉ chấp nhận khi khớp tổng POI. Dữ liệu hỏng danh mục vẫn có thể bị coi là rỗng. UI xử lý cả thao tác bản đồ, lỗi và kết xuất danh sách trong một component lớn. Nên tách phần kết quả và giả định tài chính khỏi điều phối truy vấn.
- **Tính nhất quán** nhờ dùng chung hàm tính ở frontend và MCP. Nhược điểm là hai phía vẫn ghép tham số truy vấn và xử lý lỗi riêng. Không thấy cơ chế cố định cùng kỳ giữa hai lượt gọi độc lập. Bốn mốc chia dải, giới hạn 2.000, số đề xuất 5 trên UI và 10 ở MCP cần được kiểm tra cùng hợp đồng khi mở rộng. Chưa có bằng chứng thống kê để coi các trọng số đặt tay là tối ưu.
- **Trạng thái** dùng query key theo người dùng cho lưới, phường xã và kịch bản, thêm ngành và đa giác cho POI. Thời hạn làm mới 15 phút cho dữ liệu thị trường, 5 phút cho kịch bản. Có AbortSignal, useMemo, dọn overlay, hủy vẽ khi đổi tab. `useResearch()` không chọn riêng trường trong MapCanvas và panel, nên mọi cập nhật store đều có thể kích hoạt render. Đề nghị dùng selector và kiểm chứng bằng React Profiler trước khi tối ưu. Đã thấy hủy request ở NET-12. Xem [bằng chứng lỗi mạng](../../output/qa/phase-1/run2/core/fault.json). Hai ngoại lệ NetworkError lúc chuyển offline cần theo dõi, UI tự hồi phục. Không kết luận không có lỗi mạng khác.
- **Phiên** được tách tại QueryProvider theo userId, MapWorkspace có reset, `use-session-sync.ts` theo dõi focus và sự kiện đăng nhập, có cleanup. Chưa thử hai tài khoản hoặc mất cookie trước lần kiểm tra đầu. Quyền thực phải được kiểm qua phiên thật. Việc thay userId trong bài thử chỉ để dựng giao diện và không cấp quyền trên Cloud.
- **Chuỗi build** dùng `frontend/tsconfig.json` trỏ @market sang file nguồn ngoài frontend và `next.config.ts` mở gốc Turbopack lên thư mục cha, phù hợp phần Root directory trong tài liệu Next 16.4.6 cài tại máy. Phải có cả hai thư mục, lockfile, decimal.js, h3-js và JSON địa giới. [Log frontend](../../output/qa/phase-1/run2/core/frontend.log) và [log MCP](../../output/qa/phase-1/run2/core/mcp-server.log) xác nhận sáu lệnh bắt buộc, 17 test mặc định và 5 test AI bổ sung, không bỏ qua test. Trong 17 test có 2 ca tài chính, 6 ca GIS đánh số, kiểm tra schema MCP và các ca mô hình, tải dữ liệu, vùng. Tên từng bài nằm trong TAP. Không lấy kết quả kỳ trước làm bằng chứng.
- **CI** dùng Node 22. Job frontend cài cả hai thư mục, job market-research chạy npm test rồi 5 test AI. Job kiểm DB không chạy theo phạm vi. [Bản sao sạch](../../output/qa/phase-1/run2/core/clean.log) dùng đúng các tệp hiện tại do Git liệt kê, gồm tệp chưa theo dõi, không sao chép .env, dist, .next hoặc node_modules. Cài mới, kiểm tra kiểu và build qua trên Windows. [Kiểm tra HEAD và trace](../../output/qa/phase-1/run2/core/deploy.json) cho thấy checkout nguyên trạng không chứa sáu đường dẫn trọng yếu. Chưa chứng minh chạy trên Ubuntu CI. Không tự thêm tệp vào index.
- **Production** cần kiểm lại cấu hình cho phép provider, môi trường hỗ trợ tiến trình con, phụ thuộc runtime và cách đóng gói `mcp-server/dist`. Trace route chat có 116 mục, không thấy dist MCP. `codex-provider.ts` tìm entry theo đường dẫn lúc chạy. Đây là rủi ro với hệ thống chỉ sao chép tệp trace. API trả 503 do provider chưa bật trong cấu hình hiện tại. Không suy ra mọi môi trường triển khai đều thiếu dist. Cần kiểm tra artifact thực trên hosting đích.

### WebGIS AI và máy chủ đọc dữ liệu

**Giới hạn xác minh.** Bài kiểm thử dùng provider thật qua hàm `createCodexLocalProvider`, SDK thật và tiến trình `mcp-server/dist/index.js` thật. Không có phiên WebGIS được cấp để kiểm tra SSR, RLS và lưu lịch sử trên Cloud. Phiên CLI dùng để gọi mô hình độc lập với đăng nhập WebGIS. API thật trả 401 ở development khi chưa đăng nhập và 503 ở production mặc định, phù hợp `frontend/src/lib/env/server.ts` và `frontend/src/app/api/ai/chat/route.ts:39–63`. Bản triển khai mặc định này chưa phục vụ AI. Cần kiểm tra riêng môi trường hỗ trợ tiến trình con, tệp dist và provider được cấu hình.

Ba lớp bằng chứng được kiểm tra riêng, mọi đường dẫn bằng chứng ở phần này tính từ `output/qa/phase-1/run2/ai/`.

- `provider.cjs` gọi mô hình với 12 câu trong yêu cầu. `harness.cjs` trả dữ liệu giả lập 37 ô qua máy chủ HTTP riêng trên loopback, không chạy Supabase local. Các RPC bổ sung về bán kính và metadata khác trả 404 có chủ đích. Xem `q1.json` tới `q12.json` để truy lại prompt người dùng, ngữ cảnh, tham số, kết quả công cụ, số truy vấn, phản hồi và lệnh bản đồ. Q5 mang theo câu trả lời Q1 và bảng. Q8–9 có giả định chuẩn trong lịch sử. Không giả định bộ số này được gửi tự động khi người dùng chỉ mở bảng tài chính.
- `stdio.cjs` gọi qua giao thức MCP, phát lại 4.223 ô nguồn Cloud từ `../gis/cloud.json` với dữ liệu POI riêng được mô phỏng. `verify.py` tính độc lập thứ hạng bằng SciPy rankdata, NumPy, h3-py và Shapely. Cùng sử dụng đường biên lưu trong dự án. Khớp top 5, số ứng viên, tọa độ, trọng số và thứ hạng ở 10 biến thể đối chiếu. Các kết quả xếp hạng thành công trong 12 lượt AI cũng khớp bài tính riêng trên 37 ô giả. `verified.json` so thứ tự công cụ, còn `tables` và `pins` cho phép so thứ tự trình bày. Tất cả 13 công cụ công bố readOnlyHint. 74/74 request ở bài chạy stdio có đúng dấu phiên mô phỏng, thiếu phiên bị chặn trước khi gửi. Các thử nghiệm này chưa chứng minh chính sách thực tế của Cloud.
- `browser.py` dùng Chrome 1440 × 900, bản production, WeMap, mock định danh SSR, lịch sử trong bộ nhớ và phát lại SSE Q1, Q5. Hai lần dựng trang có lỗi phía client trong phiên thay HTML để gắn định danh. `multi.py` tái hiện cảnh báo hydration khi mock SSR nên không quy kết thành lỗi sản phẩm. `browser.json` lưu payload, văn bản, nhãn ghim và mã phản hồi. `base.png`, `live-replay.png`, `reloaded.png` đối chiếu ba bước. `multi.png` phát lại riêng SSE Q3 để quan sát ghim, không gửi lại câu hỏi đến mô hình. `offline.cjs` xác nhận provider không tạo câu trả lời khi thiếu entry MCP. Đây là bài thử trực tiếp hàm, chưa đo lỗi tiến trình MCP giữa luồng thực.

| Câu | Thời gian provider (ms) | Request tới RPC hoặc bảng giả lập | Quan sát |
|---|---:|---:|---|
| 1 | 67.272 | 19 | F&B, 5 ghim đúng UI. 12 lần gọi công cụ phụ thiếu fixture. |
| 2 | 48.352 | 5 | Bán lẻ, mẫu mặc định đúng. |
| 3 | 51.829 | 32 | 5 lần xếp hạng gap, một lần/ngành. Thứ tự ghim khác bảng. |
| 4 | 52.030 | 6 | 5 ghim trong 21 ứng viên, loại mẫu. |
| 5 | 33.786 | 5 | So đúng hai ô. Giữ cả 5 ghim của danh sách. |
| 6 | 102.054 | 10 | Gọi limit 5 rồi 8 để bao hết 8 ô. |
| 7 | 74.047 | 12 | Limit 8, rồi 22 ngoài schema, thử lại 10. Đúng 8 ghim cuối. |
| 8 | 30.483 | 0 | Hai lần mô phỏng. Cần tăng 171 đơn/tháng. |
| 9 | 30.339 | 0 | Một lần mô phỏng trả đủ ba kịch bản. |
| 10 | 50.421 | 13 | Không xác nhận mặt bằng hay giá thuê. Có 5 ô ưu tiên đi tìm. |
| 11 | 18.558 | 0 | Nêu phạm vi Hà Nội. |
| 12 | 28.095 | 0 | Hỏi thêm giả định, không bịa doanh thu. |

Thời gian đo từ đầu đến cuối hàm streamReply, gồm khởi tạo và mô hình, chưa gồm UI hay Cloud thật. Hai chuỗi câu hỏi chạy đồng thời trên máy đang build và kiểm thử, một mẫu mỗi câu. Trung vị 49.386,5 ms. Q3 tải lặp danh mục và 4 dải cho từng ngành. Nên tái sử dụng cùng bộ ô trong một lượt có cùng phiên và kỳ. Không dùng thời gian này làm cam kết vận hành.


**Giới hạn phương pháp.** Q3 so sánh mức thiếu tuyệt đối cực đại ở một ô cho mỗi ngành, chịu ảnh hưởng số lượng và độ phủ POI. Không đủ căn cứ chọn ngành cho toàn vùng. Q1 dùng F&B làm chỉ báo cho quán cà phê. Q8–9 là mô phỏng theo giả định. Không có nguồn xác nhận giá thuê, lưu lượng hay doanh số. Kết quả 12 lượt đơn lẻ không chứng minh độ ổn định của mô hình khi lặp lại.

### Giao diện và hồi quy


- **Nhóm chính** gồm 87 ca trong [cases.json](../../output/qa/phase-1/run2/browser/cases.json). Có 85 PASS và 2 FAIL thuộc một lỗi. Các ca dùng Chromium 148.0.7778.96 headless với Playwright Python, cảm ứng được mô phỏng. Đánh giá thao tác bàn phím giới hạn ở đổi tab bằng Space, Shift+Tab, Enter, Home/End cho các thanh trọng số và Escape khi vẽ. Chưa đo khả năng tiếp cận bằng trình đọc màn hình hoặc đối chiếu toàn bộ tỷ lệ tương phản. Ảnh [nền vệ tinh](../../output/qa/phase-1/run2/browser/satellite.png) và [vệ tinh có nhãn khi vẽ](../../output/qa/phase-1/run2/browser/hybrid.png) cho thấy đường biên còn nhận diện được. [V16](../../output/qa/phase-1/run2/browser/V16.png) ghi lại trạng thái chuyển nền trước khi ảnh tải xong.
- **Khách thật**. [guest.json](../../output/qa/phase-1/run2/browser/guest.json) ghi phiên truy cập trực tiếp máy chủ development cổng 3000, không thay HTML và không mô phỏng HTTP. Kiểm tra yêu cầu đăng nhập, mô phỏng hòa vốn, tải lớp đường và 604 địa điểm doanh nghiệp công khai, đổi nền. Có 75 phản hồi 200 trong nhóm bản đồ, 4 cảnh báo WebGL và không có ngoại lệ trang hay cảnh báo hydration ghi nhận trong phiên này.
- **Phiên mô phỏng**. Cổng 3211 chạy production build. [harness.py](../../output/qa/phase-1/run2/browser/harness.py) thay giá trị userId trong dữ liệu khởi tạo phía trình duyệt và chặn yêu cầu Supabase. Mỗi phiên này có một lỗi React 418 khi hydrate HTML của khách với dữ liệu đã thay. Không dùng lỗi đó để kết luận sản phẩm có lỗi hydration. Chưa xác minh phiên SSR đã đăng nhập, đồng bộ Cloud, OTP hay quyền RLS bằng các ca này.
- **Dữ liệu**. Phản hồi H3 và địa giới dùng [bản chụp từ bảng thật](../../output/qa/phase-1/run2/gis/cloud.json), nhóm POI nằm trong [một khung giới hạn](../../output/qa/phase-1/run2/gis/poi.sql). Các ca V01–18 kiểm hành vi chỉnh hình trên bản đồ. Không dùng tổng POI trong ảnh vùng lớn để khẳng định số toàn thành phố. [screen.json](../../output/qa/phase-1/run2/browser/screen.json) và [flow.json](../../output/qa/phase-1/run2/browser/flow.json) dùng nền dự phòng. Ở tám cỡ màn hình không có tràn ngang của phần tử đã đo, bề ngang panel 267–328 px, chiều cao nút nhỏ nhất quan sát 27 px. Chưa kiểm trên điện thoại vật lý.
- **Hồi quy**. [regress.json](../../output/qa/phase-1/run2/browser/regress.json) dùng dữ liệu khảo sát giả lập và lưu kịch bản trong RAM. [rings.csv](../../output/qa/phase-1/run2/browser/rings.csv) là bản xuất thật từ giả lập. [modules.json](../../output/qa/phase-1/run2/browser/modules.json) dùng tên và hình học phường, xã từ bản chụp, mã địa bàn và số liệu chi tiết giả lập. RX04 chỉ xác nhận địa bàn được giữ khi đổi panel. Fixture không đủ để kết luận về toàn bộ danh mục địa giới. RX06 kiểm bật lưới và hiển thị kỳ, số ô. RX07 kiểm mở khung nhập GeoJSON/CSV, không thực hiện lưu lên Cloud. RX08 kiểm đúng ngữ cảnh ở trang mở đầu AI, không kiểm câu trả lời.
- **Kiểm chứng chéo**. [X01](../../output/qa/phase-1/run2/browser/X01.png) cho thấy mất lựa chọn kịch bản khi yêu cầu lỗi 503 mà không có thông báo. [test-gap](../../output/qa/phase-1/run2/browser/test-gap.png) cho thấy ô ở Xã Ba Vì 4 dân, mã `88415dd48bfffff`, hiển thị chênh lệch +0 và tham chiếu 0. [small-reference](../../output/qa/phase-1/run2/browser/small-reference.png) ghi ô kế cận chỉ 1 dân. Đây là các phép lặp kiểm chứng, đã loại khỏi 87 ca để tránh đếm trùng với phần kiểm tra lỗi tải dữ liệu và thuật toán.


<a id="performance"></a>

## F. Hiệu năng đo được

Máy Windows, i7-8750H, 12 luồng, Chrome 159 headless với SwiftShader và Playwright ở 1440 × 900. Máy còn chạy build và các bài kiểm thử khác. Đo một phiên production qua loopback với dữ liệu lưới và 126 phường xã được phát lại, nền bản đồ thật. Không quy đổi sang thời gian mạng Supabase. P95 dùng phần tử ở hạng làm tròn lên của 0,95 × số lượt. [Thời gian từng thao tác, yêu cầu, CDP](../../output/qa/phase-1/run2/core/stress.json) · [Đối chiếu thống kê](../../output/qa/phase-1/run2/core/cross-check.json) · [Đo engine](../../output/qa/phase-1/run2/core/bench.json).

| Hoạt động | Lượt | Trung vị hoặc số đo đơn (ms) | P95 (ms) | Phạm vi |
|---|---:|---:|---:|---|
| Lần đầu mở Mặt bằng | 1 | 544 | — | Từ thao tác nhấn đến thấy tab Vị trí |
| Lần đầu có kết quả | 1 | 1.163 | — | Cùng mốc đầu đến nút Chọn mẫu, gồm tải và xử lý lưới |
| Nạp và xác thực 4.223 ô | 11 | 183,0 | — | Node, dữ liệu có sẵn trong RAM |
| Chấm điểm / Thiếu cung / Tương đồng | 11 mỗi loại | 19,0 / 14,7 / 19,3 | — | Chỉ hàm research |
| Xếp hạng với vùng bốn đỉnh | 11 | 10,8 | — | 115 ứng viên, không gồm RPC POI |
| Đổi ngành | 30 | 94,1 | 132,1 | Từ thay đổi select qua hai khung hình |
| Đổi trọng số | 100 | 87,9 | 125,0 | Sự kiện input qua hai khung, kéo chuột thật kiểm riêng |
| Chọn điểm | 30 | 299,3 | 572,0 | Từ nhấn bản đồ tới thoát chế độ chọn |
| Chuyển sang tương đồng | 1 | 502,6 | — | Đến khi xuất hiện tiêu đề kết quả |
| Hoàn tất tam giác | 20 | 471,0 | 577,5 | Đến nút Bỏ vùng, không chờ đếm POI |
| Phản hồi AI | 12 câu | 49.386,5 | — | 18.558–102.054, thời gian provider, khác nội dung từng câu |

- **Mạng** có 159 request toàn trang trong bài stress, 125 fetch, 65 phản hồi ở lớp mô phỏng. Bốn dải H3 2.016.836 byte, cộng danh mục và địa giới là 2.382.515 byte JSON không nén. Một lượt danh mục, bốn lượt H3 và một lượt phường xã. 20 lần vẽ sinh 20 truy vấn POI. Chuyển Bán kính ↔ Mặt bằng 30 vòng, đóng mở 10 cặp, pan/zoom 10 cặp không tải lại lưới. Trong lần stress, get_poi_stats nhận mảng sai hợp đồng và bị gọi 32 lần. [Đối chứng trả object hợp lệ](../../output/qa/phase-1/run2/core/recheck.json) chỉ thêm một lượt trong 10 vòng. Không gán 32 lần gọi thành lỗi cache sản phẩm.
- **CPU và bộ nhớ** theo Chrome DevTools Protocol trong 99,68 giây từ lúc sẵn sàng tới cuối. TaskDuration tăng 86,90 giây, tương ứng 87,2% thời gian luồng chính bận. Riêng 100 cập nhật trọng số gần 99,7%. Đây không phải phần trăm CPU toàn máy. JS heap sau ép GC tăng 26,08 → 38,23 MB, gồm các truy vấn vùng khác nhau và bản đồ. Từ vòng chuyển module 10 tới 30 tăng khoảng 0,95 MB. Listener 456 → 456, DOM node 1.288 → 1.298, giữ 5 marker. Không thấy tăng listener lũy tiến trong bài này. Chưa loại trừ rò bộ nhớ kéo dài hoặc render thừa.
- **Ưu tiên tối ưu** là lưu phân vị theo kỳ, tài khoản và ngành, chỉ tính lại tổng trọng số và tập đề xuất cần thiết, đo lại độ trễ kéo thanh, giới hạn thời gian giữ cache vùng. Đo lại khi không chạy build và khi có phiên thật trước khi đặt mục tiêu vận hành.

<a id="score"></a>

## G. Điểm đánh giá trên thang 100

Điểm là nhận định QA theo mức ảnh hưởng có bằng chứng. Cột chưa đánh giá giữ riêng phần chưa thể đo, tránh mặc định kết quả tốt hoặc xấu cho các luồng bị chặn.

| Tiêu chí | Tối đa | Điểm đã xác nhận | Chưa đánh giá | Căn cứ |
|---|---:|---:|---:|---|
| Chính xác nghiệp vụ | 25 | 18 | 2 | Mô hình toán khớp, nhập tiền sai, chưa hiệu chỉnh theo giao dịch |
| GIS và dữ liệu | 20 | 14 | 1 | Lưới đủ mã, 6 sai lệch, sai biên POI, chưa gọi RPC thật |
| Tích hợp WebGIS AI | 15 | 9 | 3 | Provider, công cụ và replay, 3 lỗi, thiếu xác nhận xuyên suốt |
| UI/UX | 10 | 7 | 1 | 8 viewport, nhãn cắt, làm tròn, thiếu thiết bị thật |
| Hiệu năng | 10 | 7 | 1 | Tái sử dụng cache, chi phí kéo thanh, chưa đo mạng Cloud |
| Ổn định | 10 | 6 | 1 | Hồi phục và hủy tải, lỗi kịch bản, chưa thử đổi tài khoản |
| Chất lượng và bảo trì | 10 | 8 | 1 | Strict, dùng chung thuật toán, rủi ro phụ thuộc và trace, chưa triển khai thực |
| **Tổng** | **100** | **69** | **10** | **69 điểm xác nhận trong 90 điểm có thể đánh giá** |

Chưa chấm 10 điểm còn lại. Không chuẩn hóa điểm đã xác nhận lên 100. Điểm tổng không thay thế quyết định xử lý P1.

<a id="decision"></a>

## H. Kết luận và thứ tự khắc phục

**NOT READY.** Có thể dùng kết quả hiện tại để thử nghiệm phương pháp sàng lọc và lập danh sách đi khảo sát có kiểm soát. Chưa đủ tin cậy để lựa chọn hợp đồng thuê, dự báo doanh số hoặc tự động quyết định mở cửa hàng.

1. **Xử lý hai P1 trước.** Chuẩn hóa đầu vào tiếng Việt và xác nhận trên Chrome, Firefox, bàn phím di động. Thống nhất địa giới dùng để gán thu nhập và hiển thị. So lại sáu điểm, toàn bộ hạng và từng top 5 trên bản dữ liệu được duyệt.
2. **Kiểm tra điều kiện phát hành.** Đưa đủ tệp vào bản phát hành, so sánh ba migration còn lệch, kiểm tra RPC bị thiếu và gói chạy AI. Dùng môi trường kiểm thử được cấp phép để xác nhận hai tài khoản, hết phiên, RLS, lưu và tải lại lịch sử, 12 câu xuyên suốt cùng marker trên production. Không thay đổi Cloud trong đợt kiểm thử này.
3. **Sửa nhóm P2 về dữ liệu và trạng thái.** Phân biệt thiếu kỳ, lỗi tải và giá trị 0. Gắn ghim với từng kết quả, ánh xạ ghim về bảng. Đếm POI trên hình học gốc. Giữ dấu của số nhỏ và kiểm soát ngưỡng nguyên an toàn. Chạy lại toàn bộ ca FAIL cùng các ca sát biên được nêu ở mục D.
4. **Hoàn thiện UI và hiệu năng.** Giữ nhãn trong viewport, giảm tính lại khi kéo trọng số, kiểm tra trên thiết bị thật và đo lại dưới tải đại diện. Trước khi dùng cho kinh doanh, kiểm định trọng số với dữ liệu địa điểm có kết quả vận hành, kiểm kê thực địa và đánh giá riêng từng loại cửa hàng.

### Lưu vết và tái lập

Tất cả tệp của lần này nằm trong [run2](../../output/qa/phase-1/run2/). Các script ghi đè kết quả cùng tên khi chạy lại, vì vậy nên dùng bản sao. [GIS](../../output/qa/phase-1/run2/gis/findings.md), [Playwright](../../output/qa/phase-1/run2/browser/findings.md) và [WebGIS AI](../../output/qa/phase-1/run2/ai/findings.md) ghi điều kiện từng nhánh. Trong `core`, chạy `python finance.py`, `node bench.mjs`, `python precision.py`, `python money-ui.py`, `python extra.py`, `python stress.py`, `python fault.py`, `python recheck.py`, `python income-ui.py` và `python exports.py` với các máy chủ tương ứng 3000 dev, 3211 production và 3212 bản sạch không cấu hình. Dùng Chrome, Firefox và Playwright Python theo đường dẫn trên máy kiểm thử. Các bài mô phỏng chặn yêu cầu cơ sở dữ liệu trước khi trả kết quả trong RAM. Tệp `core/finance.json` chứa các giả định kiểm thử riêng, không phải dữ liệu được nạp lên Cloud.
