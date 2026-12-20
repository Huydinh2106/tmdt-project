"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AdminBoundaryIcon, CloseIcon, SearchIcon, SpinnerIcon } from "@/components/icons";
import { adminUnitsSearchQueryKey, searchAdminUnits } from "@/features/admin-units/repository";
import type { AdminSearchItem } from "@/features/admin-units/types";
import { usePickAdminUnit } from "@/features/admin-units/use-pick-admin-unit";
import { adminLevelLabel, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";

const OMNIBOX_LIMIT = 12;

type GlobalSearchProps = {
  userId: string | null;
  configured: boolean;
  referenceDate: string;
  onSelectAdminUnit: (unit: SelectedAdminUnit) => void;
};

export function GlobalSearch({ userId, configured, referenceDate, onSelectAdminUnit }: GlobalSearchProps) {
  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const { pickingId, pickError, clearPickError, pickUnit } = usePickAdminUnit(onSelectAdminUnit);

  const inputValue = draftValue ?? (selectedAdminUnit?.name ?? "");

  const authenticated = Boolean(userId && configured);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setDebouncedQuery((draftValue ?? "").trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [draftValue, open]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setDraftValue(null);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !inEditable)) {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDocumentKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        setDraftValue(null);
        inputRef.current?.blur();
      }
    }
    document.addEventListener("keydown", onDocumentKeyDown);
    return () => document.removeEventListener("keydown", onDocumentKeyDown);
  }, [open]);

  const searchQuery = useQuery({
    queryKey: adminUnitsSearchQueryKey(userId, debouncedQuery, referenceDate, adminLevelFilter, OMNIBOX_LIMIT),
    queryFn: ({ signal }) =>
      searchAdminUnits(
        { query: debouncedQuery, asOfDate: referenceDate, level: adminLevelFilter, limit: OMNIBOX_LIMIT },
        signal,
      ),
    enabled: authenticated && open,
    staleTime: 60_000,
  });

  const items = searchQuery.data?.items ?? [];
  const activeIndex = items.length > 0 ? Math.min(highlightedIndex, items.length - 1) : -1;

  function selectItem(item: AdminSearchItem) {
    void pickUnit(item, () => {
      setOpen(false);
      setDraftValue(null);
    });
  }

  return (
    <div className="gis-omnibox" ref={containerRef}>
      <div className="gis-omnibox-field" data-open={open}>
        <SearchIcon size={16} className="gis-omnibox-icon" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          name="global-admin-search"
          autoComplete="off"
          aria-autocomplete="list"
          aria-label="Tìm nhanh Hà Nội, phường/xã hoặc mã địa bàn"
          aria-expanded={open}
          aria-controls="gis-omnibox-results"
          placeholder="Tìm phường, xã Hà Nội…"
          value={inputValue}
          onFocus={() => {
            setOpen(true);
            setDraftValue((prev) => prev ?? "");
          }}
          onChange={(event) => {
            setDraftValue(event.target.value);
            setHighlightedIndex(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setDraftValue(null);
              inputRef.current?.blur();
              return;
            }
            if (!authenticated || items.length === 0) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setHighlightedIndex((prev) => (prev + 1) % items.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setHighlightedIndex((prev) => (prev - 1 + items.length) % items.length);
            } else if (event.key === "Enter" && activeIndex >= 0) {
              event.preventDefault();
              void selectItem(items[activeIndex]);
            }
          }}
        />
        {pickingId || (authenticated && open && searchQuery.isFetching) ? (
          <SpinnerIcon size={14} className="gis-spin gis-omnibox-end" />
        ) : inputValue ? (
          <button
            type="button"
            className="gis-omnibox-clear"
            aria-label="Xóa từ khóa tìm kiếm"
            onClick={() => {
              setDraftValue("");
              setDebouncedQuery("");
              setOpen(true);
              inputRef.current?.focus();
            }}
          >
            <CloseIcon size={14} />
          </button>
        ) : (
          <kbd className="gis-kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </div>

      {pickError && !open && (
        <div className="gis-omnibox-toast" role="alert">
          <span>{pickError}</span>
          <button
            type="button"
            className="gis-omnibox-clear"
            aria-label="Đóng thông báo lỗi"
            onClick={clearPickError}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {open && (
        <div id="gis-omnibox-results" className="gis-omnibox-popover" role="listbox" aria-label="Kết quả tìm nhanh">
          {!configured ? (
            <p className="gis-omnibox-empty">Dịch vụ tra cứu địa bàn hiện chưa sẵn sàng.</p>
          ) : !userId ? (
            <p className="gis-omnibox-empty">Đăng nhập để tra cứu nhanh Hà Nội, phường/xã trên bản đồ.</p>
          ) : searchQuery.isPending ? (
            <div className="gis-omnibox-skeletons" aria-busy="true">
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
            </div>
          ) : searchQuery.isError ? (
            <p className="gis-omnibox-empty" role="alert">
              Không thể tra cứu lúc này.{" "}
              <button type="button" className="gis-text-button" onClick={() => void searchQuery.refetch()}>
                Thử lại
              </button>
            </p>
          ) : items.length === 0 ? (
            <p className="gis-omnibox-empty">
              {debouncedQuery
                ? `Không tìm thấy địa bàn phù hợp với "${debouncedQuery}".`
                : "Chưa có dữ liệu địa bàn cho mốc thời kỳ đang chọn."}
            </p>
          ) : (
            <ul>
              {items.map((item, index) => (
                <li key={item.id} role="option" aria-selected={index === activeIndex}>
                  <button
                    type="button"
                    data-highlighted={index === activeIndex}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => void selectItem(item)}
                  >
                    <AdminBoundaryIcon size={16} className="gis-omnibox-pin" />
                    <span className="gis-omnibox-meta">
                      <strong>{item.name}</strong>
                      <small>
                        Mã {item.code}
                        {item.parentName ? ` · ${item.parentName}` : ""}
                      </small>
                    </span>
                    <span className="gis-badge">{adminLevelLabel(item.level)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
