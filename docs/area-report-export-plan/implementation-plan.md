# Kế hoạch xuất báo cáo phân tích khu vực

## Ước tính trong báo cáo bán kính

Ứng dụng tính tại thời điểm xuất tệp. Dân số dùng quy mô dân số xã/phường từ đề án sắp xếp năm 2025, với kỳ dữ liệu 01/07/2025 đến 30/06/2026. Mỗi xã/phường đóng góp dân số theo tỷ lệ diện tích giao với vùng tròn. Phương pháp giả định dân số phân bố đều trong từng xã/phường.

Thu nhập dùng số liệu sơ bộ năm 2024 của Cục Thống kê theo địa giới 63 tỉnh, thành phố. Mỗi tỉnh đóng góp vào bình quân theo trọng số dân số năm 2024 phân bổ theo diện tích giao. Kết quả mang tính tham chiếu và có thể chênh với thu nhập thực tế của khu vực nhỏ.

PDF và CSV ghi nhãn “ước tính”, kỳ, nguồn và phương pháp. Chỉ tiêu để trống khi vùng không giao với địa giới có dữ liệu hoặc thiếu số liệu tại một đơn vị có phần giao. Các tệp trong phần mẫu bên dưới minh họa phiên bản trước khi bổ sung ước tính. [Nguồn dữ liệu](../DATA_SOURCES.md)

## Rà soát sau khi dựng mẫu

| Phạm vi | PDF | CSV |
| --- | --- | --- |
| Địa bàn có đủ chỉ tiêu | [Mẫu địa bàn](samples/mau-dia-ban.pdf) | [Số liệu mẫu địa bàn](samples/mau-dia-ban.csv) |
| Bán kính thiếu dữ liệu dân số và thu nhập | [Mẫu bán kính](samples/mau-ban-kinh.pdf) | [Số liệu mẫu bán kính](samples/mau-ban-kinh.csv) |

Các mẫu dùng số liệu giả lập. Mỗi PDF có một trang, gồm phạm vi, ba chỉ tiêu chính, biểu đồ cột và số liệu từng nhóm ngay cạnh biểu đồ. CSV dùng cùng snapshot với PDF, có tiêu đề tiếng Việt, cột giá trị dạng số và ô trống kèm lý do khi thiếu dữ liệu. Biểu đồ nằm trong PDF. CSV có số lượng và tỷ trọng để dựng lại biểu đồ.

Các quyết định dưới đây cập nhật những phương án còn mở ở phần khảo sát và thiết kế.

- **Điểm tích hợp.** Cụm tải PDF và CSV nằm trong khung Địa bàn đang chọn và khung Khảo sát bán kính. Khi khảo sát nhiều vành, báo cáo tổng hợp toàn bộ vùng trong bán kính ngoài cùng.
- **Dân số và thu nhập địa bàn.** Tôn trọng kỳ và nguồn đã chọn. Khi để tự động, lấy bản ghi mới nhất có giá trị cho từng chỉ tiêu trên đúng UUID địa bàn và ghi kỳ, nguồn ngay cạnh chỉ tiêu. Khi kỳ hoặc nguồn khác nhau, tài liệu phải trình bày riêng. Snapshot trong kho đã ghi nhận thu nhập cấp tỉnh theo địa giới cũ và độ phủ dân số hiện hành chưa đầy đủ. [Nguồn dữ liệu](../DATA_SOURCES.md)
- **Dân số và thu nhập bán kính.** Với dữ liệu hiện mô tả trong kho, xuất POI và để trống hai chỉ tiêu trong CSV, ghi lý do mỗi hàng. PDF ghi “Chưa có dữ liệu” cạnh chỉ tiêu. Bản mẫu đáp ứng yêu cầu về định dạng và nội dung, còn yêu cầu có giá trị dân số và thu nhập trong vùng tròn cần nguồn địa lý đủ chi tiết cùng phương pháp được duyệt.
- **Cơ cấu POI.** Dùng tổng đầy đủ của phạm vi làm mẫu số. RPC báo cáo đề xuất trả tất cả nhóm, không giới hạn 15/12 nhóm như hai RPC hiện tại. Báo cáo mặc định tổng hợp mọi nhóm trong phạm vi, độc lập với lọc tìm kiếm và viewport bản đồ. Thể hiện kỳ POI là chưa được cung cấp nếu dataset thiếu metadata thời gian.
- **Tải xuống.** PDF phải là tệp tải trực tiếp và có font nhúng hỗ trợ tiếng Việt. Chọn thư viện sau khi xác minh font, kích thước và cách triển khai. CSV dùng UTF-8 BOM và CRLF, dấu phẩy làm dấu phân cách, số dạng thô, escape CSV và vô hiệu hóa công thức với trường văn bản có nguồn bên ngoài. Mở trực tiếp trong Excel cấu hình Việt Nam cần được kiểm thử vì ký tự phân cách phụ thuộc thiết lập vùng.

