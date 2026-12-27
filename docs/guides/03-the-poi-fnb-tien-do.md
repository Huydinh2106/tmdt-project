# Tiến độ module POI · F&B Hà Nội (Thế)

> **Quy tắc cho mọi phiên làm việc (người hoặc AI):** đọc file này trước khi lên kế hoạch hay sửa code của module POI. Khi kế hoạch, quyết định hoặc trạng thái thay đổi, cập nhật file này trong cùng lượt thay đổi.

Tài liệu gốc cần đọc kèm: [AGENTS.md](../../AGENTS.md), [03-diem-quan-tam-poi.md](03-diem-quan-tam-poi.md) (yêu cầu `POI-01`–`POI-04`), [TEAM_MODULE_GUIDE.md](../TEAM_MODULE_GUIDE.md).

## Cập nhật đa ngành ngày 22/12/2026

Cloud có **91.346 POI thuộc 219 nhóm** sau hai đợt bổ sung và tách điểm giao thông. Giữ nguyên 73.805 điểm F&B. Cả 5 cấp H3 từ 6 đến 10 khớp tổng POI và tổng từng ngành. Tab **Địa điểm** cho phép chọn ngành hoặc mở **Tất cả nhóm** theo bảng chữ cái. Chi tiết hiển thị thương hiệu và giờ mở cửa khi có.

Trong **Lớp bản đồ**, bật **Điểm giao thông** để lọc 18 loại, tìm theo tên hoặc mã, mở chi tiết và hỏi WebGIS AI. Lớp có 5.892 điểm, hoạt động độc lập với đường giao thông. Công cụ `search_hanoi_transport` lọc theo địa bàn, loại, từ khóa và bán kính. Kiểm tra với quyền `authenticated` cho kết quả 20 ga metro và 5 điểm tiêm chủng. Xem [nguồn và cách đếm](../DATA_SOURCES.md) và [quy trình nạp bổ sung](../../python-services/README.md).

## 1. Mục tiêu và phạm vi

- **Nhiệm vụ:** tìm và lọc cửa hàng, cơ sở kinh doanh trên bản đồ; xem chi tiết; thống kê theo khu vực.
- **Giai đoạn đầu:** chỉ dữ liệu **Hà Nội**, lĩnh vực **F&B** (ăn uống).
- **Nguồn dữ liệu bắt buộc:** WeMap.
- **Mục đích sử dụng:** bài tập lớn đại học, chạy local, phi thương mại.
- **Nhánh Git:** `feat/poi`.
- **Phạm vi được phép sửa:**
  - `frontend/src/features/poi/`
  - Migration mới trong `supabase/migrations/`
  - Test trong `supabase/tests/`
  - ETL trong `python-services/etl/`
  - File này
- **Không sửa:** các file vỏ dùng chung của Huy (xem `TEAM_MODULE_GUIDE.md` mục 2) và các migration đã có.
- **Quy tắc giao diện (Thế chốt 2026-12-05):**
  - Giữ nguyên cấu trúc giao diện chung (header, thanh điều hướng, workspace, popover lớp bản đồ, bản đồ, thanh trạng thái…) và giao diện các phần do người khác phụ trách.
  - Chỉ sửa giao diện phần POI trong `frontend/src/features/poi/`.
  - Nếu phần POI cần thay đổi ở vỏ chung (thêm prop, slot, lớp bản đồ…), ghi vào mục 8 để báo Huy và không tự sửa.
  - Không đổi style toàn cục (`globals.css`, theme) để làm đẹp riêng cho POI.

## 2. Nguyên tắc bắt buộc: chỉ gọi API WeMap một lần

WeMap có thể giới hạn lượt gọi API, vậy nên:

1. **Lần chạy đầu tiên:** script ETL gọi API WeMap để quét dữ liệu F&B Hà Nội, rồi lưu vào bảng `public.pois` trên Supabase.
2. **Mọi lần sau (mở web, tìm kiếm, lọc, thống kê):** chỉ đọc dữ liệu từ CSDL qua RPC Supabase. **Giao diện không bao giờ gọi API tìm kiếm của WeMap.** Route `/api/wemap/` của Huy chỉ phục vụ bản đồ nền (style, tile, font, sprite) theo danh sách cho phép cố định, không có geocode.

