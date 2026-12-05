"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  FocusIcon,
  LoginIcon,
  ResetIcon,
  SendIcon,
  SpinnerIcon,
  StopIcon,
  WebgisAiIcon,
} from "@/components/icons";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { useAiChat } from "./use-ai-chat";

function renderInlineMarkdown(line: string): ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function SimpleMarkdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).filter((block) => block.trim().length > 0);
  return (
    <div className="gis-ai-markdown">
      {blocks.map((block, blockIndex) => {
        const lines = block.split("\n").map((line) => line.trimEnd());
        const isBulletList = lines.every((line) => /^[-•*]\s+/.test(line.trim()));
        const isOrderedList = lines.every((line) => /^\d+\.\s+/.test(line.trim()));

        if (isBulletList) {
          return (
            <ul key={blockIndex}>
              {lines.map((line, i) => (
                <li key={i}>{renderInlineMarkdown(line.trim().replace(/^[-•*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        if (isOrderedList) {
          return (
            <ol key={blockIndex}>
              {lines.map((line, i) => (
                <li key={i}>{renderInlineMarkdown(line.trim().replace(/^\d+\.\s+/, ""))}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={blockIndex}>
            {lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {renderInlineMarkdown(line)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export function AiPanel({
  userId,
  configured,
  selectedAdminUnit,
  onSelectAdminUnit,
}: FeaturePanelProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const aiPendingPrompt = useMapStore((state) => state.aiPendingPrompt);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);

  const { messages, streaming, statusText, liveSteps, sendMessage, stop, reset, replayActions } =
    useAiChat(onSelectAdminUnit);

  useEffect(() => {
    if (!aiPendingPrompt || !userId || !configured || streaming) return;
    const promptToRun = aiPendingPrompt;
    setAiPendingPrompt(null);
    void sendMessage(promptToRun);
  }, [aiPendingPrompt, configured, sendMessage, setAiPendingPrompt, streaming, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, liveSteps.length, statusText]);

  const starterPrompts = useMemo(() => {
    if (selectedAdminUnit) {
      return [
        `Tóm tắt thị trường và dân số của ${selectedAdminUnit.name}`,
        `Thống kê các nhóm điểm quan tâm (POI) tại ${selectedAdminUnit.name}`,
        selectedAdminUnit.level === "province"
          ? `Tìm 3 phường/xã tiềm năng dân đông, thu nhập cao ở ${selectedAdminUnit.name}`
          : `Phân tích bán kính 2 km quanh trung tâm ${selectedAdminUnit.name}`,
      ];
    }
    return [
      "Tổng quan dữ liệu thị trường và top nhóm POI hiện có",
      "Xếp hạng 5 tỉnh/thành phố có dân số và thu nhập cao nhất",
      "Phân tích bán kính 2 km quanh trung tâm Hà Nội (105.8542, 21.0285)",
      "Tìm các khu vực tiềm năng (dân đông, ít đối thủ) ở TP. Hồ Chí Minh",
    ];
  }, [selectedAdminUnit]);

  const latestAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const candidate = messages[i];
      if (candidate && candidate.role === "assistant" && !candidate.error) {
        return candidate.id;
      }
    }
    return null;
  }, [messages]);

  if (!configured) {
    return (
      <div className="gis-module-content">
        <div className="gis-empty">
          <WebgisAiIcon size={34} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối. WebGIS AI tạm thời chưa khả dụng.</p>
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="gis-module-content">
        <div className="gis-empty">
          <WebgisAiIcon size={36} />
          <p>
            Đăng nhập để trò chuyện cùng <strong>WebGIS AI</strong> — tự động tra cứu dân số, phân tích bán kính thị
            trường và điều khiển bản đồ trực quan.
          </p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  function handleSubmit() {
    const clean = draft.trim();
    if (!clean || streaming) return;
    setDraft("");
    void sendMessage(clean);
  }

  return (
    <div className="gis-ai-panel">
      {selectedAdminUnit && (
        <div className="gis-ai-context-bar" title={`Đang chọn địa bàn: ${selectedAdminUnit.name}`}>
          <AdminBoundaryIcon size={13} />
          <span>Ngữ cảnh:</span>
          <strong>{selectedAdminUnit.name}</strong>
        </div>
      )}

      <div className="gis-ai-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="gis-ai-welcome">
            <div className="gis-ai-hero">
              <span className="gis-ai-hero-mark" aria-hidden="true">
                <WebgisAiIcon size={44} />
              </span>
              <h3>WebGIS AI</h3>
              <p>
                Trợ lý phân tích thị trường &amp; bản đồ. Đặt câu hỏi bằng tiếng Việt để tra cứu số liệu và đồng bộ trực
                tiếp trên bản đồ.
              </p>
            </div>

            <div className="gis-ai-starters-group">
              <span className="gis-ai-eyebrow">Gợi ý nhanh</span>
              <div className="gis-ai-starters">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="gis-ai-starter-btn"
                    disabled={streaming}
                    onClick={() => void sendMessage(prompt)}
                  >
                    <span>{prompt}</span>
                    <ChevronRightIcon size={14} className="gis-ai-starter-arrow" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="gis-ai-turn" data-role="user">
                  <div className="gis-ai-bubble" data-role="user">
                    <p>{msg.content}</p>
                  </div>
                </div>
              );
            }

            const showFollowUps =
              !streaming &&
              msg.id === latestAssistantId &&
              msg.suggestedFollowUps &&
              msg.suggestedFollowUps.length > 0;

            return (
              <div key={msg.id} className="gis-ai-turn" data-role="assistant">
                <div className="gis-ai-sender">
                  <WebgisAiIcon size={18} className="gis-ai-avatar-mark" />
                  <span>WebGIS AI</span>
                </div>

                <article className="gis-ai-bubble" data-role="assistant" data-error={Boolean(msg.error)}>
                  {msg.toolSteps && msg.toolSteps.length > 0 && (
                    <details className="gis-ai-steps">
                      <summary>Đã kiểm tra {msg.toolSteps.length} nguồn dữ liệu</summary>
                      <ul>
                        {msg.toolSteps.map((step) => (
                          <li key={step.id} data-status={step.status}>
                            {step.status === "error" ? <AlertIcon size={12} /> : <CheckIcon size={12} />}
                            <span>{step.label}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <SimpleMarkdown content={msg.content} />

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="gis-ai-citations">
                      {msg.citations.map((cite, idx) => (
                        <span key={`${cite.label}-${idx}`} className="gis-ai-cite-chip">
                          {cite.label} · {cite.source}
                          {cite.period ? ` (${cite.period})` : ""}
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.mapActions && msg.mapActions.length > 0 && (
                    <div className="gis-ai-action-row">
                      <button
                        type="button"
                        className="gis-inline-chip"
                        onClick={() => void replayActions(msg.mapActions!)}
                      >
                        <FocusIcon size={12} /> Áp dụng lại trên bản đồ
                      </button>
                    </div>
                  )}
                </article>

                {showFollowUps && (
                  <div className="gis-ai-followups">
                    {msg.suggestedFollowUps!.map((followUp) => (
                      <button
                        key={followUp}
                        type="button"
                        className="gis-ai-followup-btn"
                        onClick={() => void sendMessage(followUp)}
                      >
                        <span>{followUp}</span>
                        <ArrowRightIcon size={12} className="gis-ai-followup-arrow" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        {streaming && (
          <div className="gis-ai-turn" data-role="assistant">
            <div className="gis-ai-sender">
              <WebgisAiIcon size={18} className="gis-ai-avatar-mark" />
              <span>WebGIS AI</span>
            </div>
            <div className="gis-ai-streaming" role="status">
              <div className="gis-ai-streaming-head">
                <SpinnerIcon size={14} className="gis-spin" />
                <span>{statusText ?? "WebGIS AI đang phân tích…"}</span>
              </div>
              {liveSteps.length > 0 && (
                <ul className="gis-ai-live-steps">
                  {liveSteps.map((step) => (
                    <li key={step.id} data-status={step.status}>
                      {step.status === "running" ? (
                        <SpinnerIcon size={12} className="gis-spin" />
                      ) : step.status === "error" ? (
                        <AlertIcon size={12} />
                      ) : (
                        <CheckIcon size={12} />
                      )}
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="gis-ai-composer"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <div className="gis-ai-composer-box">
          {messages.length > 0 && !streaming && (
            <button
              type="button"
              className="gis-icon gis-ai-reset-btn"
              title="Cuộc trò chuyện mới"
              aria-label="Cuộc trò chuyện mới"
              onClick={reset}
            >
              <ResetIcon size={14} />
            </button>
          )}
          <textarea
            name="ai-prompt"
            rows={2}
            maxLength={1200}
            placeholder="Hỏi WebGIS AI về địa bàn, dân số, POI…"
            value={draft}
            disabled={streaming}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSubmit();
              }
            }}
          />
          {streaming ? (
            <button
              type="button"
              className="gis-icon gis-ai-stop-btn"
              title="Dừng phân tích"
              aria-label="Dừng phân tích"
              onClick={stop}
            >
              <StopIcon size={15} />
            </button>
          ) : (
            <button
              type="submit"
              className="gis-icon gis-ai-send-btn"
              disabled={!draft.trim()}
              title="Gửi câu hỏi"
              aria-label="Gửi câu hỏi"
            >
              <SendIcon size={15} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
