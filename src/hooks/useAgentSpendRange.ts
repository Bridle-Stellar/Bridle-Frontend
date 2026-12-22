import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../api/queryKeys'
import { getSpendSummary } from '../api/transactions'
import { rangeBoundsIso, type AgentSpendRange } from '../lib/agentSpend'

interface UseAgentSpendRangeOptions {
  enabled?: boolean
}

/**
 * Fetches spend summary (including per-agent totals) for a chosen UTC range
 * from Bridle Backend's `/transactions/summary` endpoint.
 */
export function useAgentSpendRange(range: AgentSpendRange, options: UseAgentSpendRangeOptions = {}) {
  const bounds = useMemo(() => rangeBoundsIso(range), [range])
  return useQuery({
    queryKey: queryKeys.spendSummaryRange(bounds),
    queryFn: () => getSpendSummary(bounds),
    enabled: options.enabled ?? true,
    staleTime: 10_000,
  })
}