Mẫu mới chứng minh bố cục và hợp đồng dữ liệu. Kiểm tra nút tải, quyền Supabase, dữ liệu thật, tình huống nhiều nhóm và Excel cấu hình Việt Nam thuộc giai đoạn triển khai.

## Mục tiêu

Cho phép tải báo cáo PDF và CSV từ phạm vi người dùng đang chọn ở hai điểm vào hiện có: khung Địa bàn và luồng Khảo sát bán kính. Báo cáo gồm dân số, thu nhập, cơ cấu POI và biểu đồ, kèm kỳ dữ liệu, nguồn và phương pháp tính. Báo cáo phải phản ánh đúng phạm vi đang chọn và kỳ dân số được áp dụng, không nội suy hay gán số liệu của vùng lân cận.

## Khảo sát hiện trạng

### Giao diện và trạng thái

- `frontend/src/features/admin-units/admin-unit-detail.tsx` hiển thị chi tiết địa bàn được chọn trên bản đồ. `AdminUnitDetail` truy vấn `getAdminUnitDetail` và có thể chọn địa bàn làm phạm vi. Đây là điểm tích hợp xuất báo cáo tại khung chi tiết địa bàn.
- `frontend/src/features/admin-units/admin-unit-panel.tsx` hiển thị địa bàn được ghim/chọn trong tab Địa bàn. `selectedAdminUnit` được truyền qua hợp đồng workspace. Cần xác nhận đúng khung mà sản phẩm muốn đặt nút: chi tiết đối tượng địa bàn, panel danh sách địa bàn, hoặc cả hai. Ưu tiên một điểm vào nhất quán, tránh hai nút xuất trùng.
- `frontend/src/stores/map-store.ts` lưu `selectedAdminUnit` và `bufferZone`. `MapBufferOverlay` giữ tọa độ tâm, bán kính và nhãn. Vùng bán kính hiện là trạng thái bản đồ, không phải bản ghi có mã định danh hay thông tin kỳ dữ liệu.
- `frontend/src/features/ai-assistant/types.ts` định nghĩa `MapBufferZone` với `lng`, `lat`, `radiusMeters`, `label`. `map-workspace.tsx` nhận trạng thái này. Cần định vị UI hiện có cho kết quả Khảo sát bán kính trước khi chọn nút để bảo toàn luồng chính.
- `frontend/src/features/map/use-workspace-data.ts` gọi `get_layer_geojson` cho lớp dân số và POI theo viewport hoặc địa bàn. Các tập hợp GeoJSON này chịu giới hạn truy vấn và không phải nguồn đủ tin cậy để lập báo cáo tổng hợp đầy đủ. Không được cộng các feature đang hiển thị trên bản đồ làm tổng báo cáo.

### Dữ liệu và API

