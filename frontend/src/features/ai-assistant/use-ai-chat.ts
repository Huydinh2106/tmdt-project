"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAdminExplorerStore } from "@/features/admin-units/store";
import { wardPeriod, wardSource } from "@/features/demographics/map-metrics";
import { recommendedH3ResolutionForZoom } from "@/features/h3/types";
import type { SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { clearAiSites, useResearch, type FocusedAiSite } from "@/features/market-research/store";
import { executeMapAiActions } from "./map-action-executor";
import {
  clearAllAiConversations,
  createAiConversation,
  deleteAiConversation,
  insertAiMessage,
  listAiConversationMessages,
  listAiConversations,
  updateAiConversation,
} from "./repository";
import {
  deriveAiConversationTitle,
  formatVisualsForHistory,
  isUuid,
  stripMarkdownPreview,
  type AiChatMessage,
  type AiConversationSummary,
  type AiStreamEvent,
  type AiToolStep,
  type AiWorkspaceContext,
  type MapAiAction,
} from "./types";

const NEW_THREAD_SENTINEL = "__new__";

type ThreadChoice =
  | { kind: "auto" }
  | { kind: "new" }
  | { kind: "thread"; id: string };

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const THREAD_STORAGE_PREFIX = "webgis-ai-active-thread:";
const threadChoiceListeners = new Set<() => void>();
const memoryThreadChoices = new Map<string, string>();

function notifyThreadChoiceListeners(): void {
  for (const listener of threadChoiceListeners) listener();
}

function subscribeThreadChoice(listener: () => void): () => void {
  threadChoiceListeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (!event.key) {
        memoryThreadChoices.clear();
        listener();
      } else if (event.key.startsWith(THREAD_STORAGE_PREFIX)) {
        memoryThreadChoices.delete(event.key);
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      threadChoiceListeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    threadChoiceListeners.delete(listener);
  };
}

function threadStorageKey(userId: string): string {
  return `${THREAD_STORAGE_PREFIX}${userId}`;
}

function normalizeStoredThreadValue(raw: string | null): string | null {
  if (raw === NEW_THREAD_SENTINEL) return NEW_THREAD_SENTINEL;
  if (raw && isUuid(raw)) return raw;
  return null;
}

function readStoredThreadValue(userId: string | null): string | null {
  if (!userId || typeof window === "undefined") return null;
  const key = threadStorageKey(userId);
  if (memoryThreadChoices.has(key)) {
    return memoryThreadChoices.get(key) ?? null;
  }
  try {
    return normalizeStoredThreadValue(window.localStorage.getItem(key));
  } catch {
    // Ignore storage restriction in strict private browsing modes
    return null;
  }
}

function parseThreadChoice(raw: string | null): ThreadChoice {
  if (raw === NEW_THREAD_SENTINEL) return { kind: "new" };
  if (raw && isUuid(raw)) return { kind: "thread", id: raw };
  return { kind: "auto" };
}

function writeStoredThreadChoice(userId: string | null, value: string): void {
  if (!userId || typeof window === "undefined") return;
  const normalized = normalizeStoredThreadValue(value);
  if (!normalized) return;
  const key = threadStorageKey(userId);
  memoryThreadChoices.set(key, normalized);
  try {
    window.localStorage.setItem(key, normalized);
  } catch {
    // Ignore storage quota / private mode restriction
  }
  notifyThreadChoiceListeners();
}

function sortConversations(items: AiConversationSummary[]): AiConversationSummary[] {
  return [...items].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const timeDiff = Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    return b.id.localeCompare(a.id);
  });
}

function pickMostRecentConversationId(items: AiConversationSummary[]): string | null {
  if (items.length === 0) return null;
  let latest = items[0]!;
  let latestTs = Date.parse(latest.lastMessageAt);
  for (let i = 1; i < items.length; i += 1) {
    const candidate = items[i]!;
    const ts = Date.parse(candidate.lastMessageAt);
    if (ts > latestTs) {
      latest = candidate;
      latestTs = ts;
    }
  }
  return latest.id;
}

