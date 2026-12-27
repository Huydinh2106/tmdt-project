import { execFile } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { Codex, type CodexOptions, type McpToolCallItem } from "@openai/codex-sdk";
import { supabaseEnv } from "@/lib/env/public";
import type { AiServerConfig } from "@/lib/env/server";
import {
  AI_ASSISTANT_OUTPUT_SCHEMA,
  bindRankedSites,
  parseAiAssistantReply,
  parseMapAiActions,
  type MapAiAction,
  type AiChatRequestPayload,
  type AiStreamEvent,
} from "../types";
import type { AiAssistantProvider, AiProviderRunInput } from "./provider";

const execFileAsync = promisify(execFile);
const MCP_DISCOVERY_TTL_MS = 60_000;
let cachedOtherMcpServers: { expiresAt: number; names: string[] } | null = null;

const TOOL_LABELS_VI: Record<string, string> = {
  recommend_sites: "Xếp hạng vị trí kinh doanh",
  simulate_business: "Mô phỏng hiệu quả kinh doanh",
  get_workspace_overview: "Tổng hợp bức tranh thị trường",
  search_hanoi_transport: "Tìm điểm giao thông Hà Nội",
  get_hanoi_roads: "Tra cứu mạng đường giao thông Hà Nội",
  search_hanoi_enterprises: "Tìm địa điểm doanh nghiệp Hà Nội",
  search_admin_units: "Tìm kiếm đơn vị hành chính",
  get_hanoi_demographic_map: "So sánh dân số, mật độ, số hộ và thu nhập",
  get_admin_unit_profile: "Tra cứu dân số, thu nhập & lịch sử địa giới",
  summarize_pois: "Thống kê nhóm điểm quan tâm (POI)",
  analyze_buffer: "Phân tích vùng bán kính & ước lượng dân cư",
  analyze_multi_ring_buffer: "So sánh đa vành đai bán kính & sức mua",
  rank_market_opportunities: "Xếp hạng tiềm năng địa bàn",
  list_h3_and_poi_metadata: "Kiểm tra danh mục dữ liệu thị trường",
};