- `public.demographics_timeseries` lưu dân số, số hộ, thu nhập bình quân đầu người mỗi tháng, kỳ bắt đầu/kết thúc, nguồn và liên kết tới `admin_units`. Frontend đọc chuỗi theo địa bàn qua `frontend/src/features/demographics/repository.ts` (`listDemographicsForUnit`). Các giá trị có thể null và cần giữ nguyên trạng thái thiếu dữ liệu.
- `public.pois` lưu vị trí, nhóm, nguồn và `admin_unit_id`. RPC `get_poi_summary` trong `supabase/migrations/20261204200151_ai_analytics_rpcs.sql` trả tổng và số lượng theo nhóm cho địa bàn hoặc khung nhìn. RPC `analyze_buffer_zone` nhận tọa độ và bán kính, tính diện tích hình tròn, tổng POI, nhóm POI, POI gần nhất và chỉ tiêu H3 mới nhất.
- `analyze_buffer_zone` hiện không trả dân số, số hộ hay thu nhập. H3 summary chỉ trả chỉ số POI từ lưới H3 và không thay thế dữ liệu dân số/thu nhập.
- Hai RPC trên là `STABLE SECURITY INVOKER`, nên quyền RLS của người gọi tiếp tục được áp dụng. Có quyền thực thi cho `authenticated` và `service_role`. Bất kỳ RPC báo cáo mới nào cần giữ nguyên nguyên tắc này, kiểm tra kiểu/phạm vi đầu vào và không lộ dữ liệu qua service role trong client.
- `frontend/src/features/poi/repository.ts` hiện chỉ liệt kê danh mục POI. Tác vụ báo cáo cần repository chuyên dụng, không tái sử dụng dữ liệu POI đã phân trang hay giới hạn trên bản đồ.
- `frontend/src/features/analytics/` có mẫu repository và biểu đồ Recharts. Có thể dùng làm tham chiếu trình bày, nhưng `get_workspace_summary` là thống kê toàn hệ thống, không phải số liệu của phạm vi đang chọn.
- Chưa thấy thư viện PDF trong danh sách dependency của `frontend/package.json`. Cần chọn cơ chế tạo PDF có hỗ trợ font tiếng Việt và biểu đồ. Tránh thêm thư viện nếu có thể tạo PDF ổn định bằng khả năng nền tảng sẵn có; nếu dùng thư viện thì khóa phiên bản và cập nhật `package-lock.json`.

### Phương pháp số liệu cần chốt trước khi code

**Địa bàn**

1. Dân số, số hộ và thu nhập lấy theo đúng `admin_unit_id` và kỳ chọn. Nếu người dùng chưa chọn kỳ, quy tắc mặc định là kỳ mới nhất có bản ghi cho chính địa bàn đó, phù hợp README module dân số.
2. POI đếm trong hình học địa bàn, dùng logic spatial hiện có của `get_poi_summary`/RPC. Phân nhóm phải lấy toàn bộ kết quả trong phạm vi, không chỉ top nhóm hoặc giới hạn feature trên bản đồ.
3. Với cấp tỉnh, cần xác nhận dữ liệu dân số ở cấp tỉnh có bản ghi trực tiếp hay phải tổng hợp từ cấp dưới. Không cộng đồng thời cấp cha và cấp con.

**Vùng bán kính**

1. POI có thể đếm chính xác theo `ST_DWithin(geom::geography, tâm, bán kính)` như `analyze_buffer_zone`. Cần trả đầy đủ nhóm POI cho báo cáo, không bị giới hạn 12 nhóm như response hiện tại.
2. `demographics_timeseries` gắn số liệu với địa bàn hành chính, không với điểm hay ô lưới. Giao cắt hình học giữa vùng tròn và địa bàn chỉ cho biết diện tích giao. Phân bổ dân số theo tỷ lệ diện tích là giả định không gian và không được trình bày như số liệu quan sát. Thu nhập bình quân không thể cộng/tính bình quân đơn giản giữa các đơn vị nếu thiếu trọng số dân số trong phần giao.
3. Trước triển khai cần kiểm kê xem `h3_market_grid.metrics` có dữ liệu dân số/thu nhập thật, kỳ, nguồn và phương pháp ở từng ô hay chỉ có `poiCount`. Migration hiện đọc rõ `poiCount`; không được suy diễn các metric khác chỉ từ JSON schema.
4. Nếu không có dữ liệu phân bố đủ chi tiết, có hai cách khả thi cần chủ sản phẩm chọn: (a) báo dân số/thu nhập của các địa bàn giao cắt, ghi rõ đó là số liệu toàn địa bàn tham chiếu, không phải tổng trong bán kính; hoặc (b) chỉ xuất dân số/thu nhập khi có dữ liệu lưới phù hợp và để trạng thái “Chưa có dữ liệu” ở trường hợp còn lại. Không gọi ước tính diện tích là số liệu chính xác.

