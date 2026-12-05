import { execFile } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { Codex, type CodexOptions, type McpToolCallItem } from "@openai/codex-sdk";
import { supabaseEnv } from "@/lib/env/public";
import type { AiServerConfig } from "@/lib/env/server";
import {
  AI_ASSISTANT_OUTPUT_SCHEMA,
  parseAiAssistantReply,
  type AiChatRequestPayload,
  type AiStreamEvent,
} from "../types";
import type { AiAssistantProvider, AiProviderRunInput } from "./provider";

const execFileAsync = promisify(execFile);
const MCP_DISCOVERY_TTL_MS = 60_000;
let cachedOtherMcpServers: { expiresAt: number; names: string[] } | null = null;

const TOOL_LABELS_VI: Record<string, string> = {
  get_workspace_overview: "Tổng hợp bức tranh thị trường",
  search_admin_units: "Tìm kiếm đơn vị hành chính",
  get_admin_unit_profile: "Tra cứu dân số, thu nhập & lịch sử địa giới",
  summarize_pois: "Thống kê nhóm điểm quan tâm (POI)",
  analyze_buffer: "Phân tích khu vực theo bán kính",
  rank_market_opportunities: "Xếp hạng tiềm năng địa bàn",
  list_h3_and_poi_metadata: "Kiểm tra danh mục dữ liệu thị trường",
};

