# Hướng dẫn tích hợp & tối ưu hỗ trợ cho WebGIS AI

Tài liệu này là **quy chuẩn bắt buộc cho mọi AI coding agent và lập trình viên** khi xây dựng tính năng, nguồn dữ liệu, RPC, lớp bản đồ hoặc giao diện mới trong dự án **WebGIS Thị trường Việt Nam**.

Mục tiêu: **mọi năng lực mới được thêm vào ứng dụng đều phải giúp trợ lý WebGIS AI hiểu ngữ cảnh tốt hơn, truy vấn được dữ liệu thật và điều khiển bản đồ trực tiếp** mà không biến chatbot thành phần tách rời hay bị mù dữ liệu.

---

## 1. Nguyên tắc "AI-First" khi thiết kế mọi tính năng

Trước khi kết thúc bất kỳ PR/tính năng nào (dữ liệu mới, bộ lọc mới, lớp bản đồ mới, màn hình phân tích mới, công cụ SDSS...), hãy luôn kiểm tra 4 câu hỏi sau:

1. **Đọc dữ liệu (Readability):** WebGIS AI có thể tra cứu dữ liệu/chỉ tiêu mới này qua `mcp-server` và RLS của chính người dùng đang đăng nhập không?
2. **Hiểu ngữ cảnh (Context Awareness):** Khi người dùng đang bật bộ lọc hoặc xem đối tượng mới trên màn hình, `AiWorkspaceContext` có truyền trạng thái đó sang AI không?
3. **Hành động trên bản đồ (Actionability):** AI có thể phát ra `MapAiAction` để tự động đồng bộ bản đồ, bật lớp, áp dụng bộ lọc hoặc khoanh vùng tương ứng không?
4. **Điểm vào ngữ cảnh (Contextual Entry):** Từ màn hình chi tiết/panel của tính năng mới, người dùng có thể bấm hỏi nhanh WebGIS AI về đúng đối tượng đang xem không?

---

## 2. Kiến trúc đường đi của WebGIS AI

```text
UI Panel (features/ai-assistant/ai-panel.tsx)
  └─ useAiChat() đóng gói lịch sử hội thoại + AiWorkspaceContext
       └─ POST /api/ai/chat (frontend/src/app/api/ai/chat/route.ts)
            ├─ Xác thực SSR session (getClaims + access_token)
            └─ resolveAiProvider() (features/ai-assistant/server/provider.ts)
                 └─ Codex Local Provider (codex-provider.ts)
                      ├─ Ép JSON Schema chuẩn (AI_ASSISTANT_OUTPUT_SCHEMA)
                      └─ Gọi Read-only MCP Server (mcp-server/dist/index.js)
                           └─ createUserScopedSupabase() dùng WEBGIS_USER_JWT (RLS)
                                └─ Supabase Cloud RPC / Tables (SECURITY INVOKER)
```