Các cơ chế bảo vệ trong ETL:

| Cơ chế | Tác dụng |
| --- | --- |
| Cache từng phản hồi API trong `python-services/.cache/wemap/` | Chạy lại script (ví dụ khi sửa cách phân nhóm) không gọi lại WeMap |
| Kết quả quét lưu thành file `python-services/.cache/pois_fnb_hanoi.geojson` | Bước nạp CSDL đọc từ file này (`--from-file`), không cần gọi API |
| Kiểm tra CSDL trước khi quét: nếu đã có POI `source='wemap'` của Hà Nội thì dừng | Không quét lại khi dữ liệu đã có, trừ khi chủ động truyền `--refresh` |
| Giới hạn số lượt gọi mỗi lần chạy (`--max-calls`, mặc định 3000) | Không bao giờ vượt hạn mức ngoài ý muốn |
| Chế độ `--offline` | Chỉ dùng cache, cấm gọi mạng |

## 3. Quyết định đã chốt

| Ngày | Quyết định |
| --- | --- |
| 2026-12-05 | Lấy POI từ WeMap **một lần** bằng script ETL Python, lưu vào bảng `public.pois` trên Supabase. Web chỉ đọc từ CSDL, **không gọi API tìm kiếm WeMap mỗi lần mở trang**. Không làm tính năng tìm trực tiếp WeMap trên giao diện. |
| 2026-12-05 | Cache phản hồi WeMap trong `python-services/.cache/wemap/` (đã gitignore). Chạy lại script không tốn lượt gọi. |
| 2026-12-05 | Thêm cột `sector` (`'fnb'`) và `attributes jsonb` vào `pois` bằng migration `20261205092950_poi_fnb_attributes.sql` (kèm test `supabase/tests/poi_fnb.test.sql`). Thế yêu cầu đẩy dữ liệu lên Supabase sau khi quét; đẩy migration bằng `python -m etl.db_env dry-run` → `push` (Supabase CLI `--db-url`, ghi lịch sử migration), rồi nạp dữ liệu bằng ETL `--from-file --load`. Các RPC tìm kiếm/thống kê để ở migration riêng của giai đoạn 2. |
| 2026-12-05 | Nhóm F&B (giá trị cột `category`): Nhà hàng · Quán cà phê · Đồ ăn nhanh · Bar/Pub · Tiệm bánh · Trà sữa & đồ uống · Kem & tráng miệng · Quán ăn bình dân. Phân nhóm chủ yếu theo **từ khóa trong tên** (không dấu), vì nhãn `category` của WeMap gần như chỉ có `food`/`retail`/`nightlife`. |
| 2026-12-05 | **Chỉ nạp điểm có dấu hiệu F&B rõ ràng.** Danh mục `food` của WeMap rất rộng: ở ngoại thành gồm cả nhà dân, tên người, chợ, tạp hóa ("Nhà Dân", "Nguyễn Văn Vượng"…). Điểm không khớp từ khóa F&B nào được ghi vào `python-services/.cache/pois_fnb_hanoi_review.geojson` để rà soát, **không nạp CSDL** (tuân thủ quy tắc không nhập số liệu suy đoán). Cửa hàng tiện lợi, siêu thị, chợ, karaoke bị loại. |

## 4. WeMap API: những điều đã kiểm chứng bằng gọi thật (2026-12-05)

Tài liệu chính thức: <https://docs.wemap.asia/api-docs>. Xác thực bằng query `key=<token>`. Token đọc từ `WEMAP_WEB_TOKEN` (biến môi trường hoặc `frontend/.env.local`). **Không bao giờ in hay log token.**

