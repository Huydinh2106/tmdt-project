"use client";

import { useCallback, useRef, useState } from "react";
import type { SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { executeMapAiActions } from "./map-action-executor";
import type {
  AiChatMessage,
  AiStreamEvent,
  AiToolStep,
  AiWorkspaceContext,
  MapAiAction,
} from "./types";

let messageCounter = 0;
function nextMessageId(): string {
  messageCounter += 1;
  return `ai-msg-${Date.now()}-${messageCounter}`;
}

function buildWorkspaceContext(): AiWorkspaceContext {
  const mapState = useMapStore.getState();
  const filterState = useFilterStore.getState();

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
    poiFilter: filterState.poi,
    h3Filter: {
      periodStart: filterState.h3.periodStart,
      resolution: filterState.h3.resolution,
      metric: filterState.h3.metric,
    },
    bufferZone: mapState.bufferZone,
  };
}

export function useAiChat(onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void) {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<AiToolStep[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setStatusText(null);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setStreaming(false);
    setStatusText(null);
    setLiveSteps([]);
  }, []);

  const replayActions = useCallback(
    async (actions: MapAiAction[]) => {
      await executeMapAiActions(actions, { onSelectAdminUnit });
    },
    [onSelectAdminUnit],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || streaming) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const userMsg: AiChatMessage = {
        id: nextMessageId(),
        role: "user",
        content: text,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setStreaming(true);
      setStatusText("WebGIS AI đang tiếp nhận câu hỏi…");
      setLiveSteps([]);

      const collectedSteps: AiToolStep[] = [];
      let receivedFinal = false;

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextHistory
              .filter((msg) => !msg.error)
              .slice(-8)
              .map(({ role, content }) => ({ role, content })),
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
            // Keep default Vietnamese error message.
          }
          setMessages((prev) => [
            ...prev,
            { id: nextMessageId(), role: "assistant", content: errMsg, error: true },
          ]);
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
              setStatusText(event.label + "…");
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
              setMessages((prev) => [
                ...prev,
                {
                  id: nextMessageId(),
                  role: "assistant",
                  content: reply.answerMarkdown,
                  citations: reply.citations,
                  mapActions: reply.mapActions,
                  suggestedFollowUps: reply.suggestedFollowUps,
                  toolSteps: [...collectedSteps],
                },
              ]);
              if (reply.mapActions.length > 0) {
                void executeMapAiActions(reply.mapActions, { onSelectAdminUnit });
              }
            } else if (event.type === "error") {
              receivedFinal = true;
              setMessages((prev) => [
                ...prev,
                {
                  id: nextMessageId(),
                  role: "assistant",
                  content: event.message,
                  toolSteps: [...collectedSteps],
                  error: true,
                },
              ]);
            }
          }
        }

        if (!receivedFinal && !controller.signal.aborted) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextMessageId(),
              role: "assistant",
              content: "Kết nối bị ngắt trước khi nhận đủ kết quả từ WebGIS AI. Vui lòng thử lại.",
              toolSteps: [...collectedSteps],
              error: true,
            },
          ]);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          setMessages((prev) => [
            ...prev,
            {
              id: nextMessageId(),
              role: "assistant",
              content: "Đã dừng phân tích theo yêu cầu.",
              toolSteps: [...collectedSteps],
              error: true,
            },
          ]);
        } else {
          const message =
            err instanceof Error && err.message && !/fetch|network|json|syntax/i.test(err.message)
              ? err.message
              : "Không thể kết nối WebGIS AI lúc này. Vui lòng thử lại.";
          setMessages((prev) => [
            ...prev,
            { id: nextMessageId(), role: "assistant", content: message, error: true },
          ]);
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setStreaming(false);
        setStatusText(null);
        setLiveSteps([]);
      }
    },
    [messages, onSelectAdminUnit, streaming],
  );

  return {
    messages,
    streaming,
    statusText,
    liveSteps,
    sendMessage,
    stop,
    reset,
    replayActions,
  };
}