### Bản đồ file cốt lõi
| Thành phần | Đường dẫn | Vai trò |
| --- | --- | --- |
| Hợp đồng kiểu & JSON Schema | `frontend/src/features/ai-assistant/types.ts` | `AiWorkspaceContext`, `MapAiAction`, `AiVisualBlock`, `AiConversationSummary`, `AI_ASSISTANT_OUTPUT_SCHEMA`, `parseAiAssistantReply()` |
| Repository lịch sử hội thoại | `frontend/src/features/ai-assistant/repository.ts` | CRUD `ai_conversations` và `ai_messages` qua Supabase RLS kèm thu hẹp kiểu JSONB chặt chẽ |
| Thực thi lệnh bản đồ | `frontend/src/features/ai-assistant/map-action-executor.ts` | Áp dụng `MapAiAction[]` lên `useMapStore` và `useFilterStore` |
| Hook chat, ngữ cảnh & đồng bộ phiên | `frontend/src/features/ai-assistant/use-ai-chat.ts` | Đóng gói `buildWorkspaceContext()`, đọc SSE stream, đồng bộ đa phiên với TanStack Query + Supabase Cloud, gọi `executeMapAiActions()` |
| Giao diện chat | `frontend/src/features/ai-assistant/ai-panel.tsx` | Khung chat, thanh chuyển phiên, kết xuất `kpi_grid`, văn bản phân tích, đồ thị/bảng tương tác và nút áp dụng lại lệnh bản đồ |
| Ngăn quản lý lịch sử chat | `frontend/src/features/ai-assistant/ai-history-drawer.tsx` | Danh sách hội thoại nhóm theo ghim/thời gian, tìm kiếm tiếng Việt không dấu, đổi tên, ghim và xóa |
| Đồ thị & bảng tương tác | `frontend/src/features/ai-assistant/ai-visuals.tsx` | Thẻ `kpi_grid`, `bar_chart`, `line_chart`, `donut_chart`, `table` (sắp xếp cột, xuất CSV, phóng to, bấm chọn địa bàn/POI trên bản đồ) |
| Trình kết xuất Markdown | `frontend/src/features/ai-assistant/ai-markdown.tsx` | Hỗ trợ bảng GFM tương tác, callout, code block, danh sách và định dạng inline an toàn |
| API route SSE | `frontend/src/app/api/ai/chat/route.ts` | Kiểm tra đăng nhập, kiểm duyệt payload, stream SSE + timeout |
| Provider trừu tượng | `frontend/src/features/ai-assistant/server/provider.ts` | Interface `AiAssistantProvider` và bộ chọn `resolveAiProvider()` |
| Codex Provider & Prompt | `frontend/src/features/ai-assistant/server/codex-provider.ts` | Prompt phong cách người thật, `TOOL_LABELS_VI`, cấu hình Codex + MCP `webgis` |
| Cấu hình biến môi trường AI | `frontend/src/lib/env/server.ts` | `AI_PROVIDER`, `AI_MODEL`, `AI_REASONING_EFFORT`, `AI_VERBOSITY`, `AI_TIMEOUT_MS` |
| MCP Server chỉ đọc | `mcp-server/src/index.ts`, `mcp-server/src/supabase-client.ts` | Bộ công cụ truy vấn Supabase Cloud theo JWT người dùng |
| RPC phân tích cho AI | `supabase/migrations/20261204200151_ai_analytics_rpcs.sql`, `20261208065600_interactive_buffer_demographics_and_multiring.sql` | `get_poi_summary`, `analyze_buffer_zone` (`ST_Intersection` dân số/thu nhập), `analyze_multi_ring_buffer`, `rank_market_units` |

---

WebGIS AI tra cứu và xếp hạng trong Hà Nội (mã `01`). Từ 01/07/2025, danh mục gồm 51 phường và 75 xã. Trước mốc này, tra cứu phiên bản thành phố theo ngày hiệu lực. Dữ liệu nền toàn quốc trên Cloud được giữ để đối chiếu lịch sử.

## 3. Checklist 6 điểm chạm khi phát triển tính năng mới

### A. Tầng dữ liệu & RPC trên Supabase Cloud
- **Bắt buộc tôn trọng RLS:** Mọi bảng/view/RPC mới phục vụ tra cứu đều phải `SECURITY INVOKER`, `STABLE` (với truy vấn đọc), `set search_path = extensions, pg_catalog` (hoặc `''`), và `grant execute ... to authenticated, service_role` (không cấp cho `anon` trừ khi có yêu cầu công khai riêng).
- **Thiết kế đầu ra gọn, thân thiện với LLM:**
  - Không trả `MultiPolygon` / geometry GeoJSON nặng qua RPC dùng cho AI; chỉ trả `bounds: [west, south, east, north]`, tọa độ điểm `[lng, lat]`, số liệu tổng hợp và giới hạn bản ghi (`limit` chặt).
  - Luôn đính kèm siêu dữ liệu nghiệp vụ (`periodStart`, `periodEnd`, `source`) để AI trích dẫn rõ thời kỳ và nguồn, tránh hiểu nhầm giữa kỳ lịch sử và kỳ hiện hành.
  - Khi nguồn dữ liệu tách nhiều dòng theo từng chỉ tiêu (ví dụ dân số ở kỳ mới, thu nhập và số hộ ở kỳ khác), cân nhắc trả kèm thông tin đầy đủ từng chỉ tiêu mới nhất có giá trị thay vì chỉ cắt 1 dòng khiến chỉ tiêu khác bị `null`.
