"use client";

import { useMemo, useState } from "react";
import {
  AdminBoundaryIcon,
  ArrowLeftIcon,
  CheckIcon,
  CloseIcon,
  MessagePlusIcon,
  MessagesIcon,
  PencilIcon,
  PinFilledIcon,
  PinIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
} from "@/components/icons";
import { searchText } from "@/features/layers/geojson";
import type { AiConversationSummary } from "./types";

export function formatConversationTimeVi(isoString: string): string {
  const date = new Date(isoString);
  const ts = date.getTime();
  if (!Number.isFinite(ts)) return "";

  const now = new Date();
  const diffMs = now.getTime() - ts;
  const diffMins = Math.floor(diffMs / 60_000);

  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;

  if (ts >= startOfToday) {
    const hours = Math.max(1, Math.floor(diffMins / 60));
    return `${hours} giờ trước`;
  }
  if (ts >= startOfYesterday) {
    return "Hôm qua";
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  if (date.getFullYear() === now.getFullYear()) {
    return `${day}/${month}`;
  }
  return `${day}/${month}/${date.getFullYear()}`;
}

type ConversationGroup = {
  id: string;
  label: string;
  items: AiConversationSummary[];
};

function groupConversations(items: AiConversationSummary[]): ConversationGroup[] {
  const pinned: AiConversationSummary[] = [];
  const today: AiConversationSummary[] = [];
  const last7Days: AiConversationSummary[] = [];
  const older: AiConversationSummary[] = [];

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOf7DaysAgo = startOfToday - 6 * 86_400_000;

  for (const conv of items) {
    if (conv.isPinned) {
      pinned.push(conv);
      continue;
    }
    const ts = Date.parse(conv.lastMessageAt);
    if (!Number.isFinite(ts) || ts >= startOfToday) {
      today.push(conv);
    } else if (ts >= startOf7DaysAgo) {
      last7Days.push(conv);
    } else {
      older.push(conv);
    }
  }

  const groups: ConversationGroup[] = [];
  if (pinned.length > 0) groups.push({ id: "pinned", label: "Đã ghim", items: pinned });
  if (today.length > 0) groups.push({ id: "today", label: "Hôm nay", items: today });
  if (last7Days.length > 0) groups.push({ id: "week", label: "7 ngày qua", items: last7Days });
  if (older.length > 0) groups.push({ id: "older", label: "Trước đó", items: older });
  return groups;
}

export type AiHistoryDrawerProps = {
  conversations: AiConversationSummary[];
  loading: boolean;
  error: boolean;
  activeConversationId: string | null;
  streamingConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onStartNewConversation: () => void;
  onRenameConversation: (conversationId: string, newTitle: string) => Promise<boolean>;
  onTogglePinConversation: (conversationId: string) => Promise<void>;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  onClearAllConversations: () => Promise<void>;
  onRetryLoad: () => void;
  onClose: () => void;
};

export function AiHistoryDrawer({
  conversations,
  loading,
  error,
  activeConversationId,
  streamingConversationId,
  onSelectConversation,
  onStartNewConversation,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  onClearAllConversations,
  onRetryLoad,
  onClose,
}: AiHistoryDrawerProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingRename, setSavingRename] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const normalizedQuery = searchText(query.trim());

  const filteredConversations = useMemo(() => {
    if (!normalizedQuery) return conversations;
    return conversations.filter((item) => {
      const haystack = searchText(
        `${item.title} ${item.lastMessagePreview} ${item.contextUnitName ?? ""}`,
      );
      return haystack.includes(normalizedQuery);
    });
  }, [conversations, normalizedQuery]);

  const groups = useMemo(
    () => groupConversations(filteredConversations),
    [filteredConversations],
  );

  function beginRename(conv: AiConversationSummary) {
    setConfirmDeleteId(null);
    setConfirmClearAll(false);
    setEditingId(conv.id);
    setEditDraft(conv.title);
  }

  async function submitRename(conversationId: string) {
    const clean = editDraft.trim();
    if (!clean) {
      setEditingId(null);
      return;
    }
    setSavingRename(true);
    try {
      await onRenameConversation(conversationId, clean);
      setEditingId(null);
    } finally {
      setSavingRename(false);
    }
  }

  return (
    <div className="gis-ai-history-drawer" role="region" aria-label="Lịch sử trò chuyện WebGIS AI">
      <div className="gis-ai-history-toolbar">
        <button
          type="button"
          className="gis-ai-back-pill"
          onClick={onClose}
        >
          <ArrowLeftIcon size={13} />
          <span>Quay lại trò chuyện</span>
        </button>

        <button
          type="button"
          className="gis-ai-new-pill"
          onClick={() => {
            onStartNewConversation();
            onClose();
          }}
        >
          <MessagePlusIcon size={13} />
          <span>Hội thoại mới</span>
        </button>
      </div>

      {conversations.length >= 2 && (
        <div className="gis-ai-history-search">
          <label className="gis-ai-search-pill">
            <SearchIcon size={14} className="gis-ai-search-icon" />
            <input
              type="search"
              name="ai-history-search"
              autoComplete="off"
              placeholder="Tìm tiêu đề, nội dung, địa bàn…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="gis-ai-search-clear"
                title="Xóa từ khóa"
                aria-label="Xóa từ khóa"
                onClick={() => setQuery("")}
              >
                <CloseIcon size={12} />
              </button>
            )}
          </label>
        </div>
      )}

      <div className="gis-ai-history-body">
        {loading ? (
          <div role="status" aria-label="Đang tải lịch sử trò chuyện" className="gis-skeleton-stack">
            <div className="gis-skeleton gis-skeleton-row" />
            <div className="gis-skeleton gis-skeleton-row" />
            <div className="gis-skeleton gis-skeleton-row" />
          </div>
        ) : error ? (
          <div role="alert" className="gis-layer-alert">
            <span>Không thể tải danh sách lịch sử trò chuyện.</span>
            <button type="button" className="gis-text-button" onClick={onRetryLoad}>
              Thử lại
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="gis-empty gis-ai-history-empty">
            <MessagesIcon size={28} />
            <p>
              Chưa có cuộc trò chuyện nào được lưu. Đặt câu hỏi để <strong>WebGIS AI</strong> tự động lưu lại phân
              tích, bảng biểu và lệnh bản đồ theo tài khoản của bạn.
            </p>
            <button
              type="button"
              className="gis-inline-chip"
              onClick={() => {
                onStartNewConversation();
                onClose();
              }}
            >
              <MessagePlusIcon size={13} /> Bắt đầu trò chuyện
            </button>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="gis-empty gis-ai-history-empty">
            <SearchIcon size={22} />
            <p>Không tìm thấy cuộc trò chuyện phù hợp với &ldquo;{query.trim()}&rdquo;.</p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.id} className="gis-ai-history-group" aria-label={group.label}>
              <h4 className="gis-ai-eyebrow">{group.label}</h4>
              <ul className="gis-ai-thread-list">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  const isStreaming = conv.id === streamingConversationId;
                  const isEditing = editingId === conv.id;
                  const isConfirmingDelete = confirmDeleteId === conv.id;

                  return (
                    <li
                      key={conv.id}
                      className="gis-ai-thread-card"
                      data-active={isActive}
                      data-pinned={conv.isPinned}
                    >
                      {isEditing ? (
                        <form
                          className="gis-ai-thread-rename"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void submitRename(conv.id);
                          }}
                        >
                          <input
                            type="text"
                            maxLength={160}
                            autoFocus
                            aria-label="Đổi tên cuộc trò chuyện"
                            value={editDraft}
                            disabled={savingRename}
                            onChange={(event) => setEditDraft(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                event.preventDefault();
                                setEditingId(null);
                              }
                            }}
                          />
                          <div className="gis-ai-thread-rename-actions">
                            <button
                              type="submit"
                              className="gis-ai-tool-btn"
                              disabled={savingRename || !editDraft.trim()}
                              title="Lưu tên mới"
                              aria-label="Lưu tên mới"
                            >
                              <CheckIcon size={13} />
                            </button>
                            <button
                              type="button"
                              className="gis-ai-tool-btn"
                              disabled={savingRename}
                              title="Hủy đổi tên"
                              aria-label="Hủy đổi tên"
                              onClick={() => setEditingId(null)}
                            >
                              <CloseIcon size={13} />
                            </button>
                          </div>
                        </form>
                      ) : isConfirmingDelete ? (
                        <div className="gis-ai-thread-confirm" role="alertdialog" aria-label="Xác nhận xóa cuộc trò chuyện">
                          <span>Xóa cuộc trò chuyện này?</span>
                          <div className="gis-ai-thread-confirm-btns">
                            <button
                              type="button"
                              className="gis-ai-confirm-cancel"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              className="gis-ai-confirm-danger"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteConversation(conv.id);
                              }}
                            >
                              Xóa
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="gis-ai-thread-row">
                          <button
                            type="button"
                            className="gis-ai-thread-main"
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onClose();
                            }}
                          >
                            <div className="gis-ai-thread-title-line">
                              {isStreaming ? (
                                <SpinnerIcon size={12} className="gis-spin gis-ai-pin-mark" />
                              ) : conv.isPinned ? (
                                <PinFilledIcon size={12} className="gis-ai-pin-mark" />
                              ) : null}
                              <strong>{conv.title}</strong>
                            </div>
                            {conv.lastMessagePreview && (
                              <p className="gis-ai-thread-preview">{conv.lastMessagePreview}</p>
                            )}
                            <div className="gis-ai-thread-meta">
                              <span>{formatConversationTimeVi(conv.lastMessageAt)}</span>
                              {conv.messageCount > 0 && <span>· {conv.messageCount} tin</span>}
                              {conv.contextUnitName && (
                                <span className="gis-ai-thread-unit" title={conv.contextUnitName}>
                                  <AdminBoundaryIcon size={10} />
                                  <span>{conv.contextUnitName}</span>
                                </span>
                              )}
                            </div>
                          </button>

                          <div className="gis-ai-thread-actions">
                            <button
                              type="button"
                              className="gis-ai-thread-act"
                              data-active={conv.isPinned}
                              title={conv.isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                              aria-label={conv.isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                              onClick={() => void onTogglePinConversation(conv.id)}
                            >
                              {conv.isPinned ? <PinFilledIcon size={13} /> : <PinIcon size={13} />}
                            </button>
                            <button
                              type="button"
                              className="gis-ai-thread-act"
                              title="Đổi tên"
                              aria-label="Đổi tên cuộc trò chuyện"
                              onClick={() => beginRename(conv)}
                            >
                              <PencilIcon size={13} />
                            </button>
                            <button
                              type="button"
                              className="gis-ai-thread-act"
                              data-danger="true"
                              title="Xóa cuộc trò chuyện"
                              aria-label="Xóa cuộc trò chuyện"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmClearAll(false);
                                setConfirmDeleteId(conv.id);
                              }}
                            >
                              <TrashIcon size={13} />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      {conversations.length > 0 && !normalizedQuery && (
        <div className="gis-ai-history-foot">
          {confirmClearAll ? (
            <div className="gis-ai-thread-confirm" role="alertdialog" aria-label="Xác nhận xóa toàn bộ lịch sử">
              <span>Xóa toàn bộ {conversations.length} cuộc trò chuyện?</span>
              <div className="gis-ai-thread-confirm-btns">
                <button
                  type="button"
                  className="gis-ai-confirm-cancel"
                  onClick={() => setConfirmClearAll(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="gis-ai-confirm-danger"
                  onClick={() => {
                    setConfirmClearAll(false);
                    void onClearAllConversations();
                  }}
                >
                  Xóa hết
                </button>
              </div>
            </div>
          ) : (
            <div className="gis-ai-history-foot-row">
              <small>Đã lưu {conversations.length} cuộc trò chuyện</small>
              <button
                type="button"
                className="gis-ai-clear-all-btn"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setEditingId(null);
                  setConfirmClearAll(true);
                }}
              >
                <TrashIcon size={12} /> Xóa tất cả
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