| Điểm cần biết | Chi tiết |
| --- | --- |
| **User-Agent** | WeMap trả **HTTP 403** cho User-Agent mặc định `Python-urllib`. Client gửi `User-Agent: tmdt-webgis-etl/0.1` thì hoạt động. Đây là nguyên nhân của lỗi 403 lúc đầu, **không phải** do token. |
| **HTTP 503** | Máy chủ thỉnh thoảng quá tải; client tự thử lại với độ trễ tăng dần. |
| **`GET /geocode-1/nearby`** (v1, chưa có trong tài liệu nhưng chạy được) | **Endpoint chính cho ETL.** Tham số: `point.lat`, `point.lon`, `boundary.circle.radius` (km, được tôn trọng), `categories=food`, `size` **tối đa 40** (xin 50 hay 100 vẫn âm thầm trả 40, nên ETL khóa `size ≤ 40` để thuật toán "đủ trang thì chia ô" đúng). Trả GeoJSON `features[]` xếp theo khoảng cách. Mỗi feature có `geometry.coordinates` `[lon, lat]` và `properties`: `gid` (vd `openstreetmap:venue:node/123`), `source_id`, `name`, `housenumber`, `street`, `locality`, `region`, `label`, `category[]` (vd `food`, `retail`, `nightlife`, `food:coffee_shop`, `food:cuisine:vietnamese`). Không cần từ khóa. |
| **`GET /geocode-1/search`** (v1) | Tham số: `text`, `categories`, `size` (tối đa 25). Lọc khung phải dùng **`boundary.rect.min_lon/min_lat/max_lon/max_lat`**. Các tham số `bbox.*` trong tài liệu **bị máy chủ bỏ qua** (kết quả rải khắp Việt Nam). |
| **`GET /v2/geocode-2/search`** (v2, Nominatim) | Tham số: `q`, `limit` (≤50), `viewbox`, `bounded=1`. Chỉ khớp theo **tên**. Từ khóa tiếng Việt ("nhà hàng", "phở", "trà sữa") gần như không ra kết quả. Một vài từ tiếng Anh ("restaurant", "bakery", "ice cream") khớp theo loại hình nhưng không ổn định. **Không dùng cho ETL.** |
| **`GET /v2/geocode-2/reverse`** | `lat`, `lon`, `format=jsonv2`. Trả địa chỉ hành chính mới (vd `county: Phường Hoàn Kiếm`). Có thể dùng để bổ sung địa chỉ nếu cần. |
| **Nguồn gốc dữ liệu** | Kết quả mang `licence: "Data © OpenStreetMap contributors, ODbL 1.0"` và `source: openstreetmap`. Dữ liệu POI của WeMap dựa trên OSM, cần ghi attribution khi trình bày. |
| **Hạn chế** | Không phân trang. Mỗi lần gọi tối đa 40 (`nearby`), 25 (`search` v1) hoặc 50 (v2) kết quả. Muốn phủ toàn thành phố phải chia lưới. Danh mục `food` có lẫn cửa hàng tiện lợi (vd Circle K), nhà dân, chợ, cần lọc khi phân nhóm. |

## 5. Kế hoạch theo giai đoạn