- **Giữ tương thích ngược:** Khi đổi bảng/cột của `admin_units`, `demographics_timeseries`, `pois`, `h3_market_grid`, `layer_catalog`, `custom_layer_features`, `sdss_scenarios`, phải rà soát lại các RPC đang được `mcp-server` gọi (`get_poi_stats`, `search_admin_units`, `get_admin_unit_detail`, `get_poi_summary`, `analyze_buffer_zone`, `analyze_multi_ring_buffer`, `rank_market_units`).

### B. Tầng MCP Server chỉ đọc (`mcp-server/`)
- **Đăng ký tool đúng chuẩn MCP Annotations:** Luôn dùng `server.registerTool(...)` kèm `annotations: READ_ONLY_TOOL_ANNOTATIONS`:
  ```ts
  const READ_ONLY_TOOL_ANNOTATIONS = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  } as const;
  ```
  Việc gắn cờ chỉ đọc là **bắt buộc** để Codex CLI / các MCP host không coi tool là thao tác ghi và chặn chạy ở chế độ headless.
- **Giữ phạm vi chỉ đọc theo người dùng:** Luôn tạo client qua `createUserScopedSupabase()` (dùng `WEBGIS_USER_JWT`). Tuyệt đối không dùng `service_role` trong `mcp-server` và không để lộ token/JWT vào nội dung lỗi.
- **Mô tả tool rõ ràng bằng tiếng Việt:** Nêu rõ khi nào nên gọi, ý nghĩa tham số, giá trị mặc định và ví dụ cụ thể (như định dạng `YYYY-MM-DD`, tên nhóm POI, thứ tự `lng` trước `lat`).
- **Luôn đồng bộ nhãn UI và build lại bản `dist/`:**
  - Thêm tên tool mới vào `TOOL_LABELS_VI` trong `frontend/src/features/ai-assistant/server/codex-provider.ts` để UI hiển thị bước tra cứu thân thiện với người dùng cuối.
  - Sau mọi thay đổi trong `mcp-server/src/`, **bắt buộc** chạy:
    ```powershell
    cd mcp-server
    npm run typecheck
    npm run build
    ```
    vì `codex-provider.ts` chạy file đã biên dịch `mcp-server/dist/index.js`.

### C. Ngữ cảnh màn hình (`AiWorkspaceContext`)
- Khi thêm bộ lọc mới vào `useFilterStore` (ví dụ bộ lọc nhân khẩu học, lọc thuộc tính POI/F&B, cấu hình so sánh) hoặc trạng thái quan trọng vào `useMapStore`:
  1. Bổ sung trường tương ứng vào `AiWorkspaceContext` trong `frontend/src/features/ai-assistant/types.ts`.
  2. Thu thập trạng thái đó trong `buildWorkspaceContext()` tại `frontend/src/features/ai-assistant/use-ai-chat.ts`.
- Giữ ngữ cảnh **gọn và có nghĩa** (chỉ ID, tên, bộ lọc đang bật, viewport, mốc ngày, lớp đang hiện — tuyệt đối không nhét danh sách GeoJSON hay hàng trăm bản ghi thô vào `context`).