function buildWorkspaceContext(): AiWorkspaceContext {
  const mapState = useMapStore.getState();
  const filterState = useFilterStore.getState();
  const adminState = useAdminExplorerStore.getState();

  const knownSlugs = Array.from(new Set([...mapState.layerOrder, ...Object.keys(mapState.layerSettings)]));
  const visibleLayers = knownSlugs.filter(
    (slug) => (mapState.layerSettings[slug] ?? defaultLayerSetting(slug)).visible,
  );

  return {
    viewport: mapState.viewport,
    referenceDate: mapState.referenceDate,
    adminLevelFilter: mapState.adminLevelFilter,
    selectedAdminUnit: mapState.selectedAdminUnit
      ? {
          id: mapState.selectedAdminUnit.id,
          code: mapState.selectedAdminUnit.code,
          name: mapState.selectedAdminUnit.name,
          level: mapState.selectedAdminUnit.level,
          parentName: mapState.selectedAdminUnit.parentName,
          regionName: mapState.selectedAdminUnit.regionName,
          validFrom: mapState.selectedAdminUnit.validFrom,
          validTo: mapState.selectedAdminUnit.validTo,
        }
      : null,
    visibleLayers,
    transportCategory: mapState.transportCategory,
    poiFilter: {
      ...filterState.poi,
      displayMode: mapState.poiDisplayMode,
    },
    demographicsFilter: visibleLayers.includes("dan-so")
      ? { metric: filterState.demographics.metric, periodStart: wardPeriod(filterState.demographics.periodStart), source: wardSource }
      : filterState.demographics,
    h3Filter: {
      periodStart: filterState.h3.periodStart,
      resolution: filterState.h3.resolution,
      effectiveResolution:
        filterState.h3.resolution ?? recommendedH3ResolutionForZoom(mapState.viewport?.zoom),
      source: filterState.h3.source,
      metric: filterState.h3.metric,
    },
    adminExplorer: {
      choroplethMode: adminState.choroplethMode,
      drilledProvinceName: adminState.drilledProvince?.name ?? null,
      comparedUnits: adminState.compareUnits.map((unit) => ({
        id: unit.id,
        code: unit.code,
        name: unit.name,
        level: unit.level,
      })),
    },
    bufferZone: mapState.bufferZone,
    research: useResearch.getState().search,
  };
}

export type UseAiChatOptions = {
  userId: string | null;
  configured: boolean;
  onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void;
};

