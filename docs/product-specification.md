# Đặc tả ứng dụng WebGIS Thị trường Việt Nam

**Trạng thái** · Bản dự thảo phạm vi v1 để nhóm duyệt và triển khai  
**Đối tượng sử dụng** · Người tra cứu thị trường, người phân tích địa bàn và nhóm vận hành dữ liệu

## 1. Mục tiêu và phạm vi

WebGIS Thị trường Việt Nam giúp người dùng trả lời bốn câu hỏi trên cùng một bản đồ. Khu vực này thuộc địa bàn nào? Dân số, số hộ và thu nhập theo kỳ ra sao? Các địa điểm quan tâm nằm ở đâu? Chúng tập trung ở những khu vực nhỏ nào?

Khách xem được bản đồ nền. Người đăng nhập có thể tra cứu lớp dữ liệu chung, chọn một địa bàn hoặc đối tượng để xem chi tiết và nhập lớp GeoJSON của riêng mình. Dữ liệu chung do nhóm vận hành nạp từ nguồn được duyệt. Khi có thay đổi địa giới, ứng dụng gắn dữ liệu với đúng phiên bản địa bàn và kỳ quan sát.

| Phụ trách | Phạm vi v1 | Yêu cầu |
| --- | --- | --- |
| Người 1 | Dashboard, WeMap, danh mục lớp và địa giới | MAP-01 đến MAP-06, ADM-01 đến ADM-04 |
| Người 2 | Dân số, số hộ và thu nhập | DEM-01 đến DEM-04 |
| Người 3 | Điểm quan tâm và thống kê theo phạm vi | POI-01 đến POI-04 |
| Người 4 | Lưới H3 và số liệu theo ô | H3-01 đến H3-04 |
| Người 5 | Đăng nhập email, phiên và lớp cá nhân | AUTH-01 đến AUTH-04, LAYER-01 đến LAYER-05 |

Kịch bản hỗ trợ quyết định (SDSS) và xuất báo cáo là phạm vi mở rộng sau v1. Repository đã có bảng kịch bản và bucket dành cho tệp xuất. [Kiến trúc](ARCHITECTURE.md) · [Schema dữ liệu](DATABASE_SCHEMA.md)

## 2. Vai trò và quyền

| Quyền | Khách | Người đăng nhập | Người vận hành dữ liệu |
| --- | --- | --- | --- |
| Mở dashboard, xem bản đồ nền và mô tả lớp dựng sẵn | Có | Có | Có |
| Đọc địa giới, nhân khẩu học, POI, H3 và tổng quan | Yêu cầu đăng nhập | Có, theo quyền đọc dữ liệu chung | Có, khi đăng nhập qua giao diện |
| Tạo, xem, đổi tên, xóa lớp riêng và đọc các đối tượng trong lớp | Yêu cầu đăng nhập | Chỉ lớp do tài khoản đó sở hữu | Theo quyền của phiên người dùng khi thao tác trên giao diện |
| Nạp hoặc cập nhật dữ liệu chung | — | — | Qua quy trình nạp đã duyệt với thông tin xác thực phía máy chủ |

