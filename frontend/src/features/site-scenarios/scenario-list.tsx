"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  BookmarkIcon,
  ChevronDownIcon,
  DotsIcon,
  SearchIcon,
  TableIcon,
} from "@/components/icons";
import { PanelStatusBanner } from "@/components/workspace-panel/panel-primitives";
import { BUFFER_RING_COLORS, formatBufferRadius } from "@/features/buffer/types";
import { normalizeSearchText } from "./search";
import { describeScenarioRings, formatSavedDate, previewLine } from "./format";
import { ScenarioCompareDialog } from "./scenario-compare-dialog";
import styles from "./site-scenarios.module.css";
import { useSiteScenarioStore } from "./store";
import {
  MAX_COMPARE_SITES,
  MAX_SCENARIOS_PER_ACCOUNT,
  MIN_COMPARE_SITES,
  type ScenarioSortKey,
  type SiteScenario,
} from "./types";
import { useScenarioList, useScenarioMutations } from "./use-site-scenarios";

export type SavedScenariosCardProps = {
  userId: string | null;
  referenceDate: string;
  /** Restore a saved survey in the radius tab (center, mode, rings, POI group, ring reading). */
  onOpenScenario: (scenario: SiteScenario) => void;
  /** Hand a prepared question to WebGIS AI. */
  onAskAi: (prompt: string) => void;
};

const SORT_LABELS: Record<ScenarioSortKey, string> = {
  recent: "Mới nhất",
  name: "Tên A–Z",
  population: "Dân số",
};

function outerPopulation(scenario: SiteScenario): number {
  return scenario.preview[scenario.preview.length - 1]?.population ?? -1;
}

