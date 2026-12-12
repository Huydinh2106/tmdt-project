"use client";

import { useState, type FormEvent } from "react";
import { BookmarkFilledIcon, BookmarkIcon, TableIcon } from "@/components/icons";
import bufferStyles from "@/features/buffer/buffer.module.css";
import { BUFFER_RING_COLORS, formatBufferRadius } from "@/features/buffer/types";
import { findSavedMatch } from "./compare";
import { suggestScenarioName } from "./format";
import { scenarioErrorMessage } from "./repository";
import styles from "./site-scenarios.module.css";
import { useSiteScenarioStore } from "./store";
import type { ScenarioDraft } from "./types";
import { useScenarioList, useScenarioMutations } from "./use-site-scenarios";

type SaveProps = {
  userId: string | null;
  draft: ScenarioDraft | null;
};

/** Bookmark button for the survey center bar; also brings back a minimized comparison. */
export function ScenarioSaveButton({ userId, draft }: SaveProps) {
  const list = useScenarioList(userId);
  const saveFormOpen = useSiteScenarioStore((state) => state.saveFormOpen);
  const setSaveFormOpen = useSiteScenarioStore((state) => state.setSaveFormOpen);
  const dialog = useSiteScenarioStore((state) => state.dialog);
  const setDialog = useSiteScenarioStore((state) => state.setDialog);
  const compareCount = useSiteScenarioStore((state) => state.compareIds.length);

  const saved = draft ? findSavedMatch(list.data ?? [], draft.center, draft.radiiMeters, draft.category) : null;
  const label = saved ? `Đã lưu: ${saved.name}` : "Lưu kịch bản khảo sát";

  return (
    <>
      {dialog === "minimized" && (
        <button
          type="button"
          className={bufferStyles.microIconBtn}
          title={`Quay lại bảng so sánh ${compareCount} vị trí`}
          aria-label="Quay lại bảng so sánh"
          onClick={() => setDialog("open")}
        >
          <TableIcon size={13} />
        </button>
      )}
      <button
        type="button"
        className={bufferStyles.microIconBtn}
        data-active={saved ? "true" : undefined}
        title={label}
        aria-label={label}
        aria-expanded={saveFormOpen}
        disabled={!draft || !userId}
        onClick={() => setSaveFormOpen(!saveFormOpen)}
      >
        {saved ? <BookmarkFilledIcon size={13} className={styles.savedIcon} /> : <BookmarkIcon size={13} />}
      </button>
    </>
  );
}

/** Inline form under the center bar: save a new scenario, or rename / refresh / compare a saved one. */
export function ScenarioSaveForm({ userId, draft }: SaveProps) {
  const open = useSiteScenarioStore((state) => state.saveFormOpen);
  if (!open || !draft || !userId) return null;
  const key = `${draft.center.join(",")}|${draft.radiiMeters.join(",")}|${draft.category ?? ""}`;
  return <ScenarioSaveFormBody key={key} userId={userId} draft={draft} />;
}

function ScenarioSaveFormBody({ userId, draft }: { userId: string; draft: ScenarioDraft }) {
  const list = useScenarioList(userId);
  const { save, update } = useScenarioMutations(userId);
  const setSaveFormOpen = useSiteScenarioStore((state) => state.setSaveFormOpen);
  const selectedIds = useSiteScenarioStore((state) => state.selectedIds);
  const toggleSelected = useSiteScenarioStore((state) => state.toggleSelected);
  const setListExpanded = useSiteScenarioStore((state) => state.setListExpanded);

  const saved = findSavedMatch(list.data ?? [], draft.center, draft.radiiMeters, draft.category);
  const [name, setName] = useState(saved?.name ?? suggestScenarioName(draft.placeLabel, draft.mode, draft.radiiMeters));
  const [note, setNote] = useState(saved?.note ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const pending = save.isPending || update.isPending;
  const error = save.error ?? update.error;
  const inCompare = saved ? selectedIds.includes(saved.id) : false;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const cleanNote = note.trim() || null;
    setMessage(null);
    if (saved) {
      update.mutate(
        {
          id: saved.id,
          patch: {
            name: cleanName,
            note: cleanNote,
            ringMetricMode: draft.ringMetricMode,
            asOfDate: draft.asOfDate,
            ...(draft.preview.length > 0 ? { preview: draft.preview } : {}),
          },
        },
        { onSuccess: () => setMessage("Đã cập nhật kịch bản.") },
      );
    } else {
      save.mutate(
        { draft, name: cleanName, note: cleanNote },
        {
          onSuccess: () => {
            setListExpanded(true);
            setSaveFormOpen(false);
          },
        },
      );
    }
  }

  return (
    <form className={styles.saveCard} onSubmit={handleSubmit} aria-label="Lưu kịch bản khảo sát">
      <label className={styles.field}>
        <span>Tên kịch bản</span>
        <input
          value={name}
          maxLength={120}
          required
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span>Ghi chú (tuỳ chọn)</span>
        <textarea
          value={note}
          maxLength={500}
          rows={2}
          placeholder="Mặt tiền, giá thuê, lưu ý thực địa…"
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      <div className={styles.configLine}>
        <span>{draft.mode === "single" ? "Đơn vòng" : "Đa vành đai"}</span>
        {draft.radiiMeters.map((radius, index) => (
          <span key={radius} className={styles.ringTag}>
            {draft.mode === "multi" && (
              <i
                className={styles.ringDot}
                style={{ backgroundColor: BUFFER_RING_COLORS[Math.min(index, BUFFER_RING_COLORS.length - 1)] }}
                aria-hidden="true"
              />
            )}
            {formatBufferRadius(radius)}
          </span>
        ))}
        <span>
          · {draft.mode === "multi" ? (draft.ringMetricMode === "band" ? "Từng vành · " : "Cộng dồn · ") : ""}
          {draft.category ?? "Tất cả ngành"}
        </span>
      </div>

      {error ? (
        <p role="alert" className={styles.formError}>
          {scenarioErrorMessage(error)}
        </p>
      ) : message ? (
        <p role="status" className={styles.formNote}>
          {message}
        </p>
      ) : saved ? (
        <p className={styles.formNote}>Vị trí này đã được lưu. Lưu lại sẽ cập nhật tên, ghi chú và số liệu.</p>
      ) : null}

      <div className={styles.formActions}>
        {saved && (
          <button
            type="button"
            className="gis-text-button"
            onClick={() => {
              setListExpanded(true);
              if (!inCompare) toggleSelected(saved.id);
            }}
            disabled={inCompare || (!inCompare && selectedIds.length >= 3)}
          >
            {inCompare ? "Đã chọn để so sánh" : "So sánh với…"}
          </button>
        )}
        <span className={styles.spacer} />
        <button
          type="button"
          className="gis-neutral-button gis-compact-button"
          onClick={() => setSaveFormOpen(false)}
        >
          Huỷ
        </button>
        <button type="submit" className="gis-primary-button gis-compact-button" disabled={pending || !name.trim()}>
          {pending ? "Đang lưu…" : saved ? "Cập nhật" : "Lưu"}
        </button>
      </div>
    </form>
  );
}
