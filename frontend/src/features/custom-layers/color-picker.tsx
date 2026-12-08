"use client";

import { CheckIcon } from "@/components/icons";
import { CUSTOM_LAYER_PALETTE } from "./repository";

/** Hàng ô màu gợi ý + ô chọn màu tùy ý. */
export function LayerColorPicker({ value, onChange, disabled, label }: {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
  label: string;
}) {
  const current = value.toLowerCase();
  const isCustom = !CUSTOM_LAYER_PALETTE.includes(current);

  return (
    <div role="radiogroup" aria-label={label} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.3rem" }}>
      {CUSTOM_LAYER_PALETTE.map((color) => {
        const selected = color === current;
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`Màu ${color}`}
            title={color}
            disabled={disabled}
            onClick={() => onChange(color)}
            style={{
              display: "grid",
              placeItems: "center",
              width: "1.42rem",
              height: "1.42rem",
              borderRadius: "999px",
              background: color,
              color: "#ffffff",
              boxShadow: selected ? `0 0 0 2px var(--gis-surface, #fff), 0 0 0 3.5px ${color}` : "inset 0 0 0 1px rgb(0 0 0 / 0.12)",
              cursor: disabled ? "not-allowed" : "pointer",
            }}
          >
            {selected && <CheckIcon size={12} />}
          </button>
        );
      })}
      <label
        title="Chọn màu khác"
        style={{
          position: "relative",
          display: "grid",
          placeItems: "center",
          width: "1.42rem",
          height: "1.42rem",
          borderRadius: "999px",
          background: isCustom ? current : "conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)",
          boxShadow: isCustom ? `0 0 0 2px var(--gis-surface, #fff), 0 0 0 3.5px ${current}` : "inset 0 0 0 1px rgb(0 0 0 / 0.12)",
          cursor: disabled ? "not-allowed" : "pointer",
          color: "#ffffff",
        }}
      >
        {isCustom && <CheckIcon size={12} />}
        <input
          type="color"
          aria-label="Chọn màu khác"
          value={current}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "inherit" }}
        />
      </label>
    </div>
  );
}
