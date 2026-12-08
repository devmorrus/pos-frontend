export type AnalyticsFilters = {
  startDate: string;
  endDate: string;
  outletId?: string;
};

export type AnalyticsNotice = { code: string; message: string };

export type AnalyticsMetrics = {
  grossRevenue: number;
  totalDiscount: number;
  totalRefund: number;
  netRevenue: number;
  transactionCount: number;
  netQty: number;
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPercentage: number | null;
  averageOrderValue: number | null;
  totalTax: number;
  totalServiceCharge: number;
};

export type AnalyticsProduct = {
  productId: string;
  productName: string;
  sku: string;
  netQty: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
};

export type AnalyticsCategory = {
  categoryId: string;
  categoryName: string;
  netQty: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  contributionPercentage: number | null;
};

export type AnalyticsOutlet = {
  outletId: string;
  outletName: string;
  transactionCount: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPercentage: number | null;
};

export type AnalyticsPeriod = {
  startDate: string;
  endDate: string;
  metrics: AnalyticsMetrics;
  topProducts: AnalyticsProduct[];
  categories: AnalyticsCategory[];
  outlets: AnalyticsOutlet[];
  notices: AnalyticsNotice[];
};

export type AnalyticsMetricChange = { difference: number; percentageChange: number | null };
export type AnalyticsComparison = {
  netRevenue: AnalyticsMetricChange;
  transactionCount: AnalyticsMetricChange;
  costOfGoodsSold: AnalyticsMetricChange;
  grossProfit: AnalyticsMetricChange;
  grossMarginPercentagePointChange: number | null;
};

export type AnalyticsSummary = {
  outletId: string | null;
  currency: string;
  timeZone: string;
  current: AnalyticsPeriod;
  previous: AnalyticsPeriod;
  comparison: AnalyticsComparison;
  dataLimitations: AnalyticsNotice[];
};

export type AiEvidence = { path: string; value: number };
export type AiInsight = { text: string; evidence: AiEvidence[] };
export type AiRecommendation = { action: string; reason: string; evidence: AiEvidence[] };
export type AiAnalysis = {
  status: "generated" | "no_activity" | "data_quality_issue" | string;
  generatedAt: string;
  model: string | null;
  analytics: AnalyticsSummary;
  summary: AiInsight;
  highlights: AiInsight[];
  recommendations: AiRecommendation[];
};
