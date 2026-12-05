import { startOfUtcDayIso } from '../lib/agentSpend'
import { useTransactions } from './useTransactions'

/** Bridle Backend's largest allowed page size for GET /transactions. */
export const AGENT_SPEND_PAGE_LIMIT = 200

/**
 * Today's approved payments, for the per-agent breakdown. Bridle Backend
 * has no per-agent totals or agent filter, so this adds up one page of
 * rows in the browser. If there are more approved payments today than one
 * page holds, `truncated` is true and the totals are a lower bound.
 */
export function useAgentSpendToday() {
  const query = useTransactions({ status: 'approved', start_date: startOfUtcDayIso(), limit: AGENT_SPEND_PAGE_LIMIT })
  const page = query.data
  return {
    ...query,
    transactions: page?.items ?? [],
    totalApprovedToday: page?.total ?? 0,
    truncated: page ? page.total > page.items.length : false,
  }
}
