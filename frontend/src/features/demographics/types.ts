export type DemographicRecord = {
  id: string;
  adminUnitId: string;
  periodStart: string;
  periodEnd: string;
  source: string;
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
};
