import { NextResponse, type NextRequest } from "next/server";
import { resolveAiProvider } from "@/features/ai-assistant/server/provider";
import type { AiChatRequestPayload, AiStreamEvent } from "@/features/ai-assistant/types";
import { getAiServerConfig } from "@/lib/env/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function validatePayload(body: unknown): AiChatRequestPayload | null {
  if (!isRecord(body) || !Array.isArray(body.messages) || !isRecord(body.context)) {
    return null;
  }
  const messages: AiChatRequestPayload["messages"] = [];
  for (const item of body.messages.slice(-8)) {
    if (!isRecord(item)) continue;
    if (item.role !== "user" && item.role !== "assistant") continue;
    if (typeof item.content !== "string") continue;
    const trimmed = item.content.trim();
    if (!trimmed) continue;
    messages.push({ role: item.role, content: trimmed.slice(0, 1500) });
  }
  if (messages.length === 0 || messages[messages.length - 1]?.role !== "user") {
    return null;
  }

  return {
    messages,
    context: body.context as AiChatRequestPayload["context"],
  };
}

export async function POST(request: NextRequest) {
  const provider = resolveAiProvider();
  if (!provider) {
    return NextResponse.json(
      { error: "WebGIS AI hiện chưa khả dụng trên môi trường này." },
      { status: 503 },
    );
  }

  const supabase = await getSupabaseServer();
  if (!supabase) {
    return NextResponse.json(
      { error: "Dịch vụ dữ liệu hiện chưa sẵn sàng." },
      { status: 503 },
    );
  }

  const claimsResult = await supabase.auth.getClaims();
  const userId = claimsResult.data?.claims.sub ?? null;
  if (!userId) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để sử dụng WebGIS AI." },
      { status: 401 },
    );
  }

  const sessionResult = await supabase.auth.getSession();
  const userJwt = sessionResult.data.session?.access_token ?? null;
  if (!userJwt) {
    return NextResponse.json(
      { error: "Phiên đăng nhập không còn hợp lệ. Vui lòng tải lại trang hoặc đăng nhập lại." },
      { status: 401 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
  }

  const payload = validatePayload(rawBody);
  if (!payload) {
    return NextResponse.json({ error: "Vui lòng nhập câu hỏi hợp lệ cho WebGIS AI." }, { status: 400 });
  }

  const { timeoutMs } = getAiServerConfig();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const abort = new AbortController();
      const onRequestAbort = () => abort.abort();
      request.signal.addEventListener("abort", onRequestAbort, { once: true });
      const timeoutId = setTimeout(() => abort.abort(), timeoutMs);

      let closed = false;
      function emit(event: AiStreamEvent) {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      }

      try {
        await provider.streamReply({ payload, userJwt, userId }, emit, abort.signal);
      } catch {
        emit({ type: "error", message: "WebGIS AI tạm thời gặp sự cố khi xử lý yêu cầu. Vui lòng thử lại." });
      } finally {
        clearTimeout(timeoutId);
        request.signal.removeEventListener("abort", onRequestAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client disconnect
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