### D. Lệnh điều khiển bản đồ tự động (`MapAiAction`)
- Khi thêm tính năng trực quan hóa hoặc bộ lọc mới mà người dùng có thể yêu cầu AI thực hiện bằng ngôn ngữ tự nhiên (ví dụ: áp dụng bộ lọc dân số/thu nhập, lọc ô H3 theo chỉ số, mở lớp cá nhân, bật chế độ so sánh, chạy kịch bản SDSS...), hãy mở rộng đồng bộ đủ **4 vị trí**:
  1. Kiểu union `MapAiAction` trong `frontend/src/features/ai-assistant/types.ts`.
  2. Strict JSON Schema `AI_ASSISTANT_OUTPUT_SCHEMA.properties.mapActions` trong `types.ts`:
     - Bắt buộc giữ `additionalProperties: false`.
     - Mọi khóa mới phải có mặt trong mảng `required` và cho phép `null` (ví dụ `type: ["string", "null"]`), để structured output không bao giờ lỗi xác thực schema.
  3. Hàm kiểm tra/thu hẹp kiểu `parseMapAction()` trong `types.ts` (validate UUID, ngày `YYYY-MM-DD`, slug, khoảng tọa độ WGS84, giới hạn bán kính/zoom).
  4. Hàm thực thi `executeMapAiActions()` trong `frontend/src/features/ai-assistant/map-action-executor.ts`.

### E. Prompt, gợi ý mở đầu & hiển thị hội thoại
- **Khi thêm miền nghiệp vụ mới** (như lớp cá nhân, thuộc tính F&B chuyên sâu, chấm điểm mặt bằng SDSS, chỉ số H3 mới):
  - Cập nhật phần mô tả khả năng trong `WEBGIS_AI_DEVELOPER_INSTRUCTIONS` (`codex-provider.ts`) để AI biết mình có năng lực mới đó.
  - Bổ sung hoặc điều chỉnh `starterPrompts` trong `ai-panel.tsx` khi phù hợp.
- **Bảo toàn chất lượng hội thoại tự nhiên như người thật:**
  - Không thêm lại chỉ dẫn ép AI viết *"ngắn gọn / cụt lủn"* trong `developer_instructions`, `buildPrompt()` hay `AI_ASSISTANT_OUTPUT_SCHEMA`.
  - Khuyến khích diễn giải số liệu theo bối cảnh thực tế (so sánh, cơ hội, rủi ro, lưu ý khảo sát thực địa) thay vì đọc lại JSON thô.
- **Bảo toàn nguyên tắc danh tính & bảo mật thương hiệu:**
  - Tuyệt đối không để tên công nghệ, mô hình nền hay kiến trúc kỹ thuật (`Codex`, `OpenAI`, `GPT`, `Claude`, `Gemini`, `LLM`, `MCP`, `Supabase`, `PostGIS`, `PostgreSQL`, `RPC`, `RLS`, `SQL`, tên bảng/hàm nội bộ) xuất hiện trong UI, `TOOL_LABELS_VI`, `citations`, `answerMarkdown` hay `suggestedFollowUps`.
- **Hiển thị Markdown & trực quan hóa (`visuals`) an toàn:**
  - WebGIS AI hỗ trợ mảng `visuals` có cấu trúc (`kpi_grid`, `bar_chart`, `line_chart`, `donut_chart`, `table`) được kiểm tra kiểu chặt trong `parseAiAssistantReply()` và kết xuất qua `AiVisualsList` (`ai-visuals.tsx`). Khi mở rộng nguồn dữ liệu định lượng mới, đảm bảo công cụ trả đủ `unitId` (UUID) hoặc `lng`/`lat` để người dùng có thể bấm trực tiếp vào dòng bảng/thanh biểu đồ để bay tới đối tượng trên bản đồ.
  - Nếu mở rộng cú pháp văn bản trong `answerMarkdown`, kiểm tra `AiMarkdown` trong `ai-markdown.tsx` (đã hỗ trợ bảng GFM, callout, danh sách, code) để không rò ký tự Markdown thô trên giao diện.

### F. Điểm vào ngữ cảnh "Hỏi WebGIS AI" từ các module khác
- Khi xây dựng màn hình chi tiết đối tượng (`admin-unit-detail.tsx`, `demographics-detail.tsx`, `poi-detail.tsx`, `h3-detail.tsx`, `custom-layer-detail.tsx` hoặc panel phân tích), có thể tích hợp nút/liên kết hỏi sâu trực tiếp bằng store sẵn có mà không cần tạo luồng gọi API riêng:
  ```ts
  const { setLeftTab, setLeftPanelOpen, setAiPendingPrompt } = useMapStore.getState();
  setLeftPanelOpen(true);
  setLeftTab("ai");
  setAiPendingPrompt(`Phân tích thị trường và mật độ POI tại ${unit.name}`);
  ```