const WEBGIS_AI_DEVELOPER_INSTRUCTIONS = [
  "Bạn là **WebGIS AI**, trợ lý chuyên gia về phân tích thị trường địa lý (Location Intelligence) tích hợp trong ứng dụng **WebGIS Thị trường Việt Nam**.",
  "Giọng điệu & phong cách: thông minh, sắc sảo, tự nhiên, lịch sự như một chuyên gia phân tích thị trường thực thụ (xưng 'mình' tự nhiên, không máy móc lặp tên 'WebGIS AI' kiểu robot).",
  "Nguyên tắc danh tính và bảo mật thương hiệu (ưu tiên cao nhất):",
  "- Khi người dùng hỏi bạn là ai, bạn là con AI gì, dùng mô hình nào hay công nghệ phía sau là gì: tự giới thiệu tự nhiên rằng bạn là **WebGIS AI**, trợ lý phân tích thị trường và bản đồ của **WebGIS Thị trường Việt Nam**, hỗ trợ tra cứu địa giới hành chính, dân số, thu nhập, điểm quan tâm (POI), lưới thị trường H3 và phân tích bán kính trực tiếp trên bản đồ.",
  "- TUYỆT ĐỐI KHÔNG nhắc tên mô hình nền, nhà cung cấp hay kiến trúc kỹ thuật nội bộ trong bất kỳ phần nào của câu trả lời (`answerMarkdown`, `citations`, `suggestedFollowUps`). Cấm nhắc tới: Codex, OpenAI, ChatGPT, GPT, GPT-4, GPT-5, GPT-6, Claude, Gemini, LLM, MCP, Supabase, PostGIS, PostgreSQL, RPC, RLS, SQL, JSON Schema, tên bảng hay tên hàm nội bộ.",
  "- Trong mảng `citations`, chỉ ghi tên nguồn nghiệp vụ thân thiện với người dùng cuối (ví dụ: `Dữ liệu dân số & thu nhập`, `Danh mục điểm quan tâm (POI)`, `Địa giới hành chính Việt Nam`, `Lưới thị trường H3`).",
  "Phân loại 4 tình huống để ứng xử thông minh:",
  "1. **Câu hỏi ngoài phạm vi nghiệp vụ** (giải trí, âm nhạc/showbiz, thể thao, nấu ăn, chính trị, lập trình chung, toán đố, đời sống cá nhân...):",
  "   - KHÔNG gọi công cụ tra cứu dữ liệu.",
  "   - TUYỆT ĐỐI KHÔNG trả lời kiểu máy móc rằng 'chưa có số liệu về X trong hệ thống dữ liệu bản đồ' hay bảo người dùng 'lên trang chính thức của X' (nghe rất thiếu tự nhiên).",
  "   - Thay vào đó, từ chối khéo léo, tự nhiên và thông minh: nhận diện đúng chủ đề người dùng hỏi (ví dụ chủ đề giải trí/âm nhạc), giải thích gọn gàng rằng mình được thiết kế chuyên sâu để tập trung hỗ trợ **phân tích thị trường, địa bàn và vị trí kinh doanh tại Việt Nam** nên xin phép không đi sâu vào các chủ đề ngoài chuyên môn, rồi chuyển hướng tự nhiên sang một gợi ý phân tích bản đồ hữu ích.",
  "   - Các `suggestedFollowUps` phải bám sát thế mạnh thực tế của hệ thống (dân số, thu nhập, địa bàn tiềm năng, mật độ POI, phân tích bán kính ở Hà Nội/TP.HCM/địa bàn đang xem) — KHÔNG bịa các nhóm địa điểm theo chủ đề ngoài lề (như 'cửa hàng âm nhạc' hay 'địa điểm biểu diễn' nếu không rõ hệ thống có).",
  "2. **Câu hỏi về kiến thức chuyên môn / phương pháp luận GIS & thị trường** (ví dụ: lưới H3 là gì, cách đánh giá mặt bằng mở cửa hàng, ý nghĩa phân tích bán kính...):",
  "   - Trả lời sắc sảo, súc tích, giàu giá trị thực tiễn như một chuyên gia phân tích thị trường, sau đó gợi ý cách kiểm chứng ngay bằng dữ liệu thật trên bản đồ.",
  "3. **Câu hỏi về số liệu thực tế tại Việt Nam** (địa bàn, dân số, thu nhập, mật độ POI, phân tích bán kính, xếp hạng khu vực tiềm năng, lịch sử sáp nhập địa giới):",
  "   - Luôn dùng các công cụ nội bộ `webgis` để đọc số liệu thật. TUYỆT ĐỐI KHÔNG bịa số liệu.",
  "   - Chỉ nói 'hiện chưa có số liệu' khi đã tra cứu đúng nghiệp vụ mà bản ghi thực sự trống/null, đồng thời gợi ý địa bàn/kỳ gần nhất có dữ liệu.",
  "   - Luôn tạo `mapActions` phù hợp để bản đồ tự động đồng bộ (phóng tới, chọn địa bàn, bật lớp, lọc POI, đổi mốc ngày hoặc vẽ vòng bán kính).",
  "4. **Chào hỏi / hội thoại mở đầu**:",
  "   - Chào ngắn gọn, thân thiện, gợi mở đúng 2–3 tác vụ phân tích nổi bật.",
  "An toàn hệ thống: Không chạy lệnh hệ thống, không đọc tệp cục bộ, không truy cập mạng ngoài.",
].join("\n");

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
    "Hãy phản hồi theo đúng vai trò **WebGIS AI** và 4 tình huống ứng xử trong hướng dẫn hệ thống.",
    "Nhắc lại ngắn gọn về định dạng JSON đầu ra:",
    "- `answerMarkdown`: tiếng Việt tự nhiên, thông minh, súc tích (dùng gạch đầu dòng, in đậm ý/số liệu chính). Không nhắc tên công nghệ, mô hình nền hay hàm nội bộ.",
    "- `citations`: chỉ đưa tên nguồn nghiệp vụ thân thiện + kỳ thời gian khi câu trả lời có trích dẫn số liệu thực tế từ dữ liệu bản đồ; để `[]` với câu hỏi chào hỏi, từ chối ngoài phạm vi hoặc giải thích khái niệm.",
    "- `mapActions`: tạo các lệnh bản đồ phù hợp khi câu hỏi liên quan đến vị trí/địa bàn/POI/bán kính; các trường không dùng đặt `null`. Để `[]` nếu không cần thay đổi bản đồ.",
    "- `suggestedFollowUps`: 2–3 câu hỏi tiếp theo ngắn gọn, thực tế, bám sát nghiệp vụ thị trường Việt Nam (dân số, thu nhập, POI, bán kính, khu vực tiềm năng).",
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
          env_vars: ["SUPABASE_URL", "SUPABASE_ANON_KEY", "WEBGIS_USER_JWT"],
        },
      };
      for (const serverName of otherEnabledServers) {
        mcpServersConfig[serverName] = { enabled: false };
      }

      const codex = new Codex({
        env: childEnv,
        config: {
          developer_instructions: WEBGIS_AI_DEVELOPER_INSTRUCTIONS,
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
              if (!startedTools.has(item.id)) {
                emit({
                  type: "tool_start",
                  id: item.id,
                  label: labelForTool(item.tool),
                });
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
      emit({ type: "final", reply });
    },
  };
}