## Thiết kế đề xuất

### 1. Hợp đồng báo cáo chung

Tạo kiểu dữ liệu báo cáo phía frontend, dùng chung cho hai định dạng:

- Metadata: loại phạm vi (`admin_unit`/`radius`), tên, mã địa bàn hoặc tâm và bán kính, thời điểm lập, kỳ tham chiếu, nguồn dữ liệu, phương pháp tính.
- Chỉ tiêu: dân số, số hộ, thu nhập bình quân tháng, diện tích (chỉ khi có nguồn/phương pháp xác định), tổng POI, mật độ POI/km².
- Phân bố POI: danh sách đầy đủ `category`, `count`, sắp xếp ổn định. Tỷ trọng phần trăm được tính từ tổng đếm, không lấy từ tập giới hạn top.
- Trạng thái dữ liệu: giá trị, đơn vị, kỳ và nguồn nullable. UI/PDF/CSV phải phân biệt số 0 với chưa có số liệu.
- Không đưa danh sách POI cá nhân, tọa độ hoặc dữ liệu người dùng không cần thiết vào báo cáo tổng hợp.

Đặt logic trình bày/định dạng trong feature báo cáo mới, còn truy vấn dữ liệu tiếp tục nằm trong repository theo quy ước repo.

### 2. Truy vấn dữ liệu

**Địa bàn**

- Thêm repository tổng hợp cho báo cáo ở module analytics hoặc module report mới.
- Dùng truy vấn có phạm vi `admin_unit_id`, geometry phiên bản địa bàn và kỳ rõ ràng.
- Tái sử dụng cách lấy demographic record hiện có, nhưng cần đảm bảo truy vấn chính xác kỳ và bản ghi không trùng nguồn.
- Đếm POI đầy đủ theo hình học và nhóm. Có thể mở rộng RPC `get_poi_summary` với chế độ báo cáo không giới hạn nhóm, hoặc thêm RPC mới có response hợp đồng rõ ràng. Không đổi hành vi gọi cũ nếu các caller hiện tại phụ thuộc giới hạn 15 nhóm.

**Bán kính**

- Mở rộng `analyze_buffer_zone` hoặc thêm RPC báo cáo riêng. RPC báo cáo cần trả về đầy đủ metadata phạm vi, thống kê POI theo tất cả nhóm, diện tích hình học thật, kỳ/nguồn H3 nếu sử dụng, và demographic chỉ theo phương pháp được duyệt.
- Ràng buộc tâm trong kinh độ/vĩ độ hợp lệ và bán kính trong giới hạn sản phẩm (RPC hiện clamp 100 m–25 km). UI phải hiển thị bán kính thực tế được phân tích.
- Giữ `SECURITY INVOKER`, RLS, `search_path` an toàn, validate đầu vào và quyền execute. Nếu thêm migration, tạo migration mới, không sửa migration đã chia sẻ. Cập nhật `database.types.ts` theo quy trình dự án sau khi RPC được xác nhận.

### 3. Giao diện khung

- Địa bàn: thêm cụm hành động “Xuất báo cáo” trong khung địa bàn đang chọn. Chỉ bật khi phạm vi hợp lệ và truy vấn báo cáo sẵn sàng. Hành động gồm PDF và CSV.
- Khảo sát bán kính: đặt hành động cạnh thông tin kết quả của buffer đang hoạt động. Lấy snapshot `bufferZone` hiện tại; nếu tâm/bán kính thay đổi trong lúc truy vấn, không cho tải nhầm kết quả cũ.
- Dùng TanStack Query với query key có phạm vi, kỳ, bộ lọc liên quan; hủy request khi đổi lựa chọn. Thể hiện loading, lỗi có thể thử lại, chưa có dữ liệu và thiếu cấu hình.
- Không thêm nút nổi trên bản đồ. Nút nằm trong panel theo hướng dẫn UI của dự án.

