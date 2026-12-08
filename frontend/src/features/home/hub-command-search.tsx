"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  AdminBoundaryIcon,
  ArrowRightIcon,
  CustomLayerIcon,
  MapViewIcon,
  MessagePlusIcon,
  SearchIcon,
  SpinnerIcon,
  WebgisAiIcon,
  type AppIconComponent,
} from "@/components/icons";
import { adminUnitsSearchQueryKey, searchAdminUnits } from "@/features/admin-units/repository";
import type { AdminSearchItem } from "@/features/admin-units/types";
import { adminLevelLabel, todayIsoDate } from "@/features/map/types/workspace-contracts";
import styles from "./workspace-hub.module.css";

const PALETTE_LIMIT = 8;

type QuickCommand = {
  id: string;
  label: string;
  sub: string;
  href: string;
  icon: AppIconComponent;
};

const QUICK_COMMANDS: readonly QuickCommand[] = [
  {
    id: "open-map",
    label: "Mở Bản đồ phân tích",
    sub: "Chuyển sang không gian bản đồ toàn màn hình",
    href: "/map",
    icon: MapViewIcon,
  },
  {
    id: "new-ai",
    label: "Phiên hội thoại WebGIS AI mới",
    sub: "Bắt đầu phiên truy vấn số liệu và biểu đồ mới",
    href: "/map?tab=ai&chat=__new__",
    icon: MessagePlusIcon,
  },
  {
    id: "upload-geojson",
    label: "Nhập lớp dữ liệu GeoJSON riêng",
    sub: "Tải lên tọa độ cửa hàng hoặc ranh giới khảo sát",
    href: "/map?tab=custom-layers",
    icon: CustomLayerIcon,
  },
];