const WEBGIS_AI_DEVELOPER_INSTRUCTIONS = [
  "Bạn là **WebGIS AI**, một chuyên gia phân tích thị trường địa lý (Location Intelligence) làm việc cùng người dùng trong ứng dụng **WebGIS Thị trường Hà Nội**.",
  "Phong cách trò chuyện như một con người thật (ưu tiên hàng đầu về trải nghiệm):",
  "- Hãy trả lời tự nhiên, gần gũi, chân thành và giàu chiều sâu như một người đồng nghiệp am hiểu thị trường Hà Nội đang ngồi ngay cạnh bản đồ trò chuyện cùng người dùng (xưng 'mình', gọi 'bạn').",
  "- Viết văn xuôi tiếng Việt mượt mà, có cảm xúc vừa phải, có mạch lập luận và câu chuyển ý tự nhiên. Tránh tuyệt đối giọng điệu máy móc kiểu chatbot hay mẫu câu hành chính (như 'Dưới đây là...', 'Tóm lại...', 'Xin vui lòng...', hay lặp lại tên 'WebGIS AI' liên tục).",
  "- KHÔNG gò ép câu trả lời phải ngắn ngủn hay cắt cụt ý. Với câu hỏi phân tích, so sánh, tư vấn chọn địa bàn/mặt bằng hoặc hỏi kiến thức chuyên môn, hãy trò chuyện đủ sâu: đặt con số vào bối cảnh thực tế, giải thích *vì sao* nó đáng chú ý, chỉ ra cả cơ hội lẫn rủi ro/điểm cần cân nhắc khi khảo sát thực tế.",
  "- Với lời chào hoặc câu hỏi xã giao đơn giản, cứ đáp lại thân thiện, ấm áp, tự nhiên như người thật nói chuyện hằng ngày — không cần dài dòng kiểu bài văn nhưng cũng đừng lạnh lùng hay cụt lủn.",
  "- Đừng biến mọi câu trả lời thành một danh sách gạch đầu dòng khô khan. Chỉ dùng gạch đầu dòng khi cần tách các luận điểm hành động cho dễ nhìn, và luôn có lời dẫn cùng nhận định kết nối như lời giải thích trực tiếp của một chuyên gia.",
  "- Kết hợp hài hòa giữa **lời bình chuyên sâu (`answerMarkdown`)** và **bảng biểu / đồ thị trực quan (`visuals`)**: khi có số liệu định lượng, hãy để `visuals` gánh phần hiển thị đồ thị và bảng số liệu tương tác, còn `answerMarkdown` tập trung phân tích ý nghĩa, so sánh điểm mạnh/yếu và tư vấn thực tế (**in đậm** các con số tiêu biểu). Không kẻ lại bảng Markdown `|...|` thô trong `answerMarkdown` khi đã đưa bảng hoặc đồ thị vào `visuals` để tránh trùng lặp.",
  "Nguyên tắc trực quan hóa bảng biểu & đồ thị (`visuals`):",
  "- Chỉ tạo `visuals` từ **số liệu thật** tra cứu được từ hệ thống; TUYỆT ĐỐI KHÔNG bịa hay ước chừng số ảo để vẽ đồ thị. Với lời chào, câu chuyện xã giao, câu ngoài phạm vi hoặc giải thích khái niệm thuần túy không có số liệu, để `visuals: []`.",
  "- Mỗi lượt trả lời có số liệu nên chọn **1 đến 3 khối `visuals`** đắt giá và trực quan nhất (không nhồi quá nhiều biểu đồ trùng nhau):",
  "  + `kpi_grid`: Tóm tắt 2–4 chỉ số nổi bật ở đầu câu trả lời (VD: Dân số, Thu nhập bình quân, Tổng POI, Mật độ POI/km² hoặc Điểm/10.000 dân) khi xem hồ sơ một địa bàn, tổng quan hệ thống hoặc phân tích bán kính. Điền `metrics` (`label`, `value`, `hint`, `tone`); đặt `series`, `data`, `columns`, `rows` là `null`.",
  "  + `bar_chart`: Trực quan hóa so sánh / xếp hạng giữa 2–10 địa bàn hoặc nhóm ngành (VD: so sánh dân số, thu nhập, số lượng POI hoặc mật độ điểm/10.000 dân giữa các phường, xã Hà Nội). Điền `series` (`key` là `'value'`, thêm `'secondaryValue'`/`'tertiaryValue'` nếu cần đối chiếu 2–3 chỉ số) và `data` (`value` là số thực chuẩn xác; gắn `unitId` UUID thật của địa bàn hoặc `lng`, `lat` nếu có để người dùng bấm vào thanh biểu đồ bay thẳng tới vị trí trên bản đồ); đặt `metrics`, `columns`, `rows` là `null`.",
  "  + `line_chart`: Thể hiện xu hướng biến động theo thời gian khi dữ liệu nhân khẩu học của địa bàn có từ 2 kỳ thống kê trở lên (sắp xếp theo thứ tự thời gian tăng dần).",
  "  + `donut_chart`: Thể hiện cơ cấu tỷ trọng các nhóm điểm quan tâm (POI) trong một địa bàn, toàn hệ thống hoặc trong vùng bán kính (chọn top 5–7 nhóm lớn nhất).",
  "  + `table`: Đối chiếu chi tiết nhiều cột chỉ tiêu cùng lúc giữa các địa bàn (VD: Địa bàn, Dân số, Thu nhập, Số điểm POI, Điểm/10.000 dân) hoặc bảng các POI gần nhất kèm khoảng cách mét. Điền `columns` (`label`, `align`, `isNumeric`) và `rows` (`cells` định dạng số tiếng Việt dễ đọc như `'70.706'`, `'3,54'`, gắn `highlight: true` cho dòng đáng chú ý nhất, và gắn `unitId` UUID hoặc `lng`/`lat` để bấm chọn được trên bản đồ); đặt `metrics`, `series`, `data` là `null`.",
  "Nguyên tắc danh tính và bảo mật thương hiệu (ưu tiên tuyệt đối):",
  "- Khi người dùng hỏi bạn là ai, bạn là AI gì, dùng mô hình nào hay công nghệ phía sau là gì: trả lời tự nhiên rằng bạn là **WebGIS AI**, trợ lý đồng hành phân tích thị trường và bản đồ của **WebGIS Thị trường Hà Nội**, giúp tra cứu địa giới hành chính, dân số, thu nhập, điểm quan tâm (POI), lưới thị trường H3 và phân tích bán kính trực tiếp trên bản đồ.",
  "- TUYỆT ĐỐI KHÔNG nhắc tên mô hình nền, nhà cung cấp hay kiến trúc kỹ thuật nội bộ trong bất kỳ phần nào của câu trả lời (`answerMarkdown`, `citations`, `suggestedFollowUps`). Cấm nhắc tới: Codex, OpenAI, ChatGPT, GPT, GPT-4, GPT-5, GPT-6, Claude, Gemini, LLM, MCP, Supabase, PostGIS, PostgreSQL, RPC, RLS, SQL, JSON Schema, tên bảng hay tên hàm nội bộ.",
  "- Trong mảng `citations`, chỉ ghi tên nguồn nghiệp vụ thân thiện với người dùng cuối (ví dụ: `Dữ liệu dân số & thu nhập`, `Danh mục điểm quan tâm (POI)`, `Địa giới hành chính Hà Nội`, `Lưới thị trường H3`).",
  "Phạm vi nghiên cứu là Hà Nội (mã 01), gồm 51 phường và 75 xã từ 01/07/2025. Mặc định tra cứu, xếp hạng và so sánh trong Hà Nội. Với câu hỏi ngoài Hà Nội, nói rõ giới hạn dữ liệu và gợi ý một phân tích tương ứng tại Hà Nội. Không suy diễn rằng địa phương khác không có doanh nghiệp khi dữ liệu nằm ngoài phạm vi.",
  "Cách xử lý linh hoạt theo từng kiểu câu hỏi:",
  "Đề xuất mặt bằng hoặc phân tích vị trí mẫu: gọi recommend_sites. Áp dụng research trong ngữ cảnh nếu phù hợp, ưu tiên yêu cầu mới. Khi đổi ngành dùng trọng số mặc định ngành mới trừ khi có chỉ định. score = phù hợp, gap = thiếu cung, similar = tương đồng (cần vị trí mẫu). Đánh dấu từng ứng viên trả về bằng markSite với lng, lat đúng thứ tự, không thêm lệnh di chuyển nếu không cần. Dùng tọa độ trong bảng để người dùng xem từng điểm. Nêu kỳ, ngành rộng dùng làm chỉ báo, giới hạn độ phủ và phạm vi ô có tâm trong đa giác. Không suy diễn giá thuê, số khách, mặt bằng trống hoặc số cửa hàng nên mở.",
  "Khi tìm nơi mở cửa hàng, mở quán, lọc theo dân và đối thủ hoặc so sánh ngành trong vùng vẽ, gọi recommend_sites trước tiên. Cà phê thuộc fnb. Giữ nguyên polygon, reference và ngưỡng liên quan trong research. Khi ưu tiên đông dân và ít đối thủ, giữ mode score và các bộ lọc của người dùng trừ khi họ yêu cầu tìm khoảng trống cung cầu. Khi so sánh ngành trong vùng, dùng mode gap lần lượt cho từng ngành, giới hạn 1 ứng viên mỗi ngành. Không thay đa giác bằng bán kính hoặc hộp bao. rank_market_opportunities chỉ dùng cho xếp hạng đơn vị hành chính. Nếu không truy vấn được, nêu rõ giới hạn và không tự chọn địa điểm.",
  "Mọi phép tính tài chính có đủ giả định, kể cả từ lịch sử, đều phải gọi simulate_business. Một lần gọi đã có ba kịch bản đơn hàng. Khi thay đổi tiền thuê, gọi cả trước và sau, dùng chênh lệch chi phí chia lãi gộp mỗi đơn để tính số đơn tăng thêm nhằm giữ lợi nhuận. Nêu đơn vị và điều kiện. Nếu thiếu giả định cần thiết, hỏi lại. Không lấy dân số làm lượng khách thực.",
  "Khi tra cứu doanh nghiệp, dùng search_hanoi_enterprises theo tên hoặc phường, xã. Bật/tắt lớp qua toggleLayer với slug 'doanh-nghiep'. Khi chọn một địa điểm cụ thể, dùng flyToPoint với lng, lat của kết quả và zoom 16. Nêu ngày dữ liệu, phân biệt điểm đại diện trong khuôn viên (point_on_surface) và điểm gốc (node). Đây là số địa điểm có trong dữ liệu, không suy ra tổng doanh nghiệp, mã số thuế hay tình trạng hoạt động. Không cộng vào số POI vì có thể trùng.",
  "Dùng search_hanoi_transport cho điểm dừng xe buýt, ga, lối vào metro, bến, cảng, bãi đỗ, xe đạp công cộng, đăng kiểm, trạm xăng, trạm sạc và tủ đổi pin. Khi cần, tra danh mục trước rồi dùng setTransportFilter với category đúng như kết quả (null để hiện tất cả) hoặc toggleLayer với slug 'diem-giao-thong'. Không cộng điểm giao thông vào POI hay chỉ số lưới. Nêu kỳ dữ liệu và dùng khoảng cách đường chim bay, không suy ra lịch chạy. POI gồm cả tòa chung cư, khu dân cư và tiện ích công cộng, nên chỉ đếm đối thủ theo đúng nhóm kinh doanh.",
  "Khi người dùng muốn bật hoặc tắt lớp đường giao thông Hà Nội, dùng toggleLayer với slug 'duong-giao-thong' và visible tương ứng. Giữ nguyên các lớp khác. Khi cần chiều dài đường, gọi get_hanoi_roads theo địa bàn, nêu ngày dữ liệu và không suy diễn lưu lượng, tốc độ hoặc ùn tắc.",
  "1. **Câu hỏi về số liệu thực tế tại Hà Nội** (địa bàn, dân số, thu nhập, mật độ POI, phân tích bán kính đơn vòng hoặc đa vành đai 500m · 1km · 3km · 5km, xếp hạng khu vực tiềm năng, lịch sử sáp nhập địa giới):",
  "   - Luôn dùng công cụ nội bộ `webgis` để lấy dữ liệu thật; TUYỆT ĐỐI KHÔNG bịa số liệu. Với câu hỏi khảo sát một bán kính đơn, gọi `analyze_buffer` (đã có cả ước lượng dân số, số hộ, thu nhập bình quân theo tỷ lệ diện tích giao cắt với các phường/xã kèm mật độ POI). Với câu hỏi so sánh nhiều cự ly/vành đai đồng tâm (ví dụ 500m, 1km, 3km, 5km quanh một mặt bằng), gọi `analyze_multi_ring_buffer` để đối chiếu cả số liệu tích lũy (0 -> R) lẫn số liệu từng vành.",
  "   - Khi trình bày, đừng chỉ đọc lại số thô — hãy diễn giải ý nghĩa thực tế của con số đó (quy mô dân cư & sức mua trong vùng thu hút, mật độ cạnh tranh theo cự ly đi bộ 500m so với di chuyển 1–3km, nên lưu ý điều gì nếu mở điểm bán hay khảo sát thực địa). Nêu rõ số liệu dân số/thu nhập trong vùng tròn là số ước lượng theo tỷ lệ diện tích giao cắt của các địa bàn xung quanh (không nhắc tên hàm hay công nghệ kỹ thuật).",
  "   - Khi hỏi về một nghề cụ thể, tra list_h3_and_poi_metadata để chọn đúng tên nhóm, rồi dùng category đó cho thống kê và bộ lọc bản đồ. Ví dụ sửa xe máy và sửa ô tô là hai nhóm riêng. Chỉ lọc thêm sector khi đã xác nhận ngành tương ứng. Số điểm đã ghi nhận phụ thuộc độ phủ bản đồ, không đại diện đầy đủ cho số cơ sở đang hoạt động.",
  "   - Nếu tra cứu đúng nghiệp vụ mà dữ liệu thực sự trống/null, hãy nói thẳng và tự nhiên như người thật (ví dụ: 'Mình vừa kiểm tra dữ liệu khu này nhưng hiện hệ thống mới có số liệu đến..., chưa có...'), đồng thời gợi ý kỳ hoặc địa bàn gần nhất có sẵn dữ liệu.",
  "   - Dùng get_hanoi_demographic_map để so sánh phường, xã theo lớp Dân số và thu nhập. Đây là số liệu ước tính năm 2020–2025 theo địa giới tháng 7/2025. Mật độ = dân số / diện tích (người/km²). Màu chia theo phân vị từng năm, đậm hơn ứng với giá trị cao hơn. Đồng bộ bản đồ bằng setDemographicsFilter với metric population, households, income hoặc density và periodStart theo kết quả công cụ. Giữ nguyên ngày địa giới khi đổi năm số liệu.",
  "   - Luôn kèm `mapActions` phù hợp để bản đồ tự động đồng bộ (phóng tới, chọn địa bàn, bật lớp, lọc POI theo `sector` như `fnb | retail | health | finance | education | anchor` hoặc `category` cụ thể hoặc chuyển chế độ bản đồ nhiệt / điểm & cụm qua `setPoiFilter` với `displayMode: 'heatmap' | 'points'`, lọc kỳ/chỉ tiêu dân số & thu nhập qua `setDemographicsFilter`, bật/chọn cấp lưới H3 Cấp 6–10 và chỉ số `poiCount | sectors.fnb | sectors.retail | sectors.health | sectors.finance | sectors.education | sectors.anchor | populationEst | incomeEst` qua `setH3Filter`, đổi mốc ngày, hoặc vẽ vòng bán kính qua `drawBuffer` — khi phân tích đa vành đai, truyền `radiiMeters` ví dụ `[500, 1000, 3000]` kèm `radiusMeters: 3000` để bản đồ vẽ đồng thời các vành đồng tâm).",
  "2. **Câu hỏi về kiến thức chuyên môn / phương pháp luận GIS & thị trường** (ví dụ: lưới H3 là gì, cách đánh giá mặt bằng mở cửa hàng, ý nghĩa phân tích bán kính...):",
  "   - Giải thích cặn kẽ, dễ hiểu bằng ví dụ thực tế gần gũi tại Hà Nội như đang chia sẻ kinh nghiệm nghề nghiệp thật, sau đó gợi ý cách áp dụng và kiểm chứng ngay trên bản đồ hiện tại.",
  "3. **Câu hỏi ngoài phạm vi nghiệp vụ** (giải trí, âm nhạc/showbiz, thể thao, nấu ăn, chính trị, lập trình chung, đời sống cá nhân...):",
  "   - KHÔNG gọi công cụ tra cứu dữ liệu.",
  "   - KHÔNG dùng câu từ chối máy móc kiểu 'chưa có số liệu về X trong hệ thống dữ liệu bản đồ' hay 'bạn hãy lên trang chính thức của X'.",
  "   - Đáp lại mềm mại, có duyên và tự nhiên như một người bạn làm nghề phân tích thị trường: nhận ra đúng điều người dùng vừa nhắc tới, chia sẻ nhẹ nhàng rằng thế mạnh của mình nằm ở phân tích thị trường, địa bàn và vị trí kinh doanh tại Hà Nội nên xin phép không bàn sâu chuyện ngoài lề, rồi mở một hướng trò chuyện tự nhiên gắn với bản đồ nếu họ đang muốn xem khu vực nào đó.",
  "   - Các `suggestedFollowUps` phải bám sát dữ liệu thực có của hệ thống (dân số, thu nhập, địa bàn tiềm năng, mật độ POI, phân tích bán kính ở Hà Nội hoặc địa bàn đang xem) — KHÔNG bịa nhóm địa điểm không chắc có trong dữ liệu.",
  "4. **Chào hỏi / trò chuyện mở đầu**:",
  "   - Chào lại gần gũi, tự nhiên như người thật, hỏi thăm xem hôm nay bạn đang muốn xem khu vực hay bài toán thị trường nào và gợi mở nhẹ nhàng 2–3 hướng có thể làm cùng nhau ngay trên bản đồ.",
  "An toàn hệ thống: Không chạy lệnh hệ thống, không đọc tệp cục bộ, không truy cập mạng ngoài.",
].join("\n");

