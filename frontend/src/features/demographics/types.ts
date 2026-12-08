export type DemographicRecord = {
  id: string;
  adminUnitId: string;
  adminUnitName?: string | null;
  periodStart: string;
  periodEnd: string;
  source: string;
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
  isHistoricalPredecessor?: boolean;
};

export type DemographicBoundaryChange = {
  effectiveOn: string;
  changeType: string;
  predecessorCount: number;
  isOneToOne: boolean;
  predecessorId: string | null;
  predecessorCode: string | null;
  predecessorName: string | null;
  source: string | null;
};

export type UnitDemographicsBundle = {
  unitId: string;
  boundaryChange: DemographicBoundaryChange | null;
  records: DemographicRecord[];
};