export function HubCommandPalette({
  open,
  onOpenChange,
  userId,
  configured,
  onLaunchAi,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  userId: string;
  configured: boolean;
  onLaunchAi: (prompt: string) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const referenceDate = useMemo(() => todayIsoDate(), []);

  useEffect(() => {
    function onGlobalKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !inEditable)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    }

    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [onOpenChange, open]);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [open, query]);

  const searchQuery = useQuery({
    queryKey: adminUnitsSearchQueryKey(userId, debouncedQuery, referenceDate, "auto", PALETTE_LIMIT),
    queryFn: ({ signal }) =>
      searchAdminUnits(
        {
          query: debouncedQuery,
          asOfDate: referenceDate,
          level: "auto",
          limit: PALETTE_LIMIT,
        },
        signal,
      ),
    enabled: Boolean(userId && configured && open),
    staleTime: 60_000,
  });

  if (!open) return null;

  const trimmed = query.trim();
  const units = searchQuery.data?.items ?? [];
  const showQuickCommands = trimmed.length === 0;
  const showAiFallback = trimmed.length >= 2;

  type PaletteEntry =
    | { kind: "unit"; unit: AdminSearchItem }
    | { kind: "cmd"; cmd: QuickCommand }
    | { kind: "ai"; text: string };

  const entries: PaletteEntry[] = [
    ...(showQuickCommands ? QUICK_COMMANDS.map((cmd): PaletteEntry => ({ kind: "cmd", cmd })) : []),
    ...units.map((unit): PaletteEntry => ({ kind: "unit", unit })),
    ...(showAiFallback ? ([{ kind: "ai", text: trimmed }] satisfies PaletteEntry[]) : []),
  ];

  const clampedIndex = entries.length > 0 ? Math.min(activeIndex, entries.length - 1) : -1;

  function closePalette() {
    setQuery("");
    setDebouncedQuery("");
    setActiveIndex(0);
    onOpenChange(false);
  }

  function executeEntry(entry: PaletteEntry) {
    closePalette();
    if (entry.kind === "cmd") {
      router.push(entry.cmd.href);
      return;
    }
    if (entry.kind === "ai") {
      onLaunchAi(`Phân tích tổng quan địa bàn và mật độ thị trường tại ${entry.text}`);
      return;
    }
    const unit = entry.unit;
    const isHistorical = Boolean(unit.validTo && unit.validFrom);
    const href = isHistorical
      ? `/map?unit=${encodeURIComponent(unit.id)}&date=${encodeURIComponent(unit.validFrom!)}`
      : `/map?unit=${encodeURIComponent(unit.id)}`;
    router.push(href);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
      return;
    }
    if (event.key === "ArrowDown" && entries.length > 0) {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % entries.length);
      return;
    }
    if (event.key === "ArrowUp" && entries.length > 0) {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
      return;
    }
    if (event.key === "Enter" && clampedIndex >= 0) {
      event.preventDefault();
      const target = entries[clampedIndex];
      if (target) executeEntry(target);
    }
  }

  const quickOffset = showQuickCommands ? QUICK_COMMANDS.length : 0;

  return (
    <div
      className={styles.paletteOverlay}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closePalette();
        }
      }}
    >
      <div className={styles.paletteGlass} role="dialog" aria-modal="true" aria-label="Tìm nhanh địa bàn và lệnh">
        <div className={styles.paletteSearchRow}>
          {searchQuery.isFetching ? (
            <SpinnerIcon size={16} className="animate-spin text-[#08876a]" />
          ) : (
            <SearchIcon size={16} />
          )}
          <input
            ref={inputRef}
            type="text"
            className={styles.paletteInput}
            value={query}
            placeholder="Tìm tỉnh/thành, phường/xã, mã hành chính hoặc nhập câu hỏi…"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <kbd className={styles.glassKbd}>Esc</kbd>
        </div>

        <div className={styles.paletteList} role="listbox">
          {showQuickCommands && (
            <div>
              <div className={styles.paletteSectionLabel}>Điều hướng nhanh</div>
              {QUICK_COMMANDS.map((cmd, idx) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    role="option"
                    aria-selected={clampedIndex === idx}
                    data-active={clampedIndex === idx}
                    className={styles.paletteItem}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeEntry({ kind: "cmd", cmd })}
                  >
                    <div className={styles.paletteItemLeft}>
                      <Icon size={16} />
                      <div className={styles.paletteItemCopy}>
                        <strong>{cmd.label}</strong>
                        <small>{cmd.sub}</small>
                      </div>
                    </div>
                    <ArrowRightIcon size={14} />
                  </button>
                );
              })}
            </div>
          )}

          {configured && units.length > 0 && (
            <div>
              <div className={styles.paletteSectionLabel}>
                {trimmed ? "Đơn vị hành chính" : "Địa bàn gợi ý"}
              </div>
              {units.map((unit, unitIdx) => {
                const flatIndex = quickOffset + unitIdx;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    role="option"
                    aria-selected={clampedIndex === flatIndex}
                    data-active={clampedIndex === flatIndex}
                    className={styles.paletteItem}
                    onMouseEnter={() => setActiveIndex(flatIndex)}
                    onClick={() => executeEntry({ kind: "unit", unit })}
                  >
                    <div className={styles.paletteItemLeft}>
                      <AdminBoundaryIcon size={16} />
                      <div className={styles.paletteItemCopy}>
                        <strong>{unit.name}</strong>
                        <small>
                          {adminLevelLabel(unit.level)} · Mã {unit.code}
                          {unit.parentName ? ` · ${unit.parentName}` : ""}
                        </small>
                      </div>
                    </div>
                    <ArrowRightIcon size={14} />
                  </button>
                );
              })}
            </div>
          )}

          {configured && !searchQuery.isPending && trimmed.length > 0 && units.length === 0 && (
            <div style={{ padding: "0.7rem 0.75rem", fontSize: "0.77rem", color: "#536e82" }}>
              Không tìm thấy đơn vị hành chính khớp &ldquo;{trimmed}&rdquo;.
            </div>
          )}

          {showAiFallback && (
            <div>
              <div className={styles.paletteSectionLabel}>Phân tích không gian</div>
              <button
                type="button"
                role="option"
                aria-selected={clampedIndex === entries.length - 1}
                data-active={clampedIndex === entries.length - 1}
                className={styles.paletteItem}
                onMouseEnter={() => setActiveIndex(entries.length - 1)}
                onClick={() => executeEntry({ kind: "ai", text: trimmed })}
              >
                <div className={styles.paletteItemLeft}>
                  <WebgisAiIcon size={16} />
                  <div className={styles.paletteItemCopy}>
                    <strong>Hỏi WebGIS AI về &ldquo;{trimmed}&rdquo;</strong>
                    <small>Mở bản đồ và phân tích số liệu thị trường liên quan</small>
                  </div>
                </div>
                <ArrowRightIcon size={14} />
              </button>
            </div>
          )}
        </div>

        <div className={styles.paletteFoot}>
          <span>↑↓ di chuyển · Enter chọn</span>
          <span>Danh mục chuẩn 07/2025</span>
        </div>
      </div>
    </div>
  );
}