Người vận hành dữ liệu là vai trò trong quy trình của nhóm. Phiên web thông thường vẫn dùng chính sách quyền theo tài khoản. Quyền trên lớp và đối tượng GeoJSON được thực thi ở cơ sở dữ liệu bằng RLS (chính sách quyền theo dòng) và danh tính đã xác thực. [Schema dữ liệu](DATABASE_SCHEMA.md) · [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 3. Màn hình và luồng chính

| Màn hình | Thành phần và thao tác chính |
| --- | --- |
| Dashboard `/` | Bản đồ, điều khiển zoom và về phạm vi Việt Nam, danh mục lớp, bộ lọc và vùng tổng quan hoặc chi tiết. Thanh đầu trang hiển thị đăng nhập hoặc đăng xuất theo phiên. |
| Đăng nhập `/login` | Nhập email, nhận mã, nhập mã, gửi lại hoặc đổi email. Xác minh thành công đưa người dùng về dashboard. |
| Chi tiết đối tượng | Mở ngay trên dashboard khi chọn địa bàn, điểm, ô H3 hoặc đối tượng của lớp cá nhân. Hiển thị tên hoặc mã, thuộc tính nghiệp vụ và thông tin nguồn/kỳ khi có. |
| Quản lý lớp cá nhân | Danh sách lớp của tài khoản, biểu mẫu nhập GeoJSON và thao tác đổi tên, bật/tắt, xóa có xác nhận. |

Luồng tra cứu điển hình bắt đầu bằng đăng nhập và tìm một tỉnh hoặc xã. Khi người dùng chọn địa bàn, bản đồ đưa ranh giới vào khung nhìn. Người dùng có thể mở số liệu dân số theo kỳ, lọc POI trong địa bàn hoặc chuyển sang lớp H3 để xem sự tập trung theo các ô. Khi đóng chi tiết, bộ lọc và khung nhìn hiện tại vẫn được giữ trong phiên làm việc.

## 4. Yêu cầu chức năng

### Bản đồ và dashboard

| Mã | Hành vi cần đạt |
| --- | --- |
| MAP-01 | Khi WeMap sẵn sàng, bản đồ mở ở phạm vi Việt Nam. Người dùng kéo, phóng to, thu nhỏ và quay lại phạm vi ban đầu. |
| MAP-02 | Danh mục hiển thị tên, mô tả và trạng thái từng lớp. Người dùng tìm lớp theo tên tiếng Việt có dấu hoặc không dấu và bật/tắt từng lớp độc lập. Khi phiên đăng nhập và bản đồ sẵn sàng, lớp địa giới là lớp bật mặc định. |
| MAP-03 | Sau khi bản đồ dừng di chuyển, các lớp đang bật lấy dữ liệu phù hợp với vùng đang xem và bộ lọc của chúng. Khi đổi lớp, vùng hoặc tài khoản, kết quả được áp dụng cho trạng thái hiện tại. Có thể đóng chi tiết đối tượng bằng bàn phím. |
| MAP-04 | Vùng tổng quan hiển thị số đơn vị tỉnh/xã hiện hành, số POI, số bản ghi nhân khẩu học và biểu đồ tối đa sáu nhóm POI theo hợp đồng hiện có. Ghi rõ đây là tổng quan toàn bộ dữ liệu được phép đọc. Thống kê theo bộ lọc POI có nhãn phạm vi riêng. |
| MAP-05 | Từng lớp có phản hồi đang tải, có dữ liệu, trống hoặc lỗi có thể thử lại. Khi phạm vi có quá nhiều đối tượng hoặc lớp cần zoom gần hơn, hiển thị hướng dẫn thu hẹp vùng xem. |
| MAP-06 | Khi thiếu cấu hình WeMap, dashboard hiển thị khung mô phỏng và các phần dữ liệu còn khả dụng. Khi thiếu cấu hình Supabase, dashboard vẫn mở bản đồ nền nếu có WeMap và hiện thông báo về dữ liệu. Khi kết nối WeMap lỗi, người dùng có thể thử tải lại bản đồ. |

### Địa giới hành chính

| Mã | Hành vi cần đạt |
| --- | --- |
| ADM-01 | Tra cứu tỉnh hoặc xã theo tên tiếng Việt hoặc mã. Mỗi kết quả ghi cấp, mã và thời kỳ hiệu lực để phân biệt tên trùng hoặc đơn vị đã thay đổi. Ban đầu hiển thị địa giới hiện hành. |
| ADM-02 | Người dùng chọn ngày tham chiếu để tra cứu ranh giới có hiệu lực vào ngày đó. Khi chưa chọn cấp cụ thể, lớp tổng quan hiển thị tỉnh ở zoom dưới 8 và xã từ zoom 8 theo quy tắc hiện có. Đơn vị đã chọn vẫn được nhận diện khi chuyển mức zoom. |
| ADM-03 | Chọn kết quả tìm kiếm hoặc bấm ranh giới sẽ làm nổi bật đơn vị. Chi tiết hiển thị tên, mã, cấp, thời gian hiệu lực, đơn vị cha nếu có và nguồn. Dashboard truyền mã định danh của **phiên bản địa bàn** đã chọn cho các tính năng liên quan. |
| ADM-04 | Nếu ngày tham chiếu nằm ngoài phạm vi dữ liệu hoặc đơn vị không có phiên bản phù hợp, hiển thị tình trạng đó và cho đổi ngày. Cấp huyện trong schema phục vụ dữ liệu lịch sử. |

### Dân số và thu nhập

| Mã | Hành vi cần đạt |
| --- | --- |
| DEM-01 | Chọn địa bàn bằng tìm kiếm hoặc từ bản đồ rồi chọn kỳ có dữ liệu. Mặc định chọn kỳ mới nhất của phiên bản đang xem và hiển thị rõ ngày bắt đầu, ngày kết thúc cùng nguồn. |
| DEM-02 | Hiển thị dân số theo người, số hộ theo hộ và thu nhập bình quân theo VND/người/tháng. Giá trị bằng 0 được hiển thị là 0. Giá trị thiếu được hiển thị là chưa có số liệu. |
| DEM-03 | Biểu đồ sắp kỳ theo thời gian và ghi đơn vị của chỉ tiêu đang xem. Khi có nhiều nguồn cho cùng kỳ, hiển thị nguồn đang dùng và cho người dùng phân biệt các bản ghi theo nguồn. Điểm thiếu trên biểu đồ thể hiện khoảng trống dữ liệu. |
| DEM-04 | Chuỗi dùng đúng phiên bản địa bàn đã chọn hoặc ghi rõ từng phiên bản khi xem nhiều thời kỳ. Nếu địa giới thay đổi, đánh dấu mốc thay đổi trong ngữ cảnh số liệu và ghi rõ phạm vi so sánh. Mọi tổng hợp giữa các phiên bản cần quy tắc dữ liệu được duyệt. |

### Điểm quan tâm

POI (điểm quan tâm) là một địa điểm có tọa độ, chẳng hạn cửa hàng hoặc cơ sở kinh doanh. Ở v1, phạm vi tra cứu là địa bàn đang chọn. Khi chưa chọn địa bàn, phạm vi là vùng bản đồ đang xem. Danh sách, điểm và thống kê cùng dùng từ khóa và nhóm POI đã chọn.

| Mã | Hành vi cần đạt |
| --- | --- |
| POI-01 | Tìm theo tên tiếng Việt có dấu hoặc không dấu. Người dùng có thể lọc theo nhóm, xóa bộ lọc và thấy nhãn phạm vi đang áp dụng. |
| POI-02 | Chọn một dòng kết quả sẽ đưa bản đồ đến vị trí điểm và mở chi tiết. Chọn một điểm trên bản đồ mở cùng thông tin. Chi tiết có tên, nhóm, tọa độ, nguồn và địa bàn nếu dữ liệu có trường này. |
| POI-03 | Đếm số POI theo nhóm trên toàn bộ tập kết quả của phạm vi và bộ lọc đang áp dụng. Danh sách có thể chia trang. Bản đồ hiển thị phần kết quả nằm trong khung nhìn và báo khi chạm giới hạn hiển thị. |
| POI-04 | Khi kết quả rỗng, hiển thị thông báo gắn với phạm vi hiện tại và cho đổi nhóm, từ khóa hoặc vùng. Nếu tra cứu lỗi, giữ điều kiện đã nhập để người dùng thử lại. |

### Lưới thị trường H3

H3 chia không gian thành các ô, chủ yếu hình lục giác, mỗi ô có mã và độ phân giải riêng. Lớp H3 dùng chỉ số của từng ô để giúp người dùng nhìn nhanh sự tập trung trong vùng đang xem. **Chỉ số khởi đầu đề xuất** là số POI theo ô, tính từ một bộ dữ liệu đã chuẩn hóa và có kỳ xác định. Ví dụ, nếu hai ô có 2 và 6 POI, ô thứ hai được tô đậm hơn theo cùng chú giải. [Tài liệu H3](https://h3geo.org/docs/)

| Mã | Hành vi cần đạt |
| --- | --- |
| H3-01 | Bật lớp H3, chọn kỳ có dữ liệu và đọc chú giải của chỉ số đang hiển thị. Từ zoom 8, bản đồ có thể tải các ô theo quy tắc hiện có. Ở mức thấp hơn, hiển thị nhắc phóng to. Mức zoom điều khiển bản đồ, còn độ phân giải H3 xác định kích thước ô. |
| H3-02 | Một lần hiển thị dùng một chỉ số, một kỳ, một độ phân giải và một nguồn hoặc bộ dữ liệu đã định danh. Nếu có nhiều kỳ, mặc định chọn kỳ mới nhất khả dụng. Chú giải và các ô cập nhật theo lựa chọn đang áp dụng. |
| H3-03 | Chọn ô để xem mã H3, giá trị, đơn vị, kỳ, độ phân giải và nguồn. Với số POI, giá trị tính trên toàn ô theo tập dữ liệu công bố, kể cả khi khung nhìn chỉ chứa một phần ô. |
| H3-04 | Phân biệt ô có giá trị 0 với vùng thiếu dữ liệu. Chỉ hiển thị 0 khi nguồn xác nhận phạm vi đã được quan sát. Khi chưa có bộ dữ liệu phù hợp với lựa chọn, hiển thị tình trạng thiếu dữ liệu và các lựa chọn có sẵn. |

### Đăng nhập và phiên

| Mã | Hành vi cần đạt |
| --- | --- |
| AUTH-01 | Người dùng nhập email hợp lệ và yêu cầu mã OTP gồm 6 chữ số. Màn hình nhập mã hiển thị email nhận mã, cho gửi lại và cho đổi email. Email mới có thể đăng ký qua cùng luồng nếu cấu hình môi trường cho phép. |
| AUTH-02 | Mã hợp lệ tạo phiên và đưa về dashboard. Mã sai, hết hạn, lỗi gửi thư, thiếu cấu hình và yêu cầu quá thường xuyên có thông báo tiếng Việt phù hợp. Yêu cầu đang xử lý có trạng thái chờ. |
| AUTH-03 | Tải lại dashboard vẫn giữ phiên hợp lệ. Đăng xuất kết thúc phiên hiện tại và chuyển đến trang đăng nhập. Khi phiên hết hiệu lực hoặc tài khoản thay đổi, bảng dữ liệu và lớp riêng được làm mới theo phiên mới. |
| AUTH-04 | Kiểm tra luồng OTP trong Mailpit khi chạy local và kiểm tra gửi, nhận mã trên môi trường triển khai dùng để bàn giao. Cấu hình mẫu thư và dịch vụ gửi thư theo môi trường đó. |

Ứng dụng giữ phiên bằng cookie qua client Supabase SSR. Môi trường thử và môi trường triển khai phải có cách nhận mã phù hợp với tài khoản nghiệm thu. Với dự án Supabase Free mới dùng SMTP mặc định, tùy chỉnh mẫu email cần cấu hình SMTP riêng. [Hướng dẫn phát triển](DEVELOPMENT_GUIDE.md) · [Đăng nhập email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Thay đổi mẫu thư trên Free plan](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)

### Lớp bản đồ cá nhân

| Mã | Hành vi cần đạt |
| --- | --- |
| LAYER-01 | Người đăng nhập đặt tên lớp, có thể thêm mô tả và chọn tệp GeoJSON dạng `FeatureCollection` có ít nhất một đối tượng. Phạm vi v1 gồm điểm, đường, vùng và biến thể `Multi` của ba loại này. |
| LAYER-02 | Xác thực tệp, cấu trúc, loại hình học, tọa độ và giới hạn nhập trước khi công bố lớp vào danh mục. Khi tệp lỗi, nêu lý do hoặc đối tượng gặp lỗi nếu xác định được. Hủy hoặc lỗi nhập giữ danh mục nhất quán. Thử lại cùng một lần gửi phải tránh tạo lớp trùng. |
| LAYER-03 | Nhập thành công thì danh mục riêng hiển thị lớp mới. Chủ sở hữu có thể bật/tắt trên bản đồ, xem thuộc tính dạng văn bản và đổi tên. Bản ghi lớp và đối tượng đã lưu còn sau khi tải lại hoặc đăng nhập lại. |
| LAYER-04 | Xóa lớp yêu cầu xác nhận. Khi thành công, lớp biến mất khỏi danh mục và bản đồ, với dữ liệu phụ thuộc được xử lý theo cùng vòng đời. Nếu xóa thất bại, giữ lớp và báo lỗi để thử lại. |
| LAYER-05 | Chỉ chủ sở hữu được đọc, đổi tên hoặc xóa lớp và các đối tượng trong lớp. Tài khoản khác cũng bị chặn khi gọi trực tiếp qua Data API hoặc RPC. Nếu lưu tệp gốc, quyền truy cập tệp cũng theo chủ sở hữu. |

## 5. Dữ liệu và quy tắc nghiệp vụ

| Thực thể | Dữ liệu nghiệp vụ và quy tắc |
| --- | --- |
| Địa bàn | `admin_units` lưu mã, tên, cấp, đơn vị cha, khoảng hiệu lực, nguồn và ranh giới. `admin_lineage` ghi quan hệ giữa các phiên bản. Mã có thể được dùng lại theo kỳ, vì vậy liên kết nghiệp vụ dùng ID phiên bản. Với cùng mã và cấp, kiểm tra các khoảng hiệu lực chồng lấn khi nạp. |
| Dân số và thu nhập | `demographics_timeseries` lưu ID phiên bản địa bàn, khoảng quan sát, nguồn và ba chỉ tiêu. Khoảng ngày dùng dạng `[bắt đầu, kết thúc)`. Giá trị thiếu giữ dạng rỗng và số có giá trị phải từ 0 trở lên. |
| Điểm quan tâm | `pois` lưu tên, nhóm, nguồn, mã nguồn ngoài và tọa độ. Cặp nguồn và mã nguồn ngoài định danh bản ghi. Khi điểm thiếu mã địa bàn, cần xác định thành viên theo hình học hợp lệ nếu tính thống kê theo địa bàn. |
| Ô H3 | `h3_market_grid` lưu mã ô dưới dạng chuỗi, độ phân giải, ngày bắt đầu kỳ, nguồn, ranh giới và chỉ số. Xác minh mã ô và độ phân giải bằng thư viện H3 trước khi nạp. Các chỉ số công bố có tên, đơn vị, cách tính và phạm vi quan sát. |
| Lớp cá nhân | `layer_catalog` lưu định danh lớp, tên, loại, thứ tự và chủ sở hữu. `custom_layer_features` lưu hình học và thuộc tính theo ID lớp. Nếu cần tệp gốc, bucket `gis-uploads` riêng tư và đường dẫn thuộc người dùng. |

- Dữ liệu hình học lưu ở EPSG:4326. Tọa độ GeoJSON dùng độ thập phân theo thứ tự kinh độ rồi vĩ độ. Kiểm tra phạm vi tọa độ và tính hợp lệ hình học trước khi lưu. [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946.html)
- Mỗi bộ dữ liệu dùng chung có đơn vị cung cấp hoặc nguồn gốc, thời kỳ, phạm vi phủ, giấy phép và phiên bản hoặc ngày tiếp nhận. Dữ liệu thiếu nguồn được đánh dấu đang chờ. Fixture và bộ demo giả lập dùng ở local hoặc môi trường thử riêng.
- Tính thống kê từ bản ghi chuẩn hóa theo quy tắc của nguồn. Nhập lại cùng phiên bản nguồn giữ định danh ổn định và tính nhất quán của số liệu.
- Các trường nguồn và kỳ có sẵn trong schema được dùng trước. Khi cần siêu dữ liệu mới như giấy phép, kỳ của POI hoặc độ phủ, chốt hợp đồng dữ liệu trước khi hiển thị hoặc công bố.

## 6. Hợp đồng tích hợp

### Hợp đồng đang có trong repository

| Điểm tích hợp | Đầu vào và đầu ra |
| --- | --- |
| `layer_catalog` | Metadata gồm `slug`, `name`, `description`, `kind`, sắp theo `sort_order` rồi `slug`. RLS giới hạn lớp riêng theo phiên. |
| `get_workspace_summary()` | Trả `adminUnits`, `pois`, `demographics` và `poiCategories`. Số liệu trên toàn bộ dữ liệu tham chiếu người dùng được phép đọc. |
| `get_layer_geojson` | Nhận slug, west, south, east, north và zoom. Trả `FeatureCollection` tối đa 250 đối tượng mỗi lớp cho một lần gọi. Địa giới dựa theo ngày hiện hành, lớp dân số chọn kỳ mới nhất theo địa bàn và H3 tải từ zoom 8. |
| `GET /api/wemap/…` | Proxy tài nguyên bản đồ từ tập đường dẫn cho phép. Token cấu hình trên máy chủ. |

Các bộ lọc theo phiên bản địa bàn, kỳ, nguồn và thống kê POI có phạm vi là yêu cầu v1 cần bổ sung. Hợp đồng hiện có được duy trì cho các luồng đang dùng. Khi cần trường hay hành vi mới, người phụ trách tính năng bàn giao đầu vào, đầu ra và trường hợp rỗng/lỗi cho người 1 trước khi ghép. [Quy ước API](API_CONVENTIONS.md) · [Tích hợp WeMap](WEMAP_INTEGRATION.md)

### Dữ liệu trao đổi qua dashboard

| Tương tác | Dữ liệu cần chia sẻ | Phần sử dụng |
| --- | --- | --- |
| Bản đồ dừng di chuyển | Bounds WGS84 và mức zoom | Truy vấn lớp, POI khi chưa chọn địa bàn và vùng xem H3 |
| Chọn địa bàn | ID phiên bản, cấp, ngày tham chiếu | Chi tiết địa giới, nhân khẩu học, phạm vi POI |
| Chọn POI, ô H3 hoặc đối tượng GeoJSON | Định danh đối tượng, định danh lớp và thông tin làm nổi bật hoặc đưa vào khung nhìn | Bản đồ và vùng chi tiết tương ứng |
| Đổi kỳ hoặc chỉ số | Lựa chọn trong từng tính năng, gồm nguồn và độ phân giải H3 khi áp dụng | Truy vấn, chú giải và chi tiết của lớp liên quan |
| Tạo, đổi tên hoặc xóa lớp riêng | Định danh lớp vừa thay đổi và trạng thái thao tác | Danh mục, dữ liệu lớp và vùng chi tiết |

Mỗi tính năng sở hữu repository, kiểm tra kiểu dữ liệu trả về và truy vấn nghiệp vụ của mình. Dashboard chia sẻ trạng thái bản đồ cần thiết. TanStack Query quản lý dữ liệu máy chủ theo phiên, phạm vi và bộ lọc. Zustand giữ trạng thái giao diện dùng chung. Người 1 điều phối thay đổi đối với dashboard và RPC hình học dùng chung. [Kiến trúc](ARCHITECTURE.md) · [Phối hợp AI coding agent](AI_AGENT_GUIDE.md)

## 7. Yêu cầu chất lượng

| Nhóm | Yêu cầu |
| --- | --- |
| Tính nhất quán | Khi thay bộ lọc hoặc điều hướng nhanh, chỉ hiển thị kết quả thuộc lựa chọn đang áp dụng. Danh sách, chi tiết và bản đồ đồng bộ sau thao tác ghi. |
| Quyền và dữ liệu riêng | Quyền đọc/ghi được kiểm tra phía máy chủ và qua RLS với `auth.uid()`. Các bộ nhớ đệm và lớp riêng được cô lập theo phiên. Token WeMap nằm phía máy chủ. Trình duyệt dùng khóa Supabase công khai cho phép, còn thông tin xác thực đặc quyền lưu trong môi trường máy chủ hoặc công cụ vận hành. |
| Hiệu năng | Truy vấn bản đồ theo vùng đang xem và lớp đang bật. Kết quả hiển thị có giới hạn và thống kê thường tính độc lập với số đối tượng được vẽ. Khi tải chậm hoặc dịch vụ lỗi, thông báo trạng thái và cho thử lại phần bị ảnh hưởng. |
| Khả năng sử dụng | Giao diện và lỗi bằng tiếng Việt. Điều khiển có nhãn, tiêu điểm rõ, thao tác được bằng bàn phím. Trên màn hình hẹp vẫn truy cập được bản đồ, bộ lọc và chi tiết. Chú giải nêu giá trị hoặc khoảng và đơn vị. |
| Vận hành | Phân biệt thiếu cấu hình, lỗi kết nối và dữ liệu trống. Có thể kiểm tra bản đồ và Supabase độc lập. Log phục vụ chẩn đoán chỉ ghi thông tin cần thiết, bảo vệ OTP, phiên, khóa và nội dung tệp cá nhân. |

## 8. Kịch bản nghiệm thu tích hợp

| Mã | Điều kiện và thao tác | Kết quả cần quan sát |
| --- | --- | --- |
| AC-01 | Mở dashboard khi chưa đăng nhập | Bản đồ nền hoạt động nếu đã cấu hình. Lời mời đăng nhập rõ ràng. RPC dữ liệu yêu cầu phiên. |
| AC-02 | Kiểm tra các cấu hình thiếu WeMap, thiếu Supabase và lỗi kết nối | Khung mô phỏng hoặc thông báo đúng tình huống. Phần hoạt động độc lập vẫn dùng được. |
| AC-03 | Yêu cầu OTP, thử mã sai, nhập mã đúng, tải lại, đăng xuất | Các trạng thái hiển thị đúng. Phiên hợp lệ tồn tại sau tải lại. Đăng xuất xóa quyền xem lớp riêng trên giao diện. |
| AC-04 | Tra một tỉnh/xã ở hai ngày tham chiếu có dữ liệu thay đổi ranh giới | Phiên bản, mã, nguồn và hình học khớp từng ngày. Chọn một phiên bản mở đúng phạm vi phân tích. |
| AC-05 | Xem nhân khẩu học với bản ghi có giá trị 0, giá trị thiếu và kỳ khác nhau | Hiển thị đúng đơn vị và kỳ. Phân biệt 0 với thiếu dữ liệu. Biểu đồ và chi tiết thống nhất nguồn. |
| AC-06 | Tìm POI và lọc nhóm trong địa bàn, rồi xóa địa bàn và di chuyển bản đồ | Thống kê chuyển đúng phạm vi, khớp bộ lọc và đếm tổng kể cả khi bản đồ chỉ hiển thị một phần kết quả. Chọn điểm mở chi tiết đúng. |
| AC-07 | Bật H3 dưới zoom 8, zoom vào và đổi kỳ | Có hướng dẫn zoom ở mức thấp. Tại mức cho phép, ô, chú giải và chi tiết cùng kỳ, nguồn và chỉ số. Phân biệt ô 0 với vùng chưa có dữ liệu. |
| AC-08 | Nhập GeoJSON hợp lệ, đổi tên, tải lại, bật/tắt rồi xóa | Lớp được lưu, tải đúng đối tượng, cập nhật tên và biến mất sau khi xác nhận xóa. |
| AC-09 | Nhập tệp sai định dạng, quá giới hạn hoặc lỗi giữa chừng, rồi thử lại cùng lần gửi | Có thông báo phù hợp. Danh mục giữ dữ liệu nhất quán và một lần gửi chỉ tạo tối đa một lớp. |
| AC-10 | Đăng nhập hai tài khoản, gọi trực tiếp đường đọc và ghi lớp của tài khoản kia | RLS và các hợp đồng trả lỗi hoặc kết quả rỗng theo quy ước. Tài khoản sở hữu giữ quyền thao tác bình thường. |
| AC-11 | Đổi bộ lọc, khu vực và lớp nhiều lần khi truy vấn đang tải | Dữ liệu hiển thị ứng với lựa chọn mới nhất. Vùng chi tiết đóng hoặc cập nhật khi đối tượng đã chọn nằm ngoài phạm vi mới. |

Kiểm tra trước bàn giao gồm lint, typecheck và build frontend. Với thay đổi schema hoặc quyền, chạy kiểm thử cơ sở dữ liệu cục bộ và xác minh sau khi ghép migrations. Mỗi tính năng bàn giao đường đi từ giao diện đến dữ liệu và một kịch bản demo chạy trên dashboard tích hợp. [Hướng dẫn phát triển](DEVELOPMENT_GUIDE.md)

## 9. Các quyết định cần chốt trước khi phát hành

| Quyết định | Phụ trách | Đầu ra cần có |
| --- | --- | --- |
| Nguồn dữ liệu chung cho v1 | Người 1 đến 4 theo từng lớp | Bộ dữ liệu được duyệt kèm phạm vi, thời kỳ, giấy phép, quy tắc ưu tiên nguồn nếu có nhiều bộ. |
| Chỉ số H3 | Người 4 cùng người 3 | Chỉ số, công thức, đơn vị, tập nguồn, độ phân giải và quy tắc phân biệt 0 với thiếu dữ liệu. Phương án khởi đầu là số POI theo ô. |
| Giới hạn nhập GeoJSON | Người 5 | Giới hạn kích thước tệp, số đối tượng và độ phức tạp hình học phù hợp môi trường. Ghi rõ trên biểu mẫu và kiểm thử ngưỡng hợp lệ cũng như vượt ngưỡng. |
| Cấu hình nghiệm thu | Người 1 và 5 | Môi trường có token WeMap đúng quyền, Supabase, tài khoản nghiệm thu và luồng gửi OTP hoạt động. |