| Giai đoạn | Nội dung | Trạng thái |
| --- | --- | --- |
| 0 | Gọi thử API WeMap, xác định endpoint và trường dữ liệu | ✅ Xong 2026-12-05 |
| 1 | ETL `pois_fnb_wemap.py`: quét lưới thích ứng bằng `nearby` (ô bắt đầu 0,04°, đủ 40 kết quả thì chia 4, nhỏ nhất 0,0005°), gộp và loại trùng theo `gid`, phân nhóm F&B, gán phường/xã bằng spatial join, xuất GeoJSON + báo cáo; `--load` nạp với `source='wemap'`, `external_id=gid` | ✅ Xong 2026-12-06. Lần 4 (+1.239 lượt, tổng khoảng 13.240): quét hết, còn 0 ô; **73.805 điểm F&B** đã nạp lên Cloud (upsert); cả 126/126 phường/xã đều có dữ liệu, ít nhất là Xã Minh Châu với 1 điểm; 14.890 điểm vào file rà soát; 27 điểm chưa gắn phường/xã (vẫn hiện theo khung nhìn). Lịch sử: Lần 1 (3000 lượt): 13.476 F&B, chưa quét nội thành. Lần 2 (+4000 lượt, Thế đã duyệt): 40.936 F&B, nội thành đã đủ (Hoàn Kiếm 4.250), 8.085 điểm đưa vào file rà soát; còn 228 ô, 54 phường/xã phía nam = 0 điểm (Hoàng Mai, Hà Đông, Thanh Trì, Thường Tín, Chương Mỹ, Ứng Hòa, Mỹ Đức…). Lần 3 (+5000 lượt, tổng 12.000): **69.700 F&B**, 12.948 điểm vào file rà soát. Còn 197 ô; 27 xã phía nam/tây nam = 0 điểm (Chương Mỹ, Thanh Oai, Thường Tín, Phú Xuyên, Ứng Hòa, Mỹ Đức…). Đã nạp lên Cloud ngày 2026-12-05. Sau đó thêm luật loại 45 cửa hàng tiện lợi WinMart+ ("[Block] WM+ …"), dựng lại bằng `--offline` và nạp lại với `--prune`: **CSDL hiện có 69.655 điểm F&B**. Muốn quét tiếp phần còn lại thì chạy `--max-calls N --refresh` (cần `--refresh` vì CSDL đã có dữ liệu WeMap), sau đó `--from-file --load` (upsert, không tạo dòng trùng). |
| 2 | Migration `20261205105654_poi_search_stats_detail.sql`: RPC `search_pois` (phân trang + tổng, sắp theo khoảng cách tới tâm khung nhìn), `get_poi_stats` (tổng, mật độ/km², theo nhóm, top phường/xã), `get_poi_detail` (thuộc tính + số điểm trong 500 m); hàm phụ `poi_resolve_scope`, `poi_check_viewport`. Test `supabase/tests/poi_rpc.test.sql` (19 test) và `poi_fnb.test.sql` (5 test) | ✅ Lên Cloud 2026-12-05. 24/24 test qua (chạy trên Cloud trong transaction rồi rollback). Mỗi RPC mất khoảng 0,1–0,4 s với 69,6 nghìn dòng. |
| 3 | Giao diện tab POI (chỉ trong `features/poi/`): ô chọn nhóm kèm số lượng; hai tab con *Danh sách* (20 dòng/trang, "Xem thêm", bấm → `focusPoint` + `onSelectFeature`) và *Thống kê* (KPI, cơ cấu nhóm bấm để lọc, top 10 phường/xã kèm mật độ); danh sách giữ khung nhìn đã tìm, có nút "Tìm trong khung nhìn này"; chi tiết hiện địa chỉ, địa bàn, số điểm trong 500 m; đủ các trạng thái đang tải/lỗi (thử lại)/rỗng | ✅ Code xong 2026-12-05: lint, typecheck, build đều qua; RPC đã kiểm với vai trò `authenticated`, còn `anon` bị chặn. Thế cần đăng nhập và thử trực tiếp trên trình duyệt. |
| 4 | Lấp các chỗ thiếu so với `03-diem-quan-tam-poi.md`. **POI-03:** khi lớp POI đang bật và phạm vi có quá 250 điểm, tab POI báo bản đồ chỉ vẽ tối đa 250 điểm, còn danh sách và thống kê vẫn tính đủ. **POI-04:** khi không có kết quả, có nút riêng cho từng việc: bỏ từ khóa, chọn lại tất cả nhóm, đổi phạm vi (chuyển giữa địa bàn đang chọn và khung nhìn). Khi lỗi, điều kiện tìm vẫn giữ nguyên để thử lại. **AC-06:** tab Thống kê luôn theo khung nhìn hiện tại như lớp bản đồ; tab Danh sách vẫn giữ khu vực đã tìm và có nút "Tìm trong khung nhìn này" | ✅ 2026-12-06: lint, typecheck, build đều qua. Kiểm tra trên Cloud với vai trò `authenticated` (trong transaction, rollback): Phường Hoàn Kiếm có thống kê = danh sách = đếm trực tiếp = tổng theo nhóm = 4.250; khung nhìn 105,80–105,88 / 21,00–21,06 có thống kê = đếm trực tiếp = 30.828; "pho" + "Quán ăn bình dân" có thống kê = danh sách = 2.669. Chưa thử trên trình duyệt. |