### 4. CSV

- Xuất bảng dài với tiêu đề tiếng Việt như trong mẫu. Mỗi nhóm POI có một hàng số lượng và một hàng tỷ trọng để dễ lọc và dựng biểu đồ.
- UTF-8 có BOM để Excel nhận tiếng Việt. Dùng dấu phẩy làm dấu phân cách CSV và escape dấu nháy kép, dấu phẩy, CR/LF theo RFC 4180. Giữ số dạng số với dấu chấm thập phân trong file; không chèn dấu phân cách hàng nghìn vào giá trị số.
- Tên file an toàn theo slug phạm vi và ngày, ví dụ `bao-cao-dia-ban-da-nang-2026-12-12.csv` hoặc `bao-cao-ban-kinh-2km-2026-12-12.csv`.
- Thêm dòng/cột metadata kỳ, thời gian xuất, nguồn và chú giải giới hạn phương pháp để CSV độc lập ngữ cảnh khi chia sẻ.

### 5. PDF và biểu đồ

- PDF một đến hai trang theo lượng nhóm POI: tiêu đề/phạm vi, kỳ và nguồn, các KPI chính, biểu đồ cột cơ cấu POI, bảng số liệu và ghi chú phương pháp.
- Biểu đồ phải dùng cùng danh sách dữ liệu đầy đủ với CSV. Khi quá nhiều nhóm, gom phần hiển thị vào “Nhóm khác” chỉ cho biểu đồ, nhưng bảng/CSV vẫn giữ đủ nhóm; ghi rõ cách gom.
- Đảm bảo tiếng Việt có dấu bằng font có glyph tiếng Việt. Thử render chữ `ă â ê ô ơ ư đ` và chữ hoa. Không dựa vào font mặc định PDF nếu font đó thiếu dấu.
- PDF cần tải trực tiếp với tên file tương ứng CSV. Tránh phụ thuộc popup bị chặn. Nếu dùng render HTML/in trình duyệt thì cần xác minh trải nghiệm tải PDF thực tế trên browser được hỗ trợ trước khi chấp nhận.
- Kèm chú giải nguồn, kỳ, ngày xuất, đơn vị, phương pháp tính và cảnh báo “Chưa có dữ liệu” ở chỉ tiêu null.

## Danh sách tệp dự kiến

Đây là phạm vi dự kiến, sẽ điều chỉnh khi xác nhận điểm vào bán kính và phương pháp demographic:

- `frontend/src/features/analytics/` hoặc feature `area-reports/`: kiểu report, repository, hàm tải CSV/PDF và component hành động xuất.
- `frontend/src/features/admin-units/admin-unit-detail.tsx`: điểm vào xuất địa bàn, hoặc `admin-unit-panel.tsx` nếu xác nhận nút nằm trong panel ghim.
- `frontend/src/features/map/components/map-workspace.tsx`: tích hợp xuất vùng bán kính vào khu vực kết quả phù hợp.
- `frontend/src/features/map/components/map-workspace.css` hoặc stylesheet riêng trong feature mới: bố cục nút/bảng/biểu đồ, giữ phong cách hiện tại.
- `supabase/migrations/<timestamp>_area_report_analytics.sql`: chỉ khi cần RPC tổng hợp mới/mở rộng. Không sửa migration cũ.
- `frontend/src/lib/supabase/database.types.ts`: cập nhật kiểu RPC nếu migration thêm function.
- `frontend/package.json` và `frontend/package-lock.json`: chỉ khi thư viện PDF được chọn.
- Kiểm thử repository/serialization/RPC nếu cấu trúc kiểm thử sẵn có hoặc logic mới cần bắt regression. Không thêm fixture số liệu giả vào dữ liệu Supabase dùng chung.

