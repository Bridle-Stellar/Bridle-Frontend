import type { TransactionPage } from '../../api/types'
import { sumAmounts } from '../../lib/decimal'
import { MoneyAmount } from '../common/MoneyAmount'

/**
 * Shows the total row count and total approved spend for the current filter.
 * Count comes from `page.total` (all matching rows, across all pages).
 * Amount is the sum of approved transactions on the current page only —
 * the label says "(this page)" so owners aren't misled when paging.
 */
export function FilterSummaryBar({ page }: { page: TransactionPage }) {
  const approvedAmounts = page.items.filter((tx) => tx.status === 'approved').map((tx) => tx.amount)
  const pageTotal = sumAmounts(approvedAmounts)
  const token = page.items.find((tx) => tx.status === 'approved')?.token ?? page.items[0]?.token ?? 'native'

  if (page.total === 0) return null

  return (
    <div
      className="flex flex-wrap gap-x-6 gap-y-1 rounded-md bg-paper-muted px-4 py-2 text-sm text-ink-muted"
      data-testid="filter-summary"
    >
      <span>
        <span className="font-medium text-ink">{page.total}</span>{' '}
        {page.total === 1 ? 'transaction' : 'transactions'} matched
      </span>
      {approvedAmounts.length > 0 && (
        <span>
          <span className="font-medium text-ink">
            <MoneyAmount amount={pageTotal} token={token} />
          </span>{' '}
          approved (this page)
        </span>
      )}
    </div>
  )
}