## 6. Bản đồ file

| File | Vai trò |
| --- | --- |
| `python-services/etl/wemap_client.py` | Client WeMap: đọc token, gửi User-Agent riêng, cache trên đĩa, giãn nhịp ~0,35 s/lượt, thử lại khi 429/5xx; các hàm `nearby_v1`, `search_v1`, `search_v2` |
| `python-services/etl/wemap_probe.py` | Gọi thử nhanh để kiểm tra token và endpoint |
| `python-services/etl/pois_fnb_wemap.py` | ETL chính: ranh giới Hà Nội + 126 phường/xã lấy từ file nguồn của ETL địa giới (cache `.cache/admin_boundaries/`), `admin_unit_id` tính bằng `stable_uuid("admin_unit","commune",code,"[2025-07-01,)")` khớp với CSDL; quét, phân nhóm (`CATEGORY_RULES`, `EXCLUDE_PATTERNS`), xuất `.cache/pois_fnb_hanoi.geojson`, `_report.json`, `_review.geojson`; nạp CSDL |
| `python-services/etl/db_env.py` | Đọc `DATABASE_URL` (biến môi trường hoặc `python-services/.env`, gitignored, không in ra; tự mã hoá ký tự đặc biệt trong mật khẩu). Wrapper Supabase CLI: `list`, `dry-run`, `push [--yes]`, `types`. Gọi CLI bằng `node npx-cli.js` thay cho `npx.cmd`, vì cmd.exe cắt chuỗi tại `&`. Lệnh `types` chạy với `--db-url` cho ra code chưa định dạng và mất khối `__InternalSupabase`, nên chỉ sửa tay phần bảng thay đổi trong `database.types.ts`. |
| `supabase/migrations/20261205092950_poi_fnb_attributes.sql` | Cột `sector`, `attributes` + ràng buộc + chỉ mục `(sector, category)` |
| `python-services/.venv/` | Môi trường ảo (`python -m venv .venv` + `pip install .`), đã gitignore |
| `frontend/src/features/poi/*` | `poi-panel.tsx` (tìm, lọc, danh sách, thống kê), `poi-detail.tsx` (chi tiết trong DetailDrawer), `repository.ts` (gọi RPC, kiểm tra kiểu), `types.ts`, `poi.module.css` (style riêng), `README.md` |
| `supabase/migrations/20261205105654_poi_search_stats_detail.sql` | RPC tìm kiếm, thống kê, chi tiết POI (`security invoker`, chỉ `authenticated`) |
| `supabase/tests/poi_rpc.test.sql` | Test pgTAP cho RPC: quyền anon, tìm không dấu, phạm vi địa bàn/tỉnh/khung nhìn, phân trang, thống kê, chi tiết, đầu vào sai |
| `supabase/migrations/20261127000100_webgis_schema.sql` | Định nghĩa bảng `pois` (`name`, `category`, `admin_unit_id`, `source`, `external_id` duy nhất theo cặp với `source`, `geom` Point 4326) |
| `supabase/migrations/20261204112120_admin_boundary_query_tuning.sql` | `get_layer_geojson` của lớp `poi` (lọc `query`/`category`/`adminUnitId`, tối đa 250 điểm) |

## 7. Lệnh thường dùng