- Đặt nút gọn vào thanh hành động sẵn có của panel/drawer theo đúng quy chuẩn giao diện (không thêm nút nổi dư thừa trên bản đồ).

---

## 4. Quy chuẩn cấu hình Codex & các lưu ý vận hành

### Biến môi trường (`frontend/src/lib/env/server.ts`)
- `AI_PROVIDER`: mặc định `codex-local` ở môi trường dev (`disabled` để tắt).
- `AI_MODEL`: tùy chọn chỉ định model Codex cụ thể (để trống dùng model mặc định của Codex CLI).
- `AI_REASONING_EFFORT`: mặc định **`high`** (chấp nhận `minimal | low | medium | high | xhigh`).
- `AI_VERBOSITY`: mặc định **`high`** (chấp nhận `low | medium | high`) — cần thiết vì các model Codex mặc định có `default_verbosity = "low"`.
- `AI_TIMEOUT_MS`: mặc định **`120000`** ms (giới hạn `15000`–`180000`) để đủ thời gian cho suy luận sâu kèm nhiều lượt gọi công cụ.

### Những bẫy kỹ thuật cần tránh khi sửa `codex-provider.ts`
1. **Không bỏ `default_tools_approval_mode: "approve"` trên `mcp_servers.webgis`:** Vì provider chạy ở chế độ `approvalPolicy: "never"`, thiếu cấu hình này sẽ khiến Codex CLI từ chối mọi lời gọi tool với lỗi `"MCP tool call requires approval, but approval policy is never"`.
2. **Giữ cô lập bảo mật:** Tắt mọi MCP server ngoài (`enabled: false`), giữ `sandboxMode: "read-only"`, `networkAccessEnabled: false`, `webSearchEnabled: false`, tắt `shell_tool`, `apps`, `browser_use`, `computer_use`.
3. **Giữ `personality: "friendly"` và `model_verbosity: config.verbosity`:** Giúp giọng văn tự nhiên, giàu chi tiết thay vì phong cách lập trình khô khan.
4. **Không log bí mật:** Log cảnh báo server (`[webgis-ai] ...`) chỉ ghi tên tool và thông báo lỗi đã rút gọn, không bao giờ log `WEBGIS_USER_JWT`, cookie hay key Supabase.
5. **Mở rộng sang API provider cho production:** Khi cần chạy WebGIS AI trên môi trường server không có Codex local, chỉ cần thêm implementation mới tuân thủ interface `AiAssistantProvider` và đăng ký trong `resolveAiProvider()` (`features/ai-assistant/server/provider.ts`) — không cần thay đổi UI hay `/api/ai/chat`.

---

## 5. Quy trình kiểm tra bắt buộc khi thay đổi liên quan tới WebGIS AI

1. Nếu có sửa `mcp-server/`:
   ```powershell
   cd mcp-server
   npm run typecheck
   npm run build
   ```
   Xác nhận `tools/list` trả `annotations.readOnlyHint === true` cho mọi công cụ đọc.
2. Nếu có thêm/sửa RPC trong `supabase/migrations/`:
   - Kiểm tra `npx --yes supabase@3.4.0 migration list --remote` và `db push --dry-run --remote` trước khi đẩy lên Supabase Cloud.
   - Bổ sung test quyền/RLS trong `supabase/tests/` và tạo lại `frontend/src/lib/supabase/database.types.ts` sau khi áp dụng migration.
3. Kiểm tra frontend:
   ```powershell
   cd frontend
   npm run lint
   npm run typecheck
   npm run build
   ```
4. Kiểm thử đường đi thực tế (UI → `/api/ai/chat` → `mcp-server` → Supabase Cloud → `mapActions`) với ít nhất một câu hỏi sử dụng dữ liệu/tính năng mới, kiểm tra terminal Next.js không có cảnh báo `[webgis-ai] tool call failed`.