export function useAiChat({ userId, configured, onSelectAdminUnit }: UseAiChatOptions) {
  const queryClient = useQueryClient();
  const canPersist = Boolean(userId && configured);
  const requestedAiConversationId = useMapStore((state) => state.requestedAiConversationId);
  const setRequestedAiConversationId = useMapStore((state) => state.setRequestedAiConversationId);

  const getThreadSnapshot = useCallback(() => readStoredThreadValue(userId), [userId]);
  const getServerThreadSnapshot = useCallback(() => null, []);
  const storedThreadValue = useSyncExternalStore(
    subscribeThreadChoice,
    getThreadSnapshot,
    getServerThreadSnapshot,
  );
  const threadChoice = useMemo<ThreadChoice>(
    () => parseThreadChoice(storedThreadValue),
    [storedThreadValue],
  );
  const [streamingConversationId, setStreamingConversationId] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<AiToolStep[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);

  const conversationsKey = useMemo(() => ["ai-conversations", userId] as const, [userId]);

  const conversationsQuery = useQuery({
    queryKey: conversationsKey,
    queryFn: ({ signal }) => listAiConversations(userId!, signal),
    enabled: canPersist,
  });

  const conversations = useMemo(
    () => conversationsQuery.data ?? [],
    [conversationsQuery.data],
  );

  const activeConversationId = useMemo<string | null>(() => {
    if (!canPersist) return null;
    if (threadChoice.kind === "new") return null;
    if (threadChoice.kind === "thread") {
      if (threadChoice.id === streamingConversationId) {
        return threadChoice.id;
      }
      if (conversationsQuery.isSuccess) {
        const exists = conversations.some((item) => item.id === threadChoice.id);
        if (exists) return threadChoice.id;
        return pickMostRecentConversationId(conversations);
      }
      return threadChoice.id;
    }
    if (!conversationsQuery.isSuccess) return null;
    return pickMostRecentConversationId(conversations);
  }, [canPersist, conversations, conversationsQuery.isSuccess, streamingConversationId, threadChoice]);

  useEffect(() => {
    if (activeConversationIdRef.current !== activeConversationId) clearAiSites();
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const activeConversation = useMemo(
    () =>
      activeConversationId
        ? (conversations.find((item) => item.id === activeConversationId) ?? null)
        : null,
    [activeConversationId, conversations],
  );

  const messagesQuery = useQuery({
    queryKey: ["ai-messages", activeConversationId],
    queryFn: ({ signal }) => listAiConversationMessages(activeConversationId!, signal),
    enabled: Boolean(canPersist && activeConversationId),
  });

  const messages = useMemo<AiChatMessage[]>(() => {
    if (!activeConversationId) return [];
    return messagesQuery.data ?? [];
  }, [activeConversationId, messagesQuery.data]);

  const streaming = streamingConversationId !== null;
  const isStreamingActiveThread =
    streamingConversationId !== null && streamingConversationId === activeConversationId;

  const readyForPendingPrompt =
    requestedAiConversationId === null &&
    (!canPersist ||
      ((conversationsQuery.isSuccess || conversationsQuery.isError) &&
        (!activeConversationId || messagesQuery.isSuccess || messagesQuery.isError)));

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingConversationId(null);
    setStatusText(null);
    setLiveSteps([]);
  }, []);

  const startNewConversation = useCallback(() => {
    activeConversationIdRef.current = null;
    clearAiSites();
    writeStoredThreadChoice(userId, NEW_THREAD_SENTINEL);
    setSyncError(null);
  }, [userId]);

  const selectConversation = useCallback(
    (conversationId: string) => {
      writeStoredThreadChoice(userId, conversationId);
      setSyncError(null);
    },
    [userId],
  );

  useEffect(() => {
    if (!requestedAiConversationId) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (requestedAiConversationId === NEW_THREAD_SENTINEL) {
        startNewConversation();
      } else if (isUuid(requestedAiConversationId)) {
        selectConversation(requestedAiConversationId);
      }
      setRequestedAiConversationId(null);
    });
    return () => {
      cancelled = true;
    };
  }, [requestedAiConversationId, selectConversation, setRequestedAiConversationId, startNewConversation]);

  const replayActions = useCallback(
    async (actions: MapAiAction[], focusedAiSite: FocusedAiSite | null = null) => {
      useResearch.setState({ focusedAiSite });
      await executeMapAiActions(actions, { onSelectAdminUnit });
    },
    [onSelectAdminUnit],
  );

  const runAssistantStream = useCallback(
    async (params: {
      conversationId: string;
      historyForApi: AiChatMessage[];
      beforeSaveAssistant?: Promise<boolean>;
    }) => {
      const { conversationId, historyForApi, beforeSaveAssistant } = params;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      clearAiSites();
      setStreamingConversationId(conversationId);
      setStatusText("WebGIS AI đang tiếp nhận câu hỏi…");
      setLiveSteps([]);

      const collectedSteps: AiToolStep[] = [];
      let receivedFinal = false;

      const appendMessageToCache = (msg: AiChatMessage) => {
        queryClient.setQueryData<AiChatMessage[]>(["ai-messages", conversationId], (prev = []) => [
          ...prev,
          msg,
        ]);
      };

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: historyForApi
              .filter((msg) => !msg.error)
              .slice(-8)
              .map(({ role, content, visuals }) => ({
                role,
                content: role === "assistant" ? `${content}${formatVisualsForHistory(visuals)}` : content,
              })),
            context: buildWorkspaceContext(),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          let errMsg = "Không thể kết nối WebGIS AI lúc này.";
          try {
            const data: unknown = await response.json();
            if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
              errMsg = data.error;
            }
          } catch {
            // Keep default Vietnamese error message
          }
          appendMessageToCache({
            id: generateUuid(),
            role: "assistant",
            content: errMsg,
            error: true,
            createdAt: new Date().toISOString(),
          });
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame
              .split("\n")
              .find((entry) => entry.startsWith("data: "));
            if (!line) continue;

            let event: AiStreamEvent;
            try {
              event = JSON.parse(line.slice(6)) as AiStreamEvent;
            } catch {
              continue;
            }

            if (event.type === "status") {
              setStatusText(event.message);
            } else if (event.type === "tool_start") {
              const step: AiToolStep = {
                id: event.id,
                label: event.label,
                status: "running",
              };
              collectedSteps.push(step);
              setLiveSteps([...collectedSteps]);
              setStatusText(`${event.label}…`);
            } else if (event.type === "tool_done") {
              const idx = collectedSteps.findIndex((item) => item.id === event.id);
              const nextStatus = event.failed ? "error" : "done";
              if (idx >= 0) {
                collectedSteps[idx] = { ...collectedSteps[idx]!, status: nextStatus };
              } else {
                collectedSteps.push({
                  id: event.id,
                  label: event.label,
                  status: nextStatus,
                });
              }
              setLiveSteps([...collectedSteps]);
              setStatusText("Đang tổng hợp nhận định thị trường…");
            } else if (event.type === "final") {
              receivedFinal = true;
              const { reply } = event;
              const nowIso = new Date().toISOString();
              const assistantMsg: AiChatMessage = {
                id: generateUuid(),
                role: "assistant",
                content: reply.answerMarkdown,
                visuals: reply.visuals,
                citations: reply.citations,
                mapActions: reply.mapActions,
                suggestedFollowUps: reply.suggestedFollowUps,
                toolSteps: [...collectedSteps],
                createdAt: nowIso,
              };

              appendMessageToCache(assistantMsg);

              queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
                sortConversations(
                  prev.map((conv) =>
                    conv.id === conversationId
                      ? {
                          ...conv,
                          messageCount: conv.messageCount + 1,
                          lastMessagePreview: stripMarkdownPreview(reply.answerMarkdown),
                          lastMessageAt: nowIso,
                          updatedAt: nowIso,
                        }
                      : conv,
                  ),
                ),
              );

              if (!controller.signal.aborted && activeConversationIdRef.current === conversationId) {
                if (!reply.mapActions.some((action) => action.type === "markSite"))
                  clearAiSites();
                void executeMapAiActions(reply.mapActions, { onSelectAdminUnit });
              }

              if (canPersist) {
                void (async () => {
                  const canSave = beforeSaveAssistant ? await beforeSaveAssistant : true;
                  if (!canSave) return;
                  try {
                    await insertAiMessage({ conversationId, message: assistantMsg });
                    void queryClient.invalidateQueries({ queryKey: conversationsKey });
                  } catch {
                    setSyncError("Phản hồi đã hiển thị nhưng chưa lưu kịp vào lịch sử tài khoản.");
                  }
                })();
              }
            } else if (event.type === "error") {
              receivedFinal = true;
              appendMessageToCache({
                id: generateUuid(),
                role: "assistant",
                content: event.message,
                toolSteps: [...collectedSteps],
                error: true,
                createdAt: new Date().toISOString(),
              });
            }
          }
        }

        if (!receivedFinal && !controller.signal.aborted) {
          appendMessageToCache({
            id: generateUuid(),
            role: "assistant",
            content: "Kết nối bị ngắt trước khi nhận đủ kết quả từ WebGIS AI. Vui lòng thử lại.",
            toolSteps: [...collectedSteps],
            error: true,
            createdAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        if (controller.signal.aborted) {
          appendMessageToCache({
            id: generateUuid(),
            role: "assistant",
            content: "Đã dừng phân tích theo yêu cầu.",
            toolSteps: [...collectedSteps],
            error: true,
            createdAt: new Date().toISOString(),
          });
        } else {
          const message =
            err instanceof Error && err.message && !/fetch|network|json|syntax/i.test(err.message)
              ? err.message
              : "Không thể kết nối WebGIS AI lúc này. Vui lòng thử lại.";
          appendMessageToCache({
            id: generateUuid(),
            role: "assistant",
            content: message,
            error: true,
            createdAt: new Date().toISOString(),
          });
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setStreamingConversationId(null);
          setStatusText(null);
          setLiveSteps([]);
        }
      }
    },
    [canPersist, conversationsKey, onSelectAdminUnit, queryClient],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || streaming || !userId || !configured) return;

      setSyncError(null);
      const nowIso = new Date().toISOString();
      const userMsg: AiChatMessage = {
        id: generateUuid(),
        role: "user",
        content: text,
        createdAt: nowIso,
      };

      const isNewConversation = !activeConversationId;
      const targetConversationId = activeConversationId ?? generateUuid();

      const existingMessages = activeConversationId
        ? (queryClient.getQueryData<AiChatMessage[]>(["ai-messages", activeConversationId]) ?? messages)
        : [];

      const cleanedHistory = existingMessages.filter((item) => !item.error);
      const nextHistory = [...cleanedHistory, userMsg];

      queryClient.setQueryData<AiChatMessage[]>(["ai-messages", targetConversationId], nextHistory);

      if (isNewConversation) {
        const currentAdmin = useMapStore.getState().selectedAdminUnit;
        const optimisticConv: AiConversationSummary = {
          id: targetConversationId,
          title: deriveAiConversationTitle(text),
          isPinned: false,
          contextUnitId: currentAdmin && isUuid(currentAdmin.id) ? currentAdmin.id : null,
          contextUnitName: currentAdmin?.name ?? null,
          messageCount: 1,
          lastMessagePreview: stripMarkdownPreview(text),
          lastMessageAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
          sortConversations([optimisticConv, ...prev.filter((item) => item.id !== targetConversationId)]),
        );
        activeConversationIdRef.current = targetConversationId;
        writeStoredThreadChoice(userId, targetConversationId);
      } else {
        queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
          sortConversations(
            prev.map((conv) =>
              conv.id === targetConversationId
                ? {
                    ...conv,
                    messageCount: conv.messageCount + 1,
                    lastMessagePreview: stripMarkdownPreview(text),
                    lastMessageAt: nowIso,
                    updatedAt: nowIso,
                  }
                : conv,
            ),
          ),
        );
      }

      const persistUserPromise: Promise<boolean> = (async () => {
        try {
          if (isNewConversation) {
            const currentAdmin = useMapStore.getState().selectedAdminUnit;
            await createAiConversation({
              id: targetConversationId,
              userId,
              title: deriveAiConversationTitle(text),
              contextUnitId: currentAdmin?.id ?? null,
              contextUnitName: currentAdmin?.name ?? null,
            });
          }
          await insertAiMessage({ conversationId: targetConversationId, message: userMsg });
          return true;
        } catch {
          setSyncError("Chưa lưu được tin nhắn vào lịch sử tài khoản. Bạn vẫn có thể tiếp tục trò chuyện.");
          return false;
        }
      })();

      await runAssistantStream({
        conversationId: targetConversationId,
        historyForApi: nextHistory,
        beforeSaveAssistant: persistUserPromise,
      });
    },
    [
      activeConversationId,
      configured,
      conversationsKey,
      messages,
      queryClient,
      runAssistantStream,
      streaming,
      userId,
    ],
  );

  const retryLastTurn = useCallback(async () => {
    if (streaming || !activeConversationId || !userId || !configured) return;

    const current =
      queryClient.getQueryData<AiChatMessage[]>(["ai-messages", activeConversationId]) ?? messages;
    if (current.length === 0) return;

    const withoutTrailingErrors = [...current];
    while (
      withoutTrailingErrors.length > 0 &&
      withoutTrailingErrors[withoutTrailingErrors.length - 1]?.error
    ) {
      withoutTrailingErrors.pop();
    }

    const lastMsg = withoutTrailingErrors[withoutTrailingErrors.length - 1];
    if (!lastMsg || lastMsg.role !== "user") return;

    setSyncError(null);
    queryClient.setQueryData<AiChatMessage[]>(
      ["ai-messages", activeConversationId],
      withoutTrailingErrors,
    );

    await runAssistantStream({
      conversationId: activeConversationId,
      historyForApi: withoutTrailingErrors,
    });
  }, [activeConversationId, configured, messages, queryClient, runAssistantStream, streaming, userId]);

  const renameConversation = useCallback(
    async (conversationId: string, rawTitle: string): Promise<boolean> => {
      const clean = rawTitle.replace(/\s+/g, " ").trim();
      if (!clean || !canPersist) return false;

      const previous = queryClient.getQueryData<AiConversationSummary[]>(conversationsKey);
      queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
        prev.map((item) => (item.id === conversationId ? { ...item, title: clean.slice(0, 160) } : item)),
      );

      try {
        const updated = await updateAiConversation(conversationId, { title: clean });
        queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
          sortConversations(prev.map((item) => (item.id === conversationId ? updated : item))),
        );
        return true;
      } catch {
        if (previous) queryClient.setQueryData(conversationsKey, previous);
        setSyncError("Không thể đổi tên cuộc trò chuyện lúc này.");
        return false;
      }
    },
    [canPersist, conversationsKey, queryClient],
  );

  const togglePinConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      if (!canPersist) return;
      const previous = queryClient.getQueryData<AiConversationSummary[]>(conversationsKey);
      const target = (previous ?? conversations).find((item) => item.id === conversationId);
      if (!target) return;
      const nextPinned = !target.isPinned;

      queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
        sortConversations(
          prev.map((item) => (item.id === conversationId ? { ...item, isPinned: nextPinned } : item)),
        ),
      );

      try {
        const updated = await updateAiConversation(conversationId, { isPinned: nextPinned });
        queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, (prev = []) =>
          sortConversations(prev.map((item) => (item.id === conversationId ? updated : item))),
        );
      } catch {
        if (previous) queryClient.setQueryData(conversationsKey, previous);
        setSyncError("Không thể cập nhật trạng thái ghim lúc này.");
      }
    },
    [canPersist, conversations, conversationsKey, queryClient],
  );

  const removeConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      if (!canPersist) return;

      if (streamingConversationId === conversationId) {
        stop();
      }

      const previous = queryClient.getQueryData<AiConversationSummary[]>(conversationsKey);
      const remaining = (previous ?? conversations).filter((item) => item.id !== conversationId);

      queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, remaining);
      queryClient.removeQueries({ queryKey: ["ai-messages", conversationId] });

      if (activeConversationId === conversationId) {
        writeStoredThreadChoice(userId, NEW_THREAD_SENTINEL);
      }

      try {
        await deleteAiConversation(conversationId);
      } catch {
        if (previous) queryClient.setQueryData(conversationsKey, previous);
        setSyncError("Không thể xóa cuộc trò chuyện lúc này. Vui lòng thử lại.");
      }
    },
    [activeConversationId, canPersist, conversations, conversationsKey, queryClient, stop, streamingConversationId, userId],
  );

  const clearAllConversations = useCallback(async (): Promise<void> => {
    if (!canPersist || !userId) return;

    if (streaming) {
      stop();
    }

    const previous = queryClient.getQueryData<AiConversationSummary[]>(conversationsKey);
    queryClient.setQueryData<AiConversationSummary[]>(conversationsKey, []);
    queryClient.removeQueries({ queryKey: ["ai-messages"] });
    writeStoredThreadChoice(userId, NEW_THREAD_SENTINEL);

    try {
      await clearAllAiConversations(userId);
    } catch {
      if (previous) queryClient.setQueryData(conversationsKey, previous);
      setSyncError("Không thể xóa toàn bộ lịch sử lúc này. Vui lòng thử lại.");
    }
  }, [canPersist, conversationsKey, queryClient, stop, streaming, userId]);

  return {
    conversations,
    conversationsLoading: canPersist && conversationsQuery.isPending,
    conversationsError: canPersist && conversationsQuery.isError,
    refetchConversations: () => void conversationsQuery.refetch(),
    activeConversationId,
    activeConversation,
    messages,
    messagesLoading: Boolean(canPersist && activeConversationId && messagesQuery.isPending),
    messagesError: Boolean(canPersist && activeConversationId && messagesQuery.isError),
    refetchMessages: () => void messagesQuery.refetch(),
    readyForPendingPrompt,
    streaming,
    streamingConversationId,
    isStreamingActiveThread,
    statusText,
    liveSteps,
    syncError,
    clearSyncError,
    sendMessage,
    retryLastTurn,
    stop,
    startNewConversation,
    selectConversation,
    renameConversation,
    togglePinConversation,
    removeConversation,
    clearAllConversations,
    replayActions,
  };
}