```powershell
# Gọi thử WeMap (từ thư mục python-services)
$env:PYTHONIOENCODING="utf-8"; python -m etl.wemap_probe

# Quét F&B Hà Nội (lần đầu gọi API, lần sau lấy từ cache); hết lượt thì chạy lại để tiếp tục
$env:PYTHONIOENCODING="utf-8"; .\.venv\Scripts\python -m etl.pois_fnb_wemap --max-calls 3000
# Dựng lại file kết quả từ cache, cấm gọi mạng (vd sau khi sửa luật phân nhóm)
.\.venv\Scripts\python -m etl.pois_fnb_wemap --offline
# Nạp vào Supabase từ file đã quét, không gọi API (DSN tự đọc từ python-services/.env)
.\.venv\Scripts\python -m etl.pois_fnb_wemap --from-file --load
# Sau khi siết luật phân nhóm: dựng lại offline rồi nạp và xoá điểm không còn trong file
.\.venv\Scripts\python -m etl.pois_fnb_wemap --offline; .\.venv\Scripts\python -m etl.pois_fnb_wemap --from-file --load --prune
# Đối chiếu và đẩy migration
.\.venv\Scripts\python -m etl.db_env list; .\.venv\Scripts\python -m etl.db_env dry-run; .\.venv\Scripts\python -m etl.db_env push --yes

# Kiểm tra frontend (từ thư mục frontend)
npm run lint; npm run typecheck; npm run build
```

## 8. Việc cần người thực hiện thủ công

- [ ] Báo Huy: ngày 2026-12-05 đã đưa lên Cloud migration `20261205092950_poi_fnb_attributes` (thêm 2 cột, không xoá gì) và `20261205105654_poi_search_stats_detail` (chỉ thêm hàm RPC mới).
- [ ] Đề nghị Huy (vỏ chung, POI không tự sửa): thêm "© OpenStreetMap contributors" vào thanh attribution bản đồ, vì dữ liệu POI của WeMap có nguồn từ OSM (ODbL). Chi tiết POI đã bỏ dòng "Nguồn" và "Mã nguồn ngoài" theo quy tắc không đưa tên nhà cung cấp vào UI.
- [ ] Báo Huy (vỏ chung, POI không tự sửa): lỗi hydration ở tab Địa giới sau nửa đêm. `map-store.ts` gán `referenceDate: todayIsoDate()` lúc nạp module. Trên server, store được dùng chung và giữ ngày lúc server khởi động. Sang ngày mới, `admin-unit-panel.tsx` thấy `referenceDate !== todayIsoDate()` nên server vẽ thêm nút "Đặt lại bộ lọc" mà client không vẽ. Gặp ngày 2026-12-06 lúc 01:04; khởi động lại dev server thì hết. Hướng sửa đề xuất: không so `referenceDate` với ngày tính lúc render khi SSR (ví dụ để `referenceDate` rỗng nghĩa là "hiện hành", hoặc tính `today` sau khi mount).
- [ ] Báo Huy: lỗi hydration ở khung WebGIS AI (gặp 2026-12-11; phần chung, POI không tự sửa).
  - Nguyên nhân: `use-ai-chat.ts` dòng 166 khởi tạo `useState(() => readInitialThreadChoice(userId))`. Hàm này đọc `localStorage` ngay lúc render.
  - Trên server không có `localStorage` nên trạng thái là `auto` và tiêu đề hiện "WebGIS AI". Trình duyệt có lưu cuộc trò chuyện gần nhất nên tiêu đề hiện "Đang tải…" (`ai-panel.tsx` dòng 437). Hai bên lệch nhau.
  - Hướng sửa đề xuất: khởi tạo `{ kind: "auto" }`, rồi đọc `localStorage` trong `useEffect` sau khi mount.
- [ ] Thế đăng nhập web và thử tab POI: tìm "phở", lọc nhóm, xem thống kê, bấm một kết quả để mở chi tiết.
- [x] Thế đã tạo `python-services/.env` với `DATABASE_URL`. Host Session pooler của project là `aws-1-ap-south-1.pooler.supabase.com:5432`, user `postgres.ttimfsuhvwvojklwrtbm`.
- [ ] Nên đổi mật khẩu CSDL sau khi nạp xong: ngày 2026-12-05 một lỗi cmd.exe đã in một phần mật khẩu ra output của phiên làm việc.
- [ ] Kiểm tra trên tài khoản WeMap xem token có giới hạn lượt gọi không. Quét toàn Hà Nội cần khoảng 10 nghìn lượt trở lên.
