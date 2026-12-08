import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { Database, Json } from "@/lib/supabase/database.types";
import {
  isUuid,
  parseAiCitations,
  parseAiToolSteps,
  parseAiVisualBlocks,
  parseMapAiActions,
  parseSuggestedFollowUps,
  type AiChatMessage,
  type AiConversationSummary,
} from "./types";

type ConversationRow = Database["public"]["Tables"]["ai_conversations"]["Row"];
type MessageRow = Database["public"]["Tables"]["ai_messages"]["Row"];

const CONVERSATION_COLUMNS =
  "id, owner_id, title, is_pinned, context_unit_id, context_unit_name, message_count, last_message_preview, last_message_at, created_at, updated_at" as const;

const MESSAGE_COLUMNS =
  "id, conversation_id, role, content, visuals, citations, map_actions, suggested_follow_ups, tool_steps, is_error, created_at" as const;

function mapConversationRow(row: ConversationRow): AiConversationSummary {
  return {
    id: row.id,
    title: row.title,
    isPinned: row.is_pinned,
    contextUnitId: row.context_unit_id,
    contextUnitName: row.context_unit_name,
    messageCount: row.message_count,
    lastMessagePreview: row.last_message_preview,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessageRow(row: MessageRow): AiChatMessage {
  const visuals = parseAiVisualBlocks(row.visuals, 6);
  const citations = parseAiCitations(row.citations);
  const mapActions = parseMapAiActions(row.map_actions);
  const suggestedFollowUps = parseSuggestedFollowUps(row.suggested_follow_ups, 4);
  const toolSteps = parseAiToolSteps(row.tool_steps);

  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    visuals: visuals.length > 0 ? visuals : undefined,
    citations: citations.length > 0 ? citations : undefined,
    mapActions: mapActions.length > 0 ? mapActions : undefined,
    suggestedFollowUps: suggestedFollowUps.length > 0 ? suggestedFollowUps : undefined,
    toolSteps: toolSteps.length > 0 ? toolSteps : undefined,
    error: row.is_error ? true : undefined,
    createdAt: row.created_at,
  };
}

function toJsonArray(value: unknown[] | undefined): NonNullable<Json> {
  if (!value || value.length === 0) return [];
  return JSON.parse(JSON.stringify(value)) as Json[];
}

function sanitizeTitle(rawTitle: string): string {
  const cleaned = rawTitle.replace(/\s+/g, " ").trim().slice(0, 160);
  return cleaned || "Phân tích thị trường mới";
}

function sanitizeUnitName(rawName: string | null | undefined): string | null {
  if (!rawName) return null;
  const cleaned = rawName.replace(/\s+/g, " ").trim().slice(0, 120);
  return cleaned || null;
}

export async function listAiConversations(
  userId: string,
  signal?: AbortSignal,
): Promise<AiConversationSummary[]> {
  let query = getSupabaseBrowser()
    .from("ai_conversations")
    .select(CONVERSATION_COLUMNS)
    .eq("owner_id", userId)
    .order("is_pinned", { ascending: false })
    .order("last_message_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapConversationRow);
}

export async function listAiConversationMessages(
  conversationId: string,
  signal?: AbortSignal,
): Promise<AiChatMessage[]> {
  let query = getSupabaseBrowser()
    .from("ai_messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(300);

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapMessageRow);
}

export async function createAiConversation(input: {
  id: string;
  userId: string;
  title: string;
  contextUnitId?: string | null;
  contextUnitName?: string | null;
}): Promise<AiConversationSummary> {
  const supabase = getSupabaseBrowser();
  const title = sanitizeTitle(input.title);
  const contextUnitId = input.contextUnitId && isUuid(input.contextUnitId) ? input.contextUnitId : null;
  const contextUnitName = sanitizeUnitName(input.contextUnitName);

  const attempt = await supabase
    .from("ai_conversations")
    .insert({
      id: input.id,
      owner_id: input.userId,
      title,
      context_unit_id: contextUnitId,
      context_unit_name: contextUnitName,
    })
    .select(CONVERSATION_COLUMNS)
    .single();

  if (attempt.error && contextUnitId) {
    // Graceful fallback if the referenced admin unit version was removed or synthetic
    const retry = await supabase
      .from("ai_conversations")
      .insert({
        id: input.id,
        owner_id: input.userId,
        title,
        context_unit_id: null,
        context_unit_name: contextUnitName,
      })
      .select(CONVERSATION_COLUMNS)
      .single();
    if (retry.error) throw retry.error;
    return mapConversationRow(retry.data);
  }

  if (attempt.error) throw attempt.error;
  return mapConversationRow(attempt.data);
}

export async function insertAiMessage(input: {
  conversationId: string;
  message: AiChatMessage;
}): Promise<void> {
  const { message, conversationId } = input;
  const content = message.content.trim().slice(0, 32000);
  if (!content) return;

  const { error } = await getSupabaseBrowser()
    .from("ai_messages")
    .insert({
      id: isUuid(message.id) ? message.id : undefined,
      conversation_id: conversationId,
      role: message.role,
      content,
      visuals: toJsonArray(message.visuals),
      citations: toJsonArray(message.citations),
      map_actions: toJsonArray(message.mapActions),
      suggested_follow_ups: toJsonArray(message.suggestedFollowUps),
      tool_steps: toJsonArray(message.toolSteps),
      is_error: Boolean(message.error),
      created_at: message.createdAt,
    });

  if (error) throw error;
}

export async function updateAiConversation(
  conversationId: string,
  patch: {
    title?: string;
    isPinned?: boolean;
  },
): Promise<AiConversationSummary> {
  const updatePayload: Database["public"]["Tables"]["ai_conversations"]["Update"] = {};
  if (patch.title !== undefined) {
    updatePayload.title = sanitizeTitle(patch.title);
  }
  if (patch.isPinned !== undefined) {
    updatePayload.is_pinned = patch.isPinned;
  }

  const { data, error } = await getSupabaseBrowser()
    .from("ai_conversations")
    .update(updatePayload)
    .eq("id", conversationId)
    .select(CONVERSATION_COLUMNS)
    .single();

  if (error) throw error;
  return mapConversationRow(data);
}

export async function deleteAiConversation(conversationId: string): Promise<void> {
  const { error } = await getSupabaseBrowser()
    .from("ai_conversations")
    .delete()
    .eq("id", conversationId);

  if (error) throw error;
}

export async function clearAllAiConversations(userId: string): Promise<void> {
  const { error } = await getSupabaseBrowser()
    .from("ai_conversations")
    .delete()
    .eq("owner_id", userId);

  if (error) throw error;
}
