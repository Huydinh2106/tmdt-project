"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ChartBarIcon,
  ChartDonutIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  FocusIcon,
  HistoryIcon,
  LoginIcon,
  MessagePlusIcon,
  PinFilledIcon,
  PinIcon,
  RefreshIcon,
  ShrinkWidthIcon,
  SpinnerIcon,
  StopIcon,
  SwapIcon,
  TrendingUpIcon,
  WebgisAiIcon,
  WifiOffIcon,
  type AppIconComponent,
} from "@/components/icons";
import { useAdminExplorerStore } from "@/features/admin-units/store";
import {
  adminFocusMaxZoom,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { AiHistoryDrawer, formatConversationTimeVi } from "./ai-history-drawer";
import { AiMarkdown } from "./ai-markdown";
import { AiVisualsList, type VisualMapAction } from "./ai-visuals";
import { withSiteLabels, type AiVisualTone } from "./types";
import { useAiChat } from "./use-ai-chat";
import "./ai-assistant.css";

type StarterItem = {
  prompt: string;
  icon: AppIconComponent;
  tone: AiVisualTone;
};

export type AiPanelProps = FeaturePanelProps & {
  isActiveTab?: boolean;
  isWide?: boolean;
  onToggleWide?: () => void;
  onMobileClose?: () => void;
  onStreamingChange?: (streaming: boolean) => void;
};

const COMPACT_RADIUS_FMT = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function formatAiBufferTag(radiusMeters: number, radiiMeters?: number[]): string {
  const fmt = (m: number) =>
    m >= 1000 ? `${COMPACT_RADIUS_FMT.format(m / 1000)} km` : `${Math.round(m)} m`;
  if (radiiMeters && radiiMeters.length >= 2) {
    const sorted = [...radiiMeters].sort((a, b) => a - b);
    return `Đa vành ${fmt(sorted[0]!)} – ${fmt(sorted[sorted.length - 1]!)}`;
  }
  return `Bán kính ${fmt(radiusMeters)}`;
}

export function AiPanel({
  userId,
  configured,
  selectedAdminUnit,
  onSelectAdminUnit,
  isActiveTab = true,
  isWide = false,
  onToggleWide,
  onMobileClose,
  onStreamingChange,
}: AiPanelProps) {
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const messagesViewportRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);

  const aiPendingPrompt = useMapStore((state) => state.aiPendingPrompt);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);
  const bufferZone = useMapStore((state) => state.bufferZone);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const compareUnits = useAdminExplorerStore((state) => state.compareUnits);

  const {
    conversations,
    conversationsLoading,
    conversationsError,
    refetchConversations,
    activeConversationId,
    activeConversation,
    messages,
    messagesLoading,
    messagesError,
    refetchMessages,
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
  } = useAiChat({
    userId,
    configured,
    onSelectAdminUnit,
  });

  const headingId = isActiveTab ? "left-panel-heading" : undefined;

  useEffect(() => {
    onStreamingChange?.(streaming);
  }, [onStreamingChange, streaming]);

  const resizeComposer = useCallback((element: HTMLTextAreaElement | null) => {
    if (!element) return;
    element.style.height = "0px";
    const nextHeight = Math.min(132, Math.max(24, element.scrollHeight));
    element.style.height = `${nextHeight}px`;
  }, []);

  useEffect(() => {
    resizeComposer(composerRef.current);
  }, [draft, resizeComposer]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleVisualMapAction = useCallback(
    (action: VisualMapAction) => {
      if (action.type === "flyToPoint") {
        if (window.matchMedia("(max-width: 990px)").matches) onMobileClose?.();
        void replayActions([action], { at: [action.lng, action.lat], label: action.label, rowId: action.rowId });
      } else {
        void replayActions([action]);
      }
    },
    [onMobileClose, replayActions],
  );

  const scrollToLatest = useCallback((behavior: ScrollBehavior = "smooth") => {
    stickToBottomRef.current = true;
    setShowScrollBottom(false);
    endRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const el = messagesViewportRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    stickToBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && messages.length > 0);
  }, [messages.length]);

  useEffect(() => {
    if (!aiPendingPrompt || !userId || !configured || streaming || !readyForPendingPrompt) return;
    const promptToRun = aiPendingPrompt;
    setAiPendingPrompt(null);
    stickToBottomRef.current = true;
    queueMicrotask(() => setHistoryOpen(false));
    void sendMessage(promptToRun);
  }, [
    aiPendingPrompt,
    configured,
    readyForPendingPrompt,
    sendMessage,
    setAiPendingPrompt,
    streaming,
    userId,
  ]);

  useEffect(() => {
    if (historyOpen) return;
    if (stickToBottomRef.current) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [historyOpen, messages.length, liveSteps.length, statusText]);

  useEffect(() => {
    stickToBottomRef.current = true;
    queueMicrotask(() => setShowScrollBottom(false));
  }, [activeConversationId]);

  useEffect(() => {
    if (!historyOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        setHistoryOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyOpen]);

  const starterItems = useMemo<StarterItem[]>(() => {
    const bufferItem: StarterItem | null = bufferZone
      ? {
          prompt:
            bufferZone.radiiMeters && bufferZone.radiiMeters.length >= 2
              ? `So sánh dân số, thu nhập ước lượng và mật độ đối thủ qua các vành đai ${bufferZone.radiiMeters.map((r) => (r >= 1000 ? `${r / 1000} km` : `${r} m`)).join(", ")} quanh ${bufferZone.label ?? "điểm khảo sát"} (${bufferZone.lng.toFixed(5)}, ${bufferZone.lat.toFixed(5)})`
              : `Đánh giá dân số, thu nhập ước lượng và mật độ điểm bán trong bán kính ${bufferZone.radiusMeters >= 1000 ? `${COMPACT_RADIUS_FMT.format(bufferZone.radiusMeters / 1000)} km` : `${Math.round(bufferZone.radiusMeters)} m`} quanh ${bufferZone.label ?? "điểm khảo sát"} (${bufferZone.lng.toFixed(5)}, ${bufferZone.lat.toFixed(5)})`,
          icon: FocusIcon,
          tone: "coral",
        }
      : null;

    const compareItem: StarterItem | null =
      compareUnits.length >= 2
        ? {
            prompt: `So sánh biểu đồ và bảng số liệu thị trường giữa ${compareUnits.map((u) => u.name).join(" và ")}`,
            icon: SwapIcon,
            tone: "blue",
          }
        : null;

    if (selectedAdminUnit) {
      const base: StarterItem[] = [
        {
          prompt: `Tóm tắt chỉ số thị trường và xu hướng dân số của ${selectedAdminUnit.name}`,
          icon: TrendingUpIcon,
          tone: "accent",
        },
        {
          prompt: `Vẽ biểu đồ cơ cấu các nhóm điểm quan tâm (POI) tại ${selectedAdminUnit.name}`,
          icon: ChartDonutIcon,
          tone: "amber",
        },
        selectedAdminUnit.level === "province"
          ? {
              prompt: `Xếp hạng và so sánh 5 phường/xã tiềm năng dân đông, ít đối thủ ở ${selectedAdminUnit.name}`,
              icon: ChartBarIcon,
              tone: "blue",
            }
          : {
              prompt: `Phân tích bán kính 1 km và 3 km quanh trung tâm ${selectedAdminUnit.name}`,
              icon: FocusIcon,
              tone: "coral",
            },
      ];
      const prefix = [bufferItem, compareItem].filter((item): item is StarterItem => item !== null);
      return [...prefix, ...base].slice(0, 4);
    }

    const defaults: StarterItem[] = [
      {
        prompt: "Tổng quan dữ liệu thị trường và biểu đồ top nhóm POI hiện có",
        icon: TrendingUpIcon,
        tone: "accent",
      },
      {
        prompt: "Xếp hạng 5 phường, xã đông dân nhất Hà Nội và so sánh thu nhập",
        icon: ChartBarIcon,
        tone: "blue",
      },
      {
        prompt: "So sánh đa vành đai 500 m, 1 km, 3 km quanh Hồ Hoàn Kiếm (105.8525, 21.0285)",
        icon: FocusIcon,
        tone: "coral",
      },
      {
        prompt: "So sánh các khu vực tiềm năng (dân đông, ít đối thủ) ở Hà Nội",
        icon: ChartDonutIcon,
        tone: "amber",
      },
    ];
    const prefix = [bufferItem, compareItem].filter((item): item is StarterItem => item !== null);
    return [...prefix, ...defaults].slice(0, 4);
  }, [bufferZone, compareUnits, selectedAdminUnit]);

  const recentConversations = useMemo(
    () => conversations.slice(0, 2),
    [conversations],
  );

  const latestAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const candidate = messages[i];
      if (candidate && candidate.role === "assistant" && !candidate.error) {
        return candidate.id;
      }
    }
    return null;
  }, [messages]);

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const canRetryUnansweredUserTurn =
    !streaming && Boolean(lastMessage && lastMessage.role === "user");

  const handleCopyMessage = useCallback(async (messageId: string, text: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((current) => (current === messageId ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard restriction
    }
  }, []);

  const renderWindowControls = () => (
    <>
      {onToggleWide && (
        <button
          type="button"
          className="gis-ai-ghost-btn gis-panel-toggle gis-ai-width-toggle"
          aria-pressed={isWide}
          data-active={isWide}
          title={isWide ? "Thu hẹp khung chat" : "Mở rộng khung chat theo chiều ngang"}
          aria-label={isWide ? "Thu hẹp khung chat" : "Mở rộng khung chat theo chiều ngang"}
          onClick={onToggleWide}
        >
          {isWide ? <ShrinkWidthIcon size={15} /> : <SwapIcon size={15} />}
        </button>
      )}
      {onMobileClose && (
        <button
          type="button"
          className="gis-ai-ghost-btn gis-mobile-close"
          title="Đóng bảng và quay lại bản đồ"
          aria-label="Đóng bảng và quay lại bản đồ"
          onClick={onMobileClose}
        >
          <CloseIcon size={15} />
        </button>
      )}
    </>
  );

  if (!configured) {
    return (
      <div className="gis-ai-panel">
        <header className="gis-ai-topbar">
          <div className="gis-ai-brand-static">
            <WebgisAiIcon size={18} className="gis-ai-brand-emblem" />
            <h2 id={headingId} className="gis-ai-topbar-title">
              WebGIS AI
            </h2>
          </div>
          <div className="gis-ai-topbar-actions">{renderWindowControls()}</div>
        </header>
        <div className="gis-ai-state-canvas">
          <div className="gis-ai-state-card">
            <div className="gis-ai-hero-orb" data-muted="true" aria-hidden="true">
              <WifiOffIcon size={22} />
            </div>
            <h3>Chưa kết nối dịch vụ dữ liệu</h3>
            <p>WebGIS AI tạm thời chưa khả dụng do thiếu cấu hình kết nối máy chủ dữ liệu.</p>
          </div>
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="gis-ai-panel">
        <header className="gis-ai-topbar">
          <div className="gis-ai-brand-static">
            <WebgisAiIcon size={18} className="gis-ai-brand-emblem" />
            <h2 id={headingId} className="gis-ai-topbar-title">
              WebGIS AI
            </h2>
          </div>
          <div className="gis-ai-topbar-actions">{renderWindowControls()}</div>
        </header>
        <div className="gis-ai-state-canvas">
          <div className="gis-ai-state-card">
            <div className="gis-ai-hero-orb" aria-hidden="true">
              <WebgisAiIcon size={28} />
            </div>
            <h3>Trợ lý phân tích không gian</h3>
            <p>
              Đăng nhập để tra cứu dân số, trực quan hóa biểu đồ POI, khoanh vùng đệm trên bản đồ và lưu lại lịch sử
              phân tích theo tài khoản.
            </p>
            <Link href="/login" className="gis-ai-auth-cta">
              <LoginIcon size={15} />
              <span>Đăng nhập để bắt đầu</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function handleSubmit() {
    const clean = draft.trim();
    if (!clean || streaming) return;
    setDraft("");
    setHistoryOpen(false);
    stickToBottomRef.current = true;
    void sendMessage(clean);
  }

  function handleStartNew() {
    startNewConversation();
    setHistoryOpen(false);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  const headerTitle = historyOpen
    ? "Lịch sử trò chuyện"
    : activeConversation
      ? activeConversation.title
      : activeConversationId && conversationsLoading
        ? "Đang tải…"
        : "WebGIS AI";

  const isSavedThreadView = !historyOpen && Boolean(activeConversation);

  const isBackgroundStreaming =
    streamingConversationId !== null && streamingConversationId !== activeConversationId;

  const hasComposerContext =
    Boolean(selectedAdminUnit) || compareUnits.length >= 2 || Boolean(bufferZone);

  return (
    <div className="gis-ai-panel">
      <header className="gis-ai-topbar">
        <button
          type="button"
          className="gis-ai-thread-switcher"
          aria-expanded={historyOpen}
          data-open={historyOpen}
          title={
            historyOpen
              ? "Quay lại khung trò chuyện"
              : activeConversation
                ? `${activeConversation.title} · Bấm để chuyển hội thoại`
                : "Lịch sử hội thoại WebGIS AI"
          }
          onClick={() => setHistoryOpen((open) => !open)}
        >
          <WebgisAiIcon size={18} className="gis-ai-brand-emblem" />
          <span className="gis-ai-topbar-titles">
            {isSavedThreadView && <small className="gis-ai-topbar-kicker">WebGIS AI</small>}
            <h2 id={headingId} className="gis-ai-topbar-title">
              {headerTitle}
            </h2>
          </span>
          <ChevronDownIcon
            size={13}
            className="gis-ai-topbar-caret"
            data-open={historyOpen}
          />
        </button>

        <div className="gis-ai-topbar-actions">
          {activeConversation && !historyOpen && (
            <button
              type="button"
              className="gis-ai-ghost-btn"
              data-active={activeConversation.isPinned}
              title={activeConversation.isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim cuộc trò chuyện này"}
              aria-label={activeConversation.isPinned ? "Bỏ ghim cuộc trò chuyện" : "Ghim cuộc trò chuyện này"}
              onClick={() => void togglePinConversation(activeConversation.id)}
            >
              {activeConversation.isPinned ? <PinFilledIcon size={14} /> : <PinIcon size={14} />}
            </button>
          )}
          <button
            type="button"
            className="gis-ai-ghost-btn"
            aria-pressed={historyOpen}
            data-active={historyOpen}
            title={
              historyOpen
                ? "Đóng danh sách lịch sử"
                : conversations.length > 0
                  ? `Lịch sử trò chuyện (${conversations.length})`
                  : "Lịch sử trò chuyện"
            }
            aria-label="Lịch sử trò chuyện"
            onClick={() => setHistoryOpen((open) => !open)}
          >
            <HistoryIcon size={15} />
          </button>
          <button
            type="button"
            className="gis-ai-ghost-btn"
            disabled={!activeConversationId && !historyOpen && messages.length === 0}
            title="Cuộc trò chuyện mới"
            aria-label="Cuộc trò chuyện mới"
            onClick={handleStartNew}
          >
            <MessagePlusIcon size={15} />
          </button>
          {renderWindowControls()}
        </div>
      </header>

      {isBackgroundStreaming && (
        <div className="gis-ai-bg-stream-bar" role="status">
          <SpinnerIcon size={13} className="gis-spin" />
          <span>Đang phân tích ở phiên khác</span>
          <button
            type="button"
            className="gis-text-button"
            onClick={() => {
              selectConversation(streamingConversationId);
              setHistoryOpen(false);
            }}
          >
            Mở xem
          </button>
          <button type="button" className="gis-text-button" onClick={stop}>
            Dừng
          </button>
        </div>
      )}

      {syncError && (
        <div className="gis-ai-sync-banner" role="status">
          <AlertIcon size={13} />
          <span>{syncError}</span>
          <button
            type="button"
            className="gis-icon gis-ai-sync-dismiss"
            title="Đóng thông báo"
            aria-label="Đóng thông báo"
            onClick={clearSyncError}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {historyOpen ? (
        <AiHistoryDrawer
          conversations={conversations}
          loading={conversationsLoading}
          error={conversationsError}
          activeConversationId={activeConversationId}
          streamingConversationId={streamingConversationId}
          onSelectConversation={selectConversation}
          onStartNewConversation={startNewConversation}
          onRenameConversation={renameConversation}
          onTogglePinConversation={togglePinConversation}
          onDeleteConversation={removeConversation}
          onClearAllConversations={clearAllConversations}
          onRetryLoad={refetchConversations}
          onClose={() => setHistoryOpen(false)}
        />
      ) : (
        <>
          <div className="gis-ai-canvas-wrap">
            <div
              ref={messagesViewportRef}
              className="gis-ai-messages"
              aria-live="polite"
              onScroll={handleMessagesScroll}
            >
              {(messagesLoading || (conversationsLoading && !activeConversationId)) && messages.length === 0 ? (
                <div role="status" aria-label="Đang tải nội dung cuộc trò chuyện" className="gis-ai-msg-skeleton">
                  <div className="gis-skeleton gis-ai-skel-user" />
                  <div className="gis-skeleton gis-ai-skel-assistant" />
                </div>
              ) : messagesError && messages.length === 0 ? (
                <div role="alert" className="gis-layer-alert">
                  <span>Không thể tải nội dung cuộc trò chuyện đã lưu.</span>
                  <button type="button" className="gis-text-button" onClick={refetchMessages}>
                    Thử lại
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="gis-ai-welcome">
                  <div className="gis-ai-hero">
                    <div className="gis-ai-hero-orb" aria-hidden="true">
                      <WebgisAiIcon size={28} />
                    </div>
                    <div className="gis-ai-hero-copy">
                      <h3>
                        {selectedAdminUnit
                          ? `Khám phá ${selectedAdminUnit.name}`
                          : "Trợ lý phân tích thị trường"}
                      </h3>
                      <p>
                        {selectedAdminUnit
                          ? "Tra cứu nhân khẩu học, cơ cấu POI, vùng đệm và đồng bộ trực quan ngay trên địa bàn đang chọn."
                          : "Đặt câu hỏi bằng tiếng Việt để tra cứu số liệu thực, dựng biểu đồ và điều khiển bản đồ trực tiếp."}
                      </p>
                    </div>
                  </div>

                  <div className="gis-ai-starters-group">
                    <span className="gis-ai-eyebrow">Gợi ý khám phá</span>
                    <div className="gis-ai-starters">
                      {starterItems.map(({ prompt, icon: PromptIcon, tone }) => (
                        <button
                          key={prompt}
                          type="button"
                          className="gis-ai-starter-btn"
                          disabled={streaming}
                          onClick={() => {
                            stickToBottomRef.current = true;
                            void sendMessage(prompt);
                          }}
                        >
                          <span className="gis-ai-starter-icon" data-tone={tone} aria-hidden="true">
                            <PromptIcon size={14} />
                          </span>
                          <span className="gis-ai-starter-label">{prompt}</span>
                          <ArrowRightIcon size={13} className="gis-ai-starter-arrow" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {recentConversations.length > 0 && (
                    <div className="gis-ai-recent-group">
                      <div className="gis-ai-group-header">
                        <span className="gis-ai-eyebrow">Tiếp tục gần đây</span>
                        <button
                          type="button"
                          className="gis-text-button gis-ai-view-all-btn"
                          onClick={() => setHistoryOpen(true)}
                        >
                          Xem tất cả ({conversations.length})
                        </button>
                      </div>
                      <div className="gis-ai-recent-list">
                        {recentConversations.map((conv) => (
                          <button
                            key={conv.id}
                            type="button"
                            className="gis-ai-recent-card"
                            onClick={() => selectConversation(conv.id)}
                          >
                            <div className="gis-ai-recent-main">
                              <span className="gis-ai-recent-title">
                                {conv.isPinned && <PinFilledIcon size={11} className="gis-ai-pin-mark" />}
                                <span>{conv.title}</span>
                              </span>
                              <small>
                                {formatConversationTimeVi(conv.lastMessageAt)}
                                {conv.messageCount > 0 ? ` · ${conv.messageCount} tin` : ""}
                                {conv.contextUnitName ? ` · ${conv.contextUnitName}` : ""}
                              </small>
                            </div>
                            <ChevronRightIcon size={13} className="gis-ai-starter-arrow" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                messages.map((msg, index) => {
                  const isLastMessage = index === messages.length - 1;

                  if (msg.role === "user") {
                    return (
                      <div key={msg.id} className="gis-ai-turn" data-role="user">
                        <div className="gis-ai-user-bubble">
                          <p>{msg.content}</p>
                        </div>
                        {isLastMessage && canRetryUnansweredUserTurn && (
                          <button
                            type="button"
                            className="gis-ai-micro-btn gis-ai-retry-chip"
                            onClick={() => void retryLastTurn()}
                          >
                            <RefreshIcon size={12} />
                            <span>Gửi lại</span>
                          </button>
                        )}
                      </div>
                    );
                  }

                  const showFollowUps =
                    !streaming &&
                    msg.id === latestAssistantId &&
                    msg.suggestedFollowUps &&
                    msg.suggestedFollowUps.length > 0;

                  const kpiVisuals = msg.visuals?.filter((v) => v.type === "kpi_grid") ?? [];
                  const dataVisuals = withSiteLabels(msg.visuals?.filter((v) => v.type !== "kpi_grid") ?? [], msg.mapActions);
                  const hasSteps = Boolean(msg.toolSteps && msg.toolSteps.length > 0);
                  const hasMapActions = Boolean(msg.mapActions && msg.mapActions.length > 0);
                  const isCopied = copiedId === msg.id;

                  return (
                    <div key={msg.id} className="gis-ai-turn" data-role="assistant">
                      <div className="gis-ai-assistant-head">
                        <span className="gis-ai-assistant-badge" aria-hidden="true">
                          <WebgisAiIcon size={14} />
                        </span>
                        <span className="gis-ai-sender-name">WebGIS AI</span>
                      </div>

                      {hasSteps && (
                        <details className="gis-ai-steps-pill">
                          <summary>
                            <CheckIcon size={11} className="gis-ai-steps-check" />
                            <span>Đã tra cứu {msg.toolSteps!.length} nguồn dữ liệu</span>
                            <ChevronDownIcon size={11} className="gis-ai-steps-chevron" />
                          </summary>
                          <ul className="gis-ai-steps-timeline">
                            {msg.toolSteps!.map((step) => (
                              <li key={step.id} data-status={step.status}>
                                {step.status === "error" ? <AlertIcon size={11} /> : <CheckIcon size={11} />}
                                <span>{step.label}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      <article className="gis-ai-assistant-body" data-error={Boolean(msg.error)}>
                        {kpiVisuals.length > 0 && (
                          <AiVisualsList visuals={kpiVisuals} onTriggerMapAction={handleVisualMapAction} />
                        )}

                        <AiMarkdown content={msg.content} />

                        {dataVisuals.length > 0 && (
                          <AiVisualsList visuals={dataVisuals} onTriggerMapAction={handleVisualMapAction} />
                        )}
                      </article>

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

                      {(!msg.error || hasMapActions || (msg.error && isLastMessage && !streaming)) && (
                        <div className="gis-ai-turn-toolbar">
                          {!msg.error && (
                            <button
                              type="button"
                              className="gis-ai-micro-btn"
                              data-active={isCopied}
                              title="Sao chép nội dung phân tích"
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            >
                              {isCopied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                              <span>{isCopied ? "Đã chép" : "Sao chép"}</span>
                            </button>
                          )}
                          {hasMapActions && (
                            <button
                              type="button"
                              className="gis-ai-micro-btn"
                              data-accent="true"
                              onClick={() => void replayActions(msg.mapActions!)}
                            >
                              <FocusIcon size={12} />
                              <span>Đồng bộ bản đồ</span>
                            </button>
                          )}
                          {msg.error && isLastMessage && !streaming && (
                            <button
                              type="button"
                              className="gis-ai-micro-btn"
                              data-accent="true"
                              onClick={() => void retryLastTurn()}
                            >
                              <RefreshIcon size={12} />
                              <span>Thử lại</span>
                            </button>
                          )}
                        </div>
                      )}

                      {showFollowUps && (
                        <div className="gis-ai-followups">
                          {msg.suggestedFollowUps!.map((followUp) => (
                            <button
                              key={followUp}
                              type="button"
                              className="gis-ai-followup-btn"
                              onClick={() => {
                                stickToBottomRef.current = true;
                                void sendMessage(followUp);
                              }}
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

              {isStreamingActiveThread && (
                <div className="gis-ai-turn" data-role="assistant">
                  <div className="gis-ai-assistant-head">
                    <span className="gis-ai-assistant-badge" data-streaming="true" aria-hidden="true">
                      <WebgisAiIcon size={14} />
                    </span>
                    <span className="gis-ai-sender-name">WebGIS AI</span>
                  </div>
                  <div className="gis-ai-streaming" role="status">
                    <div className="gis-ai-streaming-head">
                      <SpinnerIcon size={13} className="gis-spin" />
                      <span className="gis-ai-shimmer-text">
                        {statusText ?? "Đang phân tích dữ liệu…"}
                      </span>
                    </div>
                    {liveSteps.length > 0 && (
                      <ul className="gis-ai-live-steps">
                        {liveSteps.map((step) => (
                          <li key={step.id} data-status={step.status}>
                            {step.status === "running" ? (
                              <SpinnerIcon size={11} className="gis-spin" />
                            ) : step.status === "error" ? (
                              <AlertIcon size={11} />
                            ) : (
                              <CheckIcon size={11} />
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

            {showScrollBottom && (
              <button
                type="button"
                className="gis-ai-scroll-bottom"
                title="Cuộn xuống tin nhắn mới nhất"
                aria-label="Cuộn xuống tin nhắn mới nhất"
                onClick={() => scrollToLatest("smooth")}
              >
                <ArrowDownIcon size={13} />
              </button>
            )}
          </div>

          <form
            className="gis-ai-composer"
            onSubmit={(event) => {
              event.preventDefault();
              handleSubmit();
            }}
          >
            <div className="gis-ai-composer-card" data-streaming={streaming}>
              {hasComposerContext && (
                <div className="gis-ai-composer-ctx" aria-label="Ngữ cảnh bản đồ đang đồng bộ">
                  {selectedAdminUnit && (
                    <button
                      type="button"
                      className="gis-ai-ctx-pill"
                      data-tone="accent"
                      title={
                        selectedAdminUnit.bounds
                          ? `Ngữ cảnh đang chọn: ${selectedAdminUnit.name} · Bấm để phóng tới trên bản đồ`
                          : `Ngữ cảnh đang chọn: ${selectedAdminUnit.name}`
                      }
                      onClick={() => {
                        if (selectedAdminUnit.bounds) {
                          setProvinceDrilldownActive(true);
                          focusBounds(selectedAdminUnit.bounds, {
                            maxZoom: adminFocusMaxZoom(selectedAdminUnit.level),
                          });
                        }
                      }}
                    >
                      <AdminBoundaryIcon size={11} />
                      <span>{selectedAdminUnit.name}</span>
                    </button>
                  )}
                  {compareUnits.length >= 2 && (
                    <span
                      className="gis-ai-ctx-pill"
                      data-tone="blue"
                      title={`Đang so sánh: ${compareUnits.map((u) => u.name).join(", ")}`}
                    >
                      <SwapIcon size={11} />
                      <span>So sánh {compareUnits.length} địa bàn</span>
                    </span>
                  )}
                  {bufferZone && (
                    <button
                      type="button"
                      className="gis-ai-ctx-pill"
                      data-tone="amber"
                      title={
                        bufferZone.label
                          ? `${bufferZone.label} · Bấm để định vị vùng bán kính trên bản đồ`
                          : "Bấm để định vị vùng bán kính trên bản đồ"
                      }
                      onClick={() => {
                        const r = bufferZone.radiusMeters * 1.2;
                        const latDelta = r / 111_320;
                        const lngDelta =
                          r / (111_320 * Math.max(0.15, Math.cos((bufferZone.lat * Math.PI) / 180)));
                        focusBounds(
                          [
                            bufferZone.lng - lngDelta,
                            bufferZone.lat - latDelta,
                            bufferZone.lng + lngDelta,
                            bufferZone.lat + latDelta,
                          ],
                          { maxZoom: 15 },
                        );
                      }}
                    >
                      <FocusIcon size={11} />
                      <span>
                        {bufferZone.label ? `${bufferZone.label} · ` : ""}
                        {formatAiBufferTag(bufferZone.radiusMeters, bufferZone.radiiMeters)}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div className="gis-ai-composer-row">
                <textarea
                  ref={composerRef}
                  name="ai-prompt"
                  rows={1}
                  maxLength={1200}
                  placeholder={
                    streaming
                      ? "Đang phân tích dữ liệu…"
                      : selectedAdminUnit
                        ? `Hỏi về ${selectedAdminUnit.name}, dân số, POI…`
                        : "Hỏi về địa bàn, dân số, biểu đồ POI…"
                  }
                  value={draft}
                  disabled={streaming}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    resizeComposer(event.currentTarget);
                  }}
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
                    <StopIcon size={14} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="gis-icon gis-ai-send-btn"
                    disabled={!draft.trim()}
                    title="Gửi câu hỏi (Enter)"
                    aria-label="Gửi câu hỏi"
                  >
                    <ArrowUpIcon size={15} stroke={2.2} />
                  </button>
                )}
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
