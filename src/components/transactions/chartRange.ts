export const CHART_RANGES = ['7d', '30d', '90d'] as const
export type ChartRange = (typeof CHART_RANGES)[number]

export const RANGE_LABELS: Record<ChartRange, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
}

export const RANGE_DAYS: Record<ChartRange, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
}