## Các bước thực hiện

### Giai đoạn 0 — quyết định sản phẩm và kiểm kê dữ liệu

1. Xác định chính xác “khung Địa bàn” và vị trí panel/kết quả “Khảo sát bán kính” để đặt nút.
2. Kiểm kê schema, RLS, dữ liệu thực có theo cấp địa bàn/kỳ/nguồn; kiểm tra metric H3 có dân số và thu nhập hay chỉ POI.
3. Chốt phương pháp xuất demographic vùng bán kính như mục trên. Chốt mặc định kỳ demographic và cách chọn khi có nhiều nguồn.
4. Chốt danh sách nhóm POI đầy đủ, tên đơn vị, có xuất mật độ hay không và quy tắc PDF khi nhiều nhóm.
5. Chốt thư viện/cách tạo PDF có hỗ trợ font tiếng Việt và xác minh license/kích thước bundle.

**Điều kiện qua giai đoạn:** có mô tả phương pháp được duyệt cho từng chỉ tiêu của bán kính và xác nhận quyền RLS cho truy vấn.

### Giai đoạn 1 — hợp đồng và truy vấn

1. Khai báo `AreaReport`, `ReportMetric`, `PoiCategorySummary`, `ReportMetadata` với nullability chính xác.
2. Viết truy vấn địa bàn theo ID, kỳ và nguồn; đếm POI spatial không giới hạn top.
3. Viết/mở rộng RPC bán kính để trả trọn bộ aggregate cần thiết, theo quyền người gọi và không trả danh sách POI cá nhân.
4. Nếu dân số/thu nhập vùng tròn chưa có phương pháp dữ liệu hợp lệ, trả null kèm lý do/phạm vi tham chiếu, không tự nội suy.
5. Validate response JSON từ RPC ở repository. Đưa lỗi, timeout và AbortSignal theo mẫu các repository hiện hành.
6. Tạo migration mới, rà soát `EXPLAIN`/index spatial và RLS. Kiểm tra `migration list --remote` và `db push --dry-run --remote` theo DEVELOPMENT_GUIDE trước mọi thay đổi cloud. Không push migration nếu chưa duyệt diff/đích.

### Giai đoạn 2 — xuất CSV/PDF

1. Xây dựng một report model dùng chung cho hai định dạng.
2. Thêm serializer CSV có BOM, RFC 4180 escaping, giá trị số bất biến locale và kiểm tra tên file.
3. Tạo PDF có font tiếng Việt, biểu đồ cơ cấu POI, bảng KPI, kỳ, nguồn và phương pháp.
4. Kiểm tra file bằng cách mở CSV trong Excel/LibreOffice và render PDF thành ảnh để soi dấu tiếng Việt, ngắt trang, biểu đồ và bảng.

### Giai đoạn 3 — giao diện và trạng thái

1. Gắn hành động xuất vào khung địa bàn và panel kết quả bán kính đã chọn.
2. Đồng bộ query key với ID/kỳ/nguồn hoặc tọa độ/bán kính. Chặn tải khi response không còn khớp selection hiện tại.
3. Hiển thị loading, error/retry, empty và thông báo thiếu token/cấu hình theo hướng dẫn AGENTS.md.
4. Thêm aria-label, focus/keyboard support và trạng thái disabled có mô tả cho nút xuất.

### Giai đoạn 4 — xác minh và bàn giao

1. Kiểm tra địa bàn có đủ dữ liệu, địa bàn thiếu một metric, địa bàn nhiều nguồn/kỳ và không có POI.
2. Kiểm tra bán kính cận min/max, không có POI, nhiều nhóm, đổi tâm/bán kính khi request đang chạy, RPC lỗi và hết session.
3. Đối chiếu tổng số nhóm POI với RPC/database, và cùng số trong PDF/CSV. Kiểm tra tổng tỷ trọng bằng 100% trong sai số làm tròn.
4. Kiểm tra CSV Unicode, dấu phẩy, dấu nháy, xuống dòng, số 0/null và tên file.
5. Kiểm tra PDF mở được, font dấu tiếng Việt, không cắt bảng/biểu đồ và chart khớp dữ liệu.
6. Chạy `npm run lint`, `npm run typecheck`, `npm run build` trong `frontend/`; chạy pgTAP hoặc kiểm thử repository phù hợp nếu có thêm RPC.
7. Rà soát `git diff` để tránh đưa thay đổi tài liệu/người dùng khác đang có vào commit; báo rõ phương pháp demographic radius và nguồn/kỳ dữ liệu trong mô tả bàn giao.