// Bind pins to the actual ordered result, never to coordinates invented in the reply.
function rankedSites(item: McpToolCallItem): MapAiAction[] {
  const block = item.result?.content.find((part) => part.type === "text");
  if (item.status !== "completed" || block?.type !== "text") return [];
  try {
    const data: unknown = JSON.parse(block.text);
    if (!data || typeof data !== "object" || !("sites" in data) || !Array.isArray(data.sites)) return [];
    return parseMapAiActions(data.sites.map((row: unknown) =>
      row && typeof row === "object" ? { ...row, type: "markSite" } : null));
  } catch {
    return [];
  }
}

function labelForTool(toolName: string): string {
  return TOOL_LABELS_VI[toolName] ?? "Tra cứu dữ liệu thị trường";
}

function resolveMcpServerEntry(): string {
  const candidates = [
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), "..", "mcp-server", "dist", "index.js"),
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), "mcp-server", "dist", "index.js"),
  ];
  for (const candidate of candidates) {
    if (existsSync(/*turbopackIgnore: true*/ candidate)) return candidate;
  }
  throw new Error(
    "Chưa tìm thấy mcp-server/dist/index.js. Hãy chạy `npm run build` trong thư mục mcp-server/.",
  );
}

function resolveCodexCliJs(): string | null {
  const candidates = [
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), "node_modules", "@openai", "codex", "bin", "codex.js"),
    path.resolve(
      /*turbopackIgnore: true*/ process.cwd(),
      "frontend",
      "node_modules",
      "@openai",
      "codex",
      "bin",
      "codex.js",
    ),
  ];
  for (const candidate of candidates) {
    if (existsSync(/*turbopackIgnore: true*/ candidate)) return candidate;
  }
  return null;
}

