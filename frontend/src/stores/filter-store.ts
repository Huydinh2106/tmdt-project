import { create } from "zustand";

export type GeographicFilters = {
  place: string;
  region: string;
  category: string;
};

export const emptyFilters: GeographicFilters = { place: "", region: "", category: "" };

type FilterState = {
  filters: GeographicFilters;
  applyFilters: (filters: GeographicFilters) => void;
  clearFilters: () => void;
};

export const useFilterStore = create<FilterState>((set) => ({
  filters: emptyFilters,
  applyFilters: (filters) => set({ filters: { ...filters, place: filters.place.trim() } }),
  clearFilters: () => set({ filters: emptyFilters }),
}));
