# Dữ liệu dùng chung và cách bàn giao

[Kiểu TypeScript và các hàm giao tiếp](../../frontend/src/features/phase-two/contracts.ts) là nơi tra cứu chính xác tham số, kiểu trả về và đơn vị. Mỗi người triển khai hàm của mình trong repository của mảng. Ví dụ, DL có thể khai báo `export const listBranches: PhaseTwoPorts["listBranches"] = ...`. Mỗi bên nhận chỉ dùng các hàm cần thiết.

## Ai cần gì để làm tiếp?

| Bên giao | Đầu ra sớm | Bên nhận kiểm tra | Việc làm khi chưa nhận được |
| --- | --- | --- | --- |
| DL | `listBranches` trả `Branch[]` đã định vị, mã dạng chữ | VT kiểm tra mã `001` và tọa độ. CL thử chọn hai điểm. ML kiểm tra nhập lại cùng lô không nhân đôi. TM đối chiếu mã thương hiệu | VT dùng điểm tự chọn, CL dùng đa giác mẫu, ML dùng lưới, TM dùng POI |
| VT | `getServiceArea` trả `ServiceArea` cho mỗi cửa hàng hoặc ứng viên | CL kiểm tra chiều đi, phương tiện và số phút. ML gọi lại bằng tọa độ một ứng viên | CL dùng vùng bán kính riêng. ML thử thuật toán chọn điểm với đầu vào có sẵn |
| CL | `getCoverage` trả `CoverageSummary` có vùng hợp, phần giao và dân số | ML thử thêm điểm trùng hẳn. Khi đủ dữ liệu, số dân tăng thêm bằng 0. VT đối chiếu phép tính dân số | ML vẫn xếp hạng sơ bộ và ghi rõ khi chưa tính được mức tăng |
| ML | Chốt sớm `CompetitionQuery` với TM, gồm cấp H3, ô cần tính, ngành, kỳ và chuỗi bị loại | TM xác nhận mã ô dạng chữ và bộ lọc. Hai bên bắt đầu bằng cùng một ô cấp 8 | TM phát triển thống kê theo chuỗi và tuyến trước |
| TM | `getCompetition` trả `CompetitionCell[]` | ML kiểm tra từng mã ô và phân biệt 0 đối thủ với chưa có dữ liệu | ML giữ giá trị thiếu và không coi ô thiếu là ít cạnh tranh |
| ML | `optimizeNetwork` trả `NetworkPlan` gồm các điểm đã chọn theo thứ tự | CL kiểm tra tổng dân số tăng từng bước bằng chênh lệch trước và sau. Nhóm thử lại cùng đầu vào | Dùng bộ mẫu để kiểm tra cách truyền dữ liệu và hiển thị |

Chỉ cần thống nhất tham số trước để TM và ML làm song song. Việc chốt tham số không phụ thuộc vào thuật toán xếp hạng của ML.

## Chạy thử trước khi có dịch vụ

Từ thư mục gốc chạy `npm run test:phase-two --prefix frontend`. Xem [dữ liệu mẫu](../../frontend/src/features/phase-two/testing/fixtures.ts) và [ca ghép đủ năm mảng](../../frontend/src/features/phase-two/testing/contracts.test.mjs). Trong tệp kiểm thử cạnh các mẫu có thể viết như sau.

```js
import { createPhaseTwoFixtures } from "./fixtures.ts";

const { ports, serviceAreas } = createPhaseTwoFixtures();
const { signal } = new AbortController();
const [branch] = await ports.listBranches(signal);
const area = await ports.getServiceArea(branch, serviceAreas[0].options, signal);
```

Mẫu chỉ dùng trong kiểm thử Node. Các hàm mẫu trả kết quả đã định sẵn cho bộ tham số chuẩn. Chúng kiểm tra cách giao tiếp giữa các mảng. Khi có hàm thật, thay từng hàm trong bài thử và tự kiểm tra phép tính. Không đưa dữ liệu mẫu vào giao diện sản phẩm, MCP hay Supabase Cloud.

| Đầu vào cục bộ | Kết quả cần đối chiếu |
| --- | --- |
| `importRows` | Bốn dòng chi nhánh có hai mã dùng được, một dòng trùng và một dòng đảo tọa độ. Hai giao dịch duy nhất có tổng 300.000 đồng |
| `serviceAreas` và `coverage` | Hai đa giác giả lập cho cấu hình đi bộ 10 phút đến cửa hàng. Tổng phần riêng và phần chung xấp xỉ diện tích hợp sau làm tròn |
| `streets` | Đếm mã điểm duy nhất trên từng tuyến. Tuyến S1 có 3 điểm/km, S2 có 4 điểm/km. Bỏ S3 dài 0 m khỏi xếp hạng |
| `competition` | Ba ô có lần lượt 3, 0 và `null` đối thủ |
| `networkRequest` và `networkPlan` | Mẫu một điểm tăng từ 1.000 lên 1.300 người. Khi viết thuật toán, thêm ca chọn nhiều điểm và tính lại vùng sau mỗi lần chọn |

## Quy ước khi dùng dữ liệu thật

- GeoJSON theo EPSG:4326, thứ tự kinh độ rồi vĩ độ. Đo diện tích bằng km² và khoảng cách bằng mét trong phép chiếu hoặc kiểu địa lý phù hợp. Tránh tính diện tích trực tiếp bằng độ.
- Dùng `parseBranch` sau khi ánh xạ cột. Kiểm tra riêng trùng mã, mã ngoài phạm vi và quyền sở hữu. Giữ dữ liệu khách hàng, giao dịch và thông tin liên hệ trong DL.
- Kiểm tra hình học hợp lệ tại nguồn. `canCompareAreas` chỉ kiểm tra khả năng so sánh các vùng đã có kiểu đúng. Không trộn vùng bán kính với vùng thời gian hoặc gán thời gian giả từ bán kính.
- Lưu nguồn, giấy phép, kỳ của từng bộ dữ liệu. Giữ nguyên mã ô H3 dạng chuỗi. Ngày tham chiếu dùng `YYYY-MM-DD`. Phân biệt 0, thiếu dữ liệu, lỗi dịch vụ và hủy truy vấn. Khi đổi tài khoản hoặc bộ lọc, hủy yêu cầu cũ và bỏ kết quả cũ.
- Nếu cần thêm trường, gửi trước một PR nhỏ gồm kiểu, mẫu và ca kiểm tra cho bên nhận. Giữ tương thích cho tới khi các bên chuyển xong. Ghi lại thay đổi ngay trong tài liệu này.

[Quay lại bảng phân công](README.md)