## Tiêu chí nghiệm thu

- Từ địa bàn đang chọn tải được PDF và CSV cùng một snapshot số liệu, kỳ và nguồn.
- Từ vùng bán kính đang chọn tải được PDF và CSV cùng một snapshot, bán kính và tọa độ tâm khớp bản đồ.
- Có dân số, thu nhập, cơ cấu nhóm POI và biểu đồ khi nguồn dữ liệu đủ. Trường thiếu được xuất null/“Chưa có dữ liệu” cùng lý do; không biến thiếu thành 0.
- CSV mở đúng tiếng Việt trong Excel, cột không lệch khi nội dung có dấu phẩy/quote/newline.
- PDF có tiếng Việt có dấu, biểu đồ/bảng đọc được, có metadata và chú giải phương pháp.
- Số tổng POI và theo nhóm nhất quán trong giao diện, PDF, CSV và truy vấn nguồn.
- Thay đổi không bỏ qua RLS, không expose credentials, không thêm số liệu giả vào Cloud và không đổi ngầm hành vi RPC hiện tại.

## Rủi ro và điểm cần chủ sản phẩm quyết định

1. **Dân số/thu nhập vùng bán kính:** schema đang thấy gắn dữ liệu với địa bàn hành chính. Không thể coi phép giao địa giới là tổng dân số vùng tròn. Cần nguồn lưới dân số/thu nhập có kỳ và phương pháp, hoặc chấp nhận xuất các địa bàn giao cắt dưới dạng số liệu tham chiếu.
2. **Nhiều phiên bản địa giới:** chọn hình học địa bàn theo `referenceDate` và đảm bảo record demographic khớp cùng phiên bản/kỳ. Không ghép UUID predecessor/successor chỉ dựa trên mã.
3. **RLS và vai trò khách:** RPC hiện yêu cầu `authenticated`; xác nhận xuất chỉ dành cho người đăng nhập hay khách cũng cần được xuất. Không mở rộng quyền public trong phạm vi này nếu chưa có quyết định.
4. **Độ đầy đủ POI:** giao diện bản đồ có giới hạn truy vấn và `analyze_buffer_zone` chỉ trả 12 nhóm. Dùng aggregate đầy đủ cho report; kiểm tra RLS có làm tổng khác nhau giữa tài khoản hay không.
5. **Font/PDF:** font thiếu glyph hoặc popup/in thất bại làm file không đạt yêu cầu tải trực tiếp. Chọn giải pháp và xác minh trên trình duyệt dự án hỗ trợ trước khi hoàn thiện UI.
6. **Kỳ H3:** RPC bán kính hiện lấy kỳ H3 mới nhất toàn bảng, không nhận kỳ làm tham số. Nếu dùng H3 trong báo cáo, cần đưa kỳ vào input hoặc mô tả rõ đây là kỳ mới nhất; không gộp với kỳ demographic mà không ghi chú.

## Ngoài phạm vi

- Xuất dữ liệu POI chi tiết từng điểm hoặc hình học bản đồ.
- Lưu trữ báo cáo trên Supabase Storage, chia sẻ link, lập lịch hoặc gửi email.
- Thêm phương pháp nội suy dân số/thu nhập mới mà chưa có dữ liệu nguồn, thời kỳ, giấy phép và phê duyệt.
- Thay đổi schema trực tiếp trên Supabase Dashboard hoặc đẩy migration Cloud trong giai đoạn lập kế hoạch.
