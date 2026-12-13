"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  CloseIcon,
  GlobeIcon,
  InfoIcon,
  LoginIcon,
  ResetIcon,
  SearchIcon,
  WebgisAiIcon,
  WifiOffIcon,
  type AppIconComponent,
} from "@/components/icons";
import {
  adminFocusMaxZoom,
  type SelectedAdminUnit,
  type WorkspaceTab,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";

export function PanelShell({
  stickyTop,
  footer,
  children,
  scrollAriaLabel,
  onScrollMouseLeave,
}: {
  stickyTop?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  scrollAriaLabel?: string;
  onScrollMouseLeave?: () => void;
}) {
  return (
    <div className="gis-panel-shell">
      {stickyTop ? <div className="gis-panel-sticky-top">{stickyTop}</div> : null}
      <div
        className="gis-panel-scroll-body"
        aria-label={scrollAriaLabel}
        onMouseLeave={onScrollMouseLeave}
      >
        {children}
      </div>
      {footer ? <div className="gis-panel-sticky-footer">{footer}</div> : null}
    </div>
  );
}

export type SegmentedOption<T extends string> = {
  id: T;
  label: string;
  icon?: AppIconComponent;
  badge?: string | number | null;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  asTabs = false,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  asTabs?: boolean;
}) {
  return (
    <div
      className="gis-segmented"
      role={asTabs ? "tablist" : "group"}
      aria-label={ariaLabel}
    >
      {options.map(({ id, label, icon: Icon, badge }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            className="gis-segmented-btn"
            role={asTabs ? "tab" : undefined}
            aria-selected={asTabs ? active : undefined}
            aria-pressed={asTabs ? undefined : active}
            onClick={() => onChange(id)}
          >
            {Icon ? <Icon size={14} /> : null}
            <span>{label}</span>
            {badge !== undefined && badge !== null && badge !== "" ? (
              <span className="gis-segmented-badge">{badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function PanelSearchInput({
  value,
  onChange,
  onClear,
  onBlur,
  placeholder,
  ariaLabel,
  name,
  showReset = false,
  onReset,
  resetLabel = "Đặt lại",
}: {
  value: string;
  onChange: (next: string) => void;
  onClear: () => void;
  onBlur?: () => void;
  placeholder: string;
  ariaLabel: string;
  name?: string;
  showReset?: boolean;
  onReset?: () => void;
  resetLabel?: string;
}) {
  return (
    <div className="gis-panel-search-row">
      <label className="gis-panel-search">
        <SearchIcon size={14} />
        <span className="sr-only">{ariaLabel}</span>
        <input
          type="search"
          name={name}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        {value ? (
          <button
            type="button"
            className="gis-panel-search-clear"
            aria-label="Xóa từ khóa"
            title="Xóa từ khóa"
            onClick={onClear}
          >
            <CloseIcon size={12} />
          </button>
        ) : null}
      </label>

      {showReset && onReset ? (
        <button
          type="button"
          className="gis-panel-reset-btn"
          title="Đặt lại toàn bộ bộ lọc"
          onClick={onReset}
        >
          <ResetIcon size={12} />
          <span>{resetLabel}</span>
        </button>
      ) : null}
    </div>
  );
}

export function PanelScopeBar({
  selectedAdminUnit,
  usingAdminScope,
  onChangeMode,
  zoom,
  onPickAdminTab,
}: {
  selectedAdminUnit: SelectedAdminUnit | null;
  usingAdminScope: boolean;
  onChangeMode?: (mode: "admin" | "viewport") => void;
  zoom?: number | null;
  onPickAdminTab?: () => void;
}) {
  const focusBounds = useMapStore((state) => state.focusBounds);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);

  function handleFocusUnit() {
    if (!selectedAdminUnit?.bounds) return;
    setProvinceDrilldownActive(true);
    focusBounds(selectedAdminUnit.bounds, { maxZoom: adminFocusMaxZoom(selectedAdminUnit.level) });
  }

  return (
    <div className="gis-scope-bar" data-scoped={Boolean(usingAdminScope && selectedAdminUnit)}>
      <div className="gis-scope-target">
        {usingAdminScope && selectedAdminUnit ? (
          selectedAdminUnit.bounds ? (
            <button
              type="button"
              className="gis-scope-focus-link"
              title={`Phóng tới ranh giới ${selectedAdminUnit.name}`}
              onClick={handleFocusUnit}
            >
              <AdminBoundaryIcon size={13} />
              <span className="gis-scope-target-text">
                <strong>{selectedAdminUnit.name}</strong>
              </span>
            </button>
          ) : (
            <>
              <AdminBoundaryIcon size={13} />
              <span className="gis-scope-target-text">
                <strong>{selectedAdminUnit.name}</strong>
              </span>
            </>
          )
        ) : (
          <>
            <GlobeIcon size={13} />
            <span className="gis-scope-target-text">
              Khung nhìn{typeof zoom === "number" ? ` (zoom ${zoom.toFixed(1)})` : ""}
            </span>
          </>
        )}
      </div>

      {selectedAdminUnit && onChangeMode ? (
        <div className="gis-scope-mode-pills" role="group" aria-label="Phạm vi lọc dữ liệu">
          <button
            type="button"
            aria-pressed={usingAdminScope}
            title={`Chỉ lấy dữ liệu trong ${selectedAdminUnit.name}`}
            onClick={() => onChangeMode("admin")}
          >
            Địa bàn
          </button>
          <button
            type="button"
            aria-pressed={!usingAdminScope}
            title="Lấy dữ liệu theo vùng bản đồ đang mở"
            onClick={() => onChangeMode("viewport")}
          >
            Khung nhìn
          </button>
        </div>
      ) : onPickAdminTab ? (
        <button
          type="button"
          className="gis-text-button"
          style={{ fontSize: "0.66rem", whiteSpace: "nowrap", paddingRight: "0.35rem" }}
          onClick={onPickAdminTab}
        >
          Chọn địa bàn
        </button>
      ) : null}
    </div>
  );
}

export function PanelStatusBanner({
  tone = "info",
  icon: CustomIcon,
  message,
  actions,
}: {
  tone?: "info" | "warning" | "danger";
  icon?: AppIconComponent;
  message: ReactNode;
  actions?: ReactNode;
}) {
  const DefaultIcon = tone === "info" ? InfoIcon : AlertIcon;
  const Icon = CustomIcon ?? DefaultIcon;

  return (
    <div
      className="gis-status-banner"
      data-tone={tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      <div className="gis-status-banner-main">
        <Icon size={14} />
        <span>{message}</span>
      </div>
      {actions ? <div className="gis-status-banner-actions">{actions}</div> : null}
    </div>
  );
}

export function GuestPromptCard({
  configured,
  icon: Icon,
  title,
  description,
}: {
  configured: boolean;
  icon: AppIconComponent;
  title: string;
  description: string;
}) {
  if (!configured) {
    return (
      <div className="gis-guest-prompt">
        <div className="gis-guest-prompt-orb" style={{ color: "var(--gis-muted)", borderColor: "var(--gis-border-strong)" }}>
          <WifiOffIcon size={20} />
        </div>
        <h3>Chưa kết nối dịch vụ dữ liệu</h3>
        <p>Mô-đun dữ liệu tạm thời chưa khả dụng. Bản đồ nền vẫn hoạt động bình thường.</p>
      </div>
    );
  }

  return (
    <div className="gis-guest-prompt">
      <div className="gis-guest-prompt-orb">
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <Link href="/login" className="gis-guest-prompt-cta">
        <LoginIcon size={15} />
        <span>Đăng nhập để tiếp tục</span>
      </Link>
    </div>
  );
}

export function ContextualAiCta({
  label,
  prompt,
  onNavigateTab,
}: {
  label: string;
  prompt: string;
  onNavigateTab: (tab: WorkspaceTab) => void;
}) {
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);

  return (
    <button
      type="button"
      className="gis-contextual-ai-btn"
      onClick={() => {
        setAiPendingPrompt(prompt);
        onNavigateTab("ai");
      }}
    >
      <WebgisAiIcon size={14} tone="mono" />
      <span>{label}</span>
    </button>
  );
}
