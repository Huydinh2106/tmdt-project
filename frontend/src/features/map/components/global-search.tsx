"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, LogIn, MapPin, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAdminUnitDetail, searchAdminUnits } from "@/features/admin-units/repository";
import type { AdminSearchItem } from "@/features/admin-units/types";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import { adminFocusMaxZoom, adminLevelLabel, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";

function sameBounds(a: LngLatBoundsTuple | null, b: LngLatBoundsTuple | null): boolean {
  if (!a || !b) return false;
  return a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
}

type GlobalSearchProps = {
  userId: string | null;
  configured: boolean;
  referenceDate: string;
  onSelectAdminUnit: (unit: SelectedAdminUnit) => void;
};

export function GlobalSearch({ userId, configured, referenceDate, onSelectAdminUnit }: GlobalSearchProps) {
  const [inputValue, setInputValue] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [pickingId, setPickingId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickAbortRef = useRef<AbortController | null>(null);

  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusBounds = useMapStore((state) => state.focusBounds);

  useEffect(() => {
    return () => {
      pickAbortRef.current?.abort();
    };
  }, []);

  const authenticated = Boolean(userId && configured);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(inputValue.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [inputValue]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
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

  const searchQuery = useQuery({
    queryKey: ["omnibox-admin-search", userId, debouncedQuery, referenceDate],
    queryFn: ({ signal }) =>
      searchAdminUnits({ query: debouncedQuery, asOfDate: referenceDate, level: "auto", limit: 8 }, signal),
    enabled: authenticated && open,
    staleTime: 60_000,
  });

  const items = searchQuery.data?.items ?? [];
  const activeIndex = items.length > 0 ? Math.min(highlightedIndex, items.length - 1) : -1;

  async function selectItem(item: AdminSearchItem) {
    pickAbortRef.current?.abort();
    const controller = new AbortController();
    pickAbortRef.current = controller;

    setPickingId(item.id);
    setLayerSetting("dia-gioi", { visible: true });
    onSelectAdminUnit({ ...item, geometry: null });
    if (item.bounds) {
      focusBounds(item.bounds, { maxZoom: adminFocusMaxZoom(item.level) });
    }
    setOpen(false);
    setInputValue(item.name);

    try {
      const detail = await getAdminUnitDetail(item.id, controller.signal);
      if (controller.signal.aborted) return;
      if (detail) {
        onSelectAdminUnit(detail);
        if (detail.bounds && !sameBounds(item.bounds, detail.bounds)) {
          focusBounds(detail.bounds, { maxZoom: adminFocusMaxZoom(detail.level) });
        }
      }
    } catch {
      // Keep the lightweight selection already applied above.
    } finally {
      if (pickAbortRef.current === controller) {
        pickAbortRef.current = null;
        setPickingId(null);
      }
    }
  }

  return (
    <div className="gis-omnibox" ref={containerRef}>
      <div className="gis-omnibox-field" data-open={open}>
        <Search size={15} className="gis-omnibox-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          name="global-admin-search"
          autoComplete="off"
          aria-autocomplete="list"
          aria-label="Tìm nhanh tỉnh, phường/xã hoặc mã địa bàn"
          aria-expanded={open}
          aria-controls="gis-omnibox-results"
          placeholder="Tìm tỉnh, phường/xã, mã địa bàn…"
          value={inputValue}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setInputValue(event.target.value);
            setHighlightedIndex(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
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
          <Loader2 size={14} className="gis-spin gis-omnibox-end" aria-hidden="true" />
        ) : inputValue ? (
          <button
            type="button"
            className="gis-omnibox-clear"
            aria-label="Xóa từ khóa tìm kiếm"
            onClick={() => {
              setInputValue("");
              setDebouncedQuery("");
              inputRef.current?.focus();
            }}
          >
            <X size={13} aria-hidden="true" />
          </button>
        ) : (
          <kbd className="gis-kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </div>

      {open && (
        <div id="gis-omnibox-results" className="gis-omnibox-popover" role="listbox" aria-label="Kết quả tìm nhanh">
          {!configured ? (
            <p className="gis-omnibox-empty">Dịch vụ tra cứu địa bàn hiện chưa sẵn sàng.</p>
          ) : !userId ? (
            <div className="gis-omnibox-guest">
              <span>Đăng nhập để tra cứu nhanh tỉnh, phường/xã trên bản đồ.</span>
              <Link href="/login" className="gis-inline-chip" onClick={() => setOpen(false)}>
                <LogIn size={12} aria-hidden="true" /> Đăng nhập
              </Link>
            </div>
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
                    <MapPin size={14} className="gis-omnibox-pin" aria-hidden="true" />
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
