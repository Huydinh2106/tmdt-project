"use client";

import { ChevronDown, ListFilter, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { emptyFilters, useFilterStore, type GeographicFilters } from "@/stores/filter-store";

function FilterEditor({ filters, regions, categories }: {
  filters: GeographicFilters;
  regions: string[];
  categories: string[];
}) {
  const [draft, setDraft] = useState(filters);
  const apply = useFilterStore((state) => state.applyFilters);
  const clear = useFilterStore((state) => state.clearFilters);

  return (
    <form className="gis-filter-form" onSubmit={(event) => { event.preventDefault(); apply(draft); }}>
      <label>
        <span>Địa danh hoặc mã</span>
        <span className="gis-field">
          <Search size={15} aria-hidden="true" />
          <input name="place" type="search" autoComplete="off" placeholder="Ví dụ, Cần Thơ…" value={draft.place}
            onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
        </span>
      </label>
      {(regions.length > 0 || draft.region) && (
        <label>
          <span>Khu vực</span>
          <span className="gis-field">
            <select name="region" value={draft.region} onChange={(event) => setDraft({ ...draft, region: event.target.value })}>
              <option value="">Tất cả khu vực</option>
              {draft.region && !regions.includes(draft.region) && <option value={draft.region}>{draft.region}</option>}
              {regions.map((region) => <option key={region} value={region}>{region}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" className="gis-select-chevron" />
          </span>
        </label>
      )}
      <label>
        <span>Nhóm điểm quan tâm</span>
        <span className="gis-field">
          <select name="category" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>
            <option value="">Tất cả nhóm</option>
            {draft.category && !categories.includes(draft.category) && <option value={draft.category}>{draft.category}</option>}
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" className="gis-select-chevron" />
        </span>
      </label>
      <div className="gis-filter-actions">
        <button type="submit" className="gis-primary-button"><ListFilter size={15} aria-hidden="true" /> Áp dụng bộ lọc</button>
        <button type="button" className="gis-icon gis-neutral-button" title="Xóa bộ lọc" aria-label="Xóa bộ lọc"
          onClick={() => { setDraft(emptyFilters); clear(); }}><RotateCcw size={16} aria-hidden="true" /></button>
      </div>
    </form>
  );
}

export function FilterPanel({ regions, categories }: { regions: string[]; categories: string[] }) {
  const filters = useFilterStore((state) => state.filters);
  const count = Object.values(filters).filter(Boolean).length;

  return (
    <section aria-labelledby="filters-heading" className="gis-filter-section">
      <div className="gis-section-heading">
        <ListFilter size={17} aria-hidden="true" />
        <h2 id="filters-heading">Bộ lọc</h2>
        {count > 0 && <span className="gis-counter" aria-label={`${count} điều kiện đang áp dụng`}>{count}</span>}
      </div>
      <FilterEditor filters={filters} regions={regions} categories={categories} />
    </section>
  );
}