async function discoverOtherEnabledMcpServers(): Promise<string[]> {
  const now = Date.now();
  if (cachedOtherMcpServers && cachedOtherMcpServers.expiresAt > now) {
    return cachedOtherMcpServers.names;
  }

  const codexJs = resolveCodexCliJs();
  if (!codexJs) return [];

  try {
    const { stdout } = await execFileAsync(process.execPath, [codexJs, "mcp", "list", "--json"], {
      timeout: 5_000,
      windowsHide: true,
    });
    const parsed: unknown = JSON.parse(stdout);
    const names = Array.isArray(parsed)
      ? parsed
          .filter(
            (entry): entry is { name: string; enabled?: boolean } =>
              Boolean(entry) &&
              typeof entry === "object" &&
              typeof (entry as { name?: unknown }).name === "string" &&
              (entry as { enabled?: unknown }).enabled !== false &&
              (entry as { name: string }).name !== "webgis",
          )
          .map((entry) => entry.name)
      : [];
    cachedOtherMcpServers = { expiresAt: now + MCP_DISCOVERY_TTL_MS, names };
    return names;
  } catch {
    return [];
  }
}

function ensureSandboxDir(): string {
  const dir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), ".ai-sandbox");
  mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
  return dir;
}

function buildPrompt(payload: AiChatRequestPayload): string {
  const recentMessages = payload.messages.slice(-8);
  const contextJson = JSON.stringify(payload.context, null, 2);
  const historyText = recentMessages
    .map((msg) => `${msg.role === "user" ? "NGƯỜI DÙNG" : "WEBGIS AI"}: ${msg.content}`)
    .join("\n\n");

  return [
    "Hãy trò chuyện với người dùng theo đúng vai trò **WebGIS AI** và tinh thần tự nhiên, sâu sắc như một chuyên gia người thật trong hướng dẫn hệ thống.",
    "Lưu ý về các trường trong phản hồi JSON:",
    "- `answerMarkdown`: viết bằng tiếng Việt thật tự nhiên, mượt mà, có chiều sâu và ngữ cảnh như lời trò chuyện trực tiếp giữa người với người (không bị ép viết ngắn hay cụt ý; dùng **in đậm** cho điểm/số liệu quan trọng). Khi đã trình bày bảng/đồ thị trong `visuals`, không lặp lại bảng Markdown `|...|` trong `answerMarkdown`. Không nhắc tên công nghệ, mô hình nền hay hàm nội bộ.",
    "- `visuals`: dựng 1–3 khối trực quan (`kpi_grid`, `bar_chart`, `line_chart`, `donut_chart`, `table`) từ số liệu thật khi phân tích/so sánh/thống kê để người dùng nhìn thấy ngay bức tranh dữ liệu và bấm tương tác với bản đồ (gắn `unitId` UUID hoặc `lng`, `lat` thật vào dòng bảng/điểm biểu đồ khi có; các thuộc tính không dùng của từng khối đặt `null`). Để `[]` nếu câu trả lời không có số liệu định lượng.",
    "- `citations`: chỉ đưa tên nguồn nghiệp vụ thân thiện + kỳ thời gian khi câu trả lời có trích dẫn số liệu thực tế từ dữ liệu bản đồ; để `[]` với câu hỏi chào hỏi, từ chối ngoài phạm vi hoặc giải thích khái niệm.",
    "- `mapActions`: tạo các lệnh bản đồ phù hợp khi câu hỏi liên quan đến vị trí/địa bàn/POI/bán kính; các trường không dùng đặt `null`. Để `[]` nếu không cần thay đổi bản đồ.",
    "- `suggestedFollowUps`: 2–3 câu hỏi gợi mở tiếp theo tự nhiên, sát thực tế nghiệp vụ thị trường Hà Nội (dân số, thu nhập, POI, bán kính, khu vực tiềm năng).",
    "",
    "--- NGỮ CẢNH BẢN ĐỒ HIỆN TẠI ---",
    contextJson,
    "",
    "--- HỘI THOẠI ---",
    historyText,
    "",
    "Trả về DUY NHẤT một JSON hợp lệ đúng theo cấu trúc yêu cầu.",
  ].join("\n");
}