export function SavedScenariosCard({ userId, referenceDate, onOpenScenario, onAskAi }: SavedScenariosCardProps) {
  const list = useScenarioList(userId);
  const expanded = useSiteScenarioStore((state) => state.listExpanded);
  const setExpanded = useSiteScenarioStore((state) => state.setListExpanded);
  const selectedIds = useSiteScenarioStore((state) => state.selectedIds);
  const toggleSelected = useSiteScenarioStore((state) => state.toggleSelected);
  const clearSelected = useSiteScenarioStore((state) => state.clearSelected);
  const openCompare = useSiteScenarioStore((state) => state.openCompare);
  const dialog = useSiteScenarioStore((state) => state.dialog);
  const setDialog = useSiteScenarioStore((state) => state.setDialog);
  const compareCount = useSiteScenarioStore((state) => state.compareIds.length);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ScenarioSortKey>("recent");
  const [menuId, setMenuId] = useState<string | null>(null);

  const scenarios = useMemo(() => list.data ?? [], [list.data]);
  const visible = useMemo(() => {
    const needle = normalizeSearchText(query);
    const filtered = needle
      ? scenarios.filter((scenario) =>
          normalizeSearchText(`${scenario.name} ${scenario.note ?? ""} ${scenario.placeLabel ?? ""}`).includes(needle),
        )
      : scenarios;
    const sorted = [...filtered];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    if (sort === "population") sorted.sort((a, b) => outerPopulation(b) - outerPopulation(a));
    return sorted;
  }, [query, scenarios, sort]);

  // The list only captures the mouse wheel after the user clicks inside it; until then (and after a click
  // outside) the wheel scrolls the whole radius panel, so the two scroll areas never fight.
  const listRef = useRef<HTMLUListElement>(null);
  const [scrollActive, setScrollActive] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    if (!scrollActive) return;
    function onPointerDown(event: PointerEvent) {
      if (!listRef.current?.contains(event.target as Node)) setScrollActive(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setScrollActive(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [scrollActive]);

  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    const measure = () => setOverflowing(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, expanded]);

  const liveSelected = selectedIds.filter((id) => scenarios.some((scenario) => scenario.id === id));
  const selectionFull = liveSelected.length >= MAX_COMPARE_SITES;
  const count = scenarios.length;

  return (
    <section className={styles.card} aria-labelledby="site-scenarios-title">
      <button
        type="button"
        className={styles.cardHead}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <BookmarkIcon size={14} />
        <h3 id="site-scenarios-title">Kịch bản đã lưu</h3>
        {list.data && <span className={styles.countBadge}>{count}</span>}
        <ChevronDownIcon size={14} className={styles.chevron} data-open={expanded || undefined} />
      </button>

      {dialog === "minimized" && (
        <div className={styles.resumeBar}>
          <span>Bảng so sánh {compareCount} vị trí đang thu nhỏ</span>
          <button type="button" className="gis-primary-button gis-compact-button" onClick={() => setDialog("open")}>
            <TableIcon size={14} />
            Mở lại
          </button>
          <button
            type="button"
            className="gis-text-button"
            onClick={() => setDialog("closed")}
            aria-label="Đóng hẳn bảng so sánh"
          >
            Đóng
          </button>
        </div>
      )}

      {expanded &&
        (list.isPending ? (
          <div role="status" aria-label="Đang tải kịch bản đã lưu" className="gis-skeleton-stack">
            <div className="gis-skeleton gis-skeleton-row" />
            <div className="gis-skeleton gis-skeleton-row" />
          </div>
        ) : list.isError ? (
          <PanelStatusBanner
            tone="danger"
            message="Không tải được danh sách kịch bản."
            actions={
              <button type="button" className="gis-text-button" onClick={() => void list.refetch()}>
                Thử lại
              </button>
            }
          />
        ) : count === 0 ? (
          <p className={styles.emptyNote}>
            Chấm một điểm, chọn bán kính rồi bấm <BookmarkIcon size={12} /> trên thanh vị trí để lưu kịch bản đầu
            tiên. Lưu từ 2 vị trí trở lên để so sánh.
          </p>
        ) : (
          <>
            {count > 3 && (
              <div className={styles.toolbar}>
                <label className={styles.searchField}>
                  <SearchIcon size={13} />
                  <span className="sr-only">Tìm kịch bản</span>
                  <input
                    type="search"
                    value={query}
                    placeholder="Tìm theo tên, ghi chú…"
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <label className={styles.sortField}>
                  <span className="sr-only">Sắp xếp</span>
                  <select value={sort} onChange={(event) => setSort(event.target.value as ScenarioSortKey)}>
                    {(Object.keys(SORT_LABELS) as ScenarioSortKey[]).map((key) => (
                      <option key={key} value={key}>
                        {SORT_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {visible.length === 0 ? (
              <p className={styles.emptyNote}>Không có kịch bản nào khớp &ldquo;{query}&rdquo;.</p>
            ) : (
              <div className={styles.listFrame} data-fade={(overflowing && !scrollActive) || undefined}>
              <ul
                ref={listRef}
                className={styles.list}
                data-scroll={scrollActive ? "active" : undefined}
                aria-label="Danh sách kịch bản đã lưu"
                onPointerDown={() => setScrollActive(true)}
                onFocus={() => setScrollActive(true)}
              >
                {visible.map((scenario) => (
                  <ScenarioRow
                    key={scenario.id}
                    userId={userId}
                    scenario={scenario}
                    selected={liveSelected.includes(scenario.id)}
                    selectionFull={selectionFull}
                    menuOpen={menuId === scenario.id}
                    onToggleMenu={() => setMenuId((current) => (current === scenario.id ? null : scenario.id))}
                    onToggleSelected={() => toggleSelected(scenario.id)}
                    onOpen={() => onOpenScenario(scenario)}
                  />
                ))}
              </ul>
              </div>
            )}
            {overflowing && !scrollActive && visible.length > 0 && (
              <p className={styles.hint}>Bấm vào danh sách để cuộn xem thêm kịch bản.</p>
            )}

            <div className={styles.selectionBar}>
              <span className={styles.selectionText}>
                {liveSelected.length === 0
                  ? `Chọn ${MIN_COMPARE_SITES}–${MAX_COMPARE_SITES} vị trí để so sánh`
                  : `Đã chọn ${liveSelected.length}/${MAX_COMPARE_SITES}`}
                {liveSelected.length > 0 && (
                  <button type="button" className="gis-text-button" onClick={clearSelected}>
                    Bỏ chọn
                  </button>
                )}
              </span>
              <button
                type="button"
                className="gis-primary-button gis-compact-button"
                disabled={liveSelected.length < MIN_COMPARE_SITES}
                onClick={() =>
                  openCompare(
                    liveSelected
                      .map((id) => scenarios.find((scenario) => scenario.id === id))
                      .filter((scenario): scenario is SiteScenario => Boolean(scenario)),
                  )
                }
              >
                <TableIcon size={14} />
                {liveSelected.length >= MIN_COMPARE_SITES ? `So sánh ${liveSelected.length} vị trí` : "So sánh"}
              </button>
            </div>
            {selectionFull && (
              <p className={styles.hint}>Tối đa {MAX_COMPARE_SITES} vị trí – bỏ chọn một điểm để chọn điểm khác.</p>
            )}
            {count >= MAX_SCENARIOS_PER_ACCOUNT && (
              <p className={styles.hint}>Đã đủ {MAX_SCENARIOS_PER_ACCOUNT} kịch bản. Xoá bớt để lưu thêm.</p>
            )}
          </>
        ))}

      {dialog !== "closed" && (
        <ScenarioCompareDialog
          userId={userId}
          scenarios={scenarios}
          referenceDate={referenceDate}
          onOpenScenario={onOpenScenario}
          onAskAi={onAskAi}
        />
      )}
    </section>
  );
}

function ScenarioRow({
  userId,
  scenario,
  selected,
  selectionFull,
  menuOpen,
  onToggleMenu,
  onToggleSelected,
  onOpen,
}: {
  userId: string | null;
  scenario: SiteScenario;
  selected: boolean;
  selectionFull: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onToggleSelected: () => void;
  onOpen: () => void;
}) {
  const { update, remove } = useScenarioMutations(userId);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nameDraft, setNameDraft] = useState(scenario.name);
  const disabled = !selected && selectionFull;
  const preview = previewLine(scenario);

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = nameDraft.trim();
    if (!clean || clean === scenario.name) {
      setRenaming(false);
      return;
    }
    update.mutate({ id: scenario.id, patch: { name: clean } }, { onSuccess: () => setRenaming(false) });
  }

  return (
    <li className={styles.row} data-selected={selected || undefined}>
      <div className={styles.rowMain}>
        <input
          type="checkbox"
          className={styles.check}
          checked={selected}
          disabled={disabled}
          aria-label={`Chọn ${scenario.name} để so sánh`}
          title={disabled ? "Đã chọn đủ 3 vị trí" : undefined}
          onChange={onToggleSelected}
        />
        {renaming ? (
          <form className={styles.renameForm} onSubmit={submitRename}>
            <input
              value={nameDraft}
              maxLength={120}
              autoFocus
              aria-label="Tên mới"
              onChange={(event) => setNameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setRenaming(false);
              }}
            />
            <button type="submit" className="gis-text-button" disabled={update.isPending}>
              Lưu
            </button>
          </form>
        ) : (
          <button type="button" className={styles.rowOpen} onClick={onOpen} title="Mở kịch bản trên bản đồ">
            <strong>{scenario.name}</strong>
            <span className={styles.rowConfig}>
              {describeScenarioRings(scenario.mode, scenario.radiiMeters)}
              {scenario.mode === "multi" &&
                scenario.radiiMeters.map((radius, index) => (
                  <span key={radius} className={styles.ringTag}>
                    <i
                      className={styles.ringDot}
                      style={{
                        backgroundColor: BUFFER_RING_COLORS[Math.min(index, BUFFER_RING_COLORS.length - 1)],
                      }}
                      aria-hidden="true"
                    />
                    {formatBufferRadius(radius)}
                  </span>
                ))}
              {scenario.category && <span> · {scenario.category}</span>}
            </span>
            <small>
              {preview ? `${preview} · ` : ""}lưu {formatSavedDate(scenario.updatedAt)}
            </small>
          </button>
        )}
        <button
          type="button"
          className={styles.menuButton}
          aria-label={`Thao tác với ${scenario.name}`}
          aria-expanded={menuOpen}
          onClick={() => {
            setConfirmDelete(false);
            onToggleMenu();
          }}
        >
          <DotsIcon size={14} />
        </button>
      </div>

      {menuOpen && (
        <div className={styles.rowActions}>
          {confirmDelete ? (
            <>
              <span>Xoá kịch bản này?</span>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={remove.isPending}
                onClick={() => remove.mutate(scenario.id)}
              >
                Xoá
              </button>
              <button type="button" className="gis-text-button" onClick={() => setConfirmDelete(false)}>
                Huỷ
              </button>
            </>
          ) : (
            <>
              <button type="button" className="gis-text-button" onClick={onOpen}>
                Mở trên bản đồ
              </button>
              <button
                type="button"
                className="gis-text-button"
                onClick={() => {
                  setNameDraft(scenario.name);
                  setRenaming(true);
                  onToggleMenu();
                }}
              >
                Đổi tên
              </button>
              <button type="button" className={styles.dangerText} onClick={() => setConfirmDelete(true)}>
                Xoá
              </button>
            </>
          )}
        </div>
      )}
      {(update.isError || remove.isError) && (
        <p role="alert" className={styles.formError}>
          {remove.isError ? "Không xoá được kịch bản. Thử lại sau." : "Không đổi được tên. Thử lại sau."}
        </p>
      )}
      {scenario.note && !menuOpen && <p className={styles.rowNote}>{scenario.note}</p>}
    </li>
  );
}
