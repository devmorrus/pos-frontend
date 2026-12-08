import { apiClient } from "../../../api/client";
import type { AiAnalysis, AnalyticsFilters, AnalyticsSummary } from "../types/analytics";

function query(filters: AnalyticsFilters) {
  const params = new URLSearchParams({ startDate: filters.startDate, endDate: filters.endDate });
  if (filters.outletId) params.set("outletId", filters.outletId);
  return params.toString();
}

export function getAnalyticsSummary(filters: AnalyticsFilters) {
  return apiClient.get<AnalyticsSummary>(`/api/analytics/summary?${query(filters)}`);
}

export function createAiAnalysis(filters: AnalyticsFilters) {
  return apiClient.post<AiAnalysis>("/api/analytics/analysis", filters);
}