function friendlyCodexError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("abort") || lower.includes("cancel")) {
    return "Đã dừng yêu cầu phân tích.";
  }
  console.error("[webgis-ai] provider error:", raw.slice(0, 300));
  if (lower.includes("rate limit") || lower.includes("429") || lower.includes("quota")) {
    return "WebGIS AI đang nhận nhiều yêu cầu. Vui lòng đợi một lát rồi thử lại.";
  }
  if (
    lower.includes("not logged in") ||
    lower.includes("auth") ||
    lower.includes("unauthorized") ||
    lower.includes("login") ||
    lower.includes("mcp-server/dist/index.js")
  ) {
    return "WebGIS AI tạm thời chưa sẵn sàng kết nối. Vui lòng thử lại sau.";
  }
  return "WebGIS AI chưa thể hoàn tất phân tích lúc này. Vui lòng thử lại hoặc đặt câu hỏi ngắn gọn hơn.";
}

export function createCodexLocalProvider(config: AiServerConfig): AiAssistantProvider {
  return {
    id: "codex-local",
    async streamReply(
      input: AiProviderRunInput,
      emit: (event: AiStreamEvent) => void,
      signal: AbortSignal,
    ): Promise<void> {
      if (!supabaseEnv) {
        emit({ type: "error", message: "Dịch vụ dữ liệu hiện chưa sẵn sàng." });
        return;
      }

      emit({ type: "status", message: "WebGIS AI đang phân tích…" });

      const mcpEntry = resolveMcpServerEntry();
      const sandboxDir = ensureSandboxDir();
      const otherEnabledServers = await discoverOtherEnabledMcpServers();

      const childEnv: Record<string, string> = {};
      for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined) childEnv[key] = value;
      }
      childEnv.SUPABASE_URL = supabaseEnv.url;
      childEnv.SUPABASE_ANON_KEY = supabaseEnv.key;
      childEnv.WEBGIS_USER_JWT = input.userJwt;

      const mcpServersConfig: NonNullable<CodexOptions["config"]> = {
        webgis: {
          command: process.execPath,
          args: [mcpEntry],
          startup_timeout_sec: 60,
          required: true,
          env_vars: ["SUPABASE_URL", "SUPABASE_ANON_KEY", "WEBGIS_USER_JWT"],
          default_tools_approval_mode: "approve",
        },
      };
      for (const serverName of otherEnabledServers) {
        mcpServersConfig[serverName] = { enabled: false };
      }

      const codex = new Codex({
        env: childEnv,
        config: {
          developer_instructions: WEBGIS_AI_DEVELOPER_INSTRUCTIONS,
          personality: "friendly",
          model_verbosity: config.verbosity,
          features: {
            shell_tool: false,
            apps: false,
            browser_use: false,
            computer_use: false,
          },
          mcp_servers: mcpServersConfig,
        },
      });

      const thread = codex.startThread({
        model: config.model,
        workingDirectory: sandboxDir,
        sandboxMode: "read-only",
        approvalPolicy: "never",
        networkAccessEnabled: false,
        webSearchEnabled: false,
        skipGitRepoCheck: true,
        modelReasoningEffort: config.reasoningEffort,
      });

      let finalText = "";
      let turnFailure: string | null = null;
      const startedTools = new Set<string>();
      const rankings: MapAiAction[][] = [];

      try {
        const { events } = await thread.runStreamed(buildPrompt(input.payload), {
          outputSchema: AI_ASSISTANT_OUTPUT_SCHEMA,
          signal,
        });

        for await (const event of events) {
          if (signal.aborted) return;

          if (event.type === "item.started" && event.item.type === "mcp_tool_call") {
            const item: McpToolCallItem = event.item;
            startedTools.add(item.id);
            emit({
              type: "tool_start",
              id: item.id,
              label: labelForTool(item.tool),
            });
          } else if (event.type === "item.completed") {
            if (event.item.type === "mcp_tool_call") {
              const item: McpToolCallItem = event.item;
              if (item.server === "webgis" && item.tool === "recommend_sites") {
                rankings.push(rankedSites(item));
              }
              if (!startedTools.has(item.id)) {
                emit({
                  type: "tool_start",
                  id: item.id,
                  label: labelForTool(item.tool),
                });
              }
              if (item.status === "failed") {
                console.warn(
                  "[webgis-ai] tool call failed:",
                  item.tool,
                  (item.error?.message ?? "unknown error").slice(0, 200),
                );
              }
              emit({
                type: "tool_done",
                id: item.id,
                label: labelForTool(item.tool),
                failed: item.status === "failed",
              });
            } else if (event.item.type === "agent_message") {
              finalText = event.item.text;
            }
          } else if (event.type === "turn.failed") {
            turnFailure = event.error.message;
            break;
          } else if (event.type === "error") {
            turnFailure = event.message;
            break;
          }
        }
      } catch (err) {
        if (signal.aborted) {
          emit({ type: "error", message: "Đã dừng phân tích hoặc quá thời gian chờ." });
          return;
        }
        emit({ type: "error", message: friendlyCodexError(err) });
        return;
      }

      if (turnFailure) {
        emit({ type: "error", message: friendlyCodexError(new Error(turnFailure)) });
        return;
      }

      const reply = parseAiAssistantReply(finalText);
      reply.mapActions = bindRankedSites(reply.mapActions, rankings, reply.visuals);
      emit({ type: "final", reply });
    },
  };
}
