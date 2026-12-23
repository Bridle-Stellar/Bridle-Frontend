import { useMemo, useState } from 'react'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { ExportCsvButton } from '../components/transactions/ExportCsvButton'
import { SpendOverTimeChart } from '../components/transactions/SpendOverTimeChart'
import { TransactionFilters, type FilterState } from '../components/transactions/TransactionFilters'
import { TransactionTable } from '../components/transactions/TransactionTable'
import { useStats } from '../hooks/useStats'
import { useTransactions } from '../hooks/useTransactions'
import { describeError } from '../lib/userMessage'

const PAGE_SIZE = 20

export function TransactionsPage() {
  const [filters, setFilters] = useState<FilterState>({})
  const [offset, setOffset] = useState(0)

  const params = useMemo(() => ({ ...filters, limit: PAGE_SIZE, offset }), [filters, offset])
  const transactions = useTransactions(params)
  const stats = useStats({ start_date: filters.start_date, end_date: filters.end_date, bucket: 'day' })

  function handleFiltersChange(next: FilterState) {
    setFilters(next)
    setOffset(0)
  }

  const token = transactions.data?.items[0]?.token ?? 'native'
  // While a changed filter loads, `data` is still the previous result, so an
  // empty page then doesn't mean there is no history.
  const hasFilters =
    Boolean(filters.status || filters.destination || filters.start_date || filters.end_date) || transactions.isPlaceholderData

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-lg font-semibold text-ink">Transaction history</h1>
        <ExportCsvButton filters={filters} />
      </div>

      {stats.isLoading ? (
        <LoadingState label="Loading chart…" />
      ) : stats.isError ? (
        <ErrorState message="Couldn't load the spend chart." onRetry={() => stats.refetch()} />
      ) : (
        stats.data && <SpendOverTimeChart buckets={stats.data.over_time} token={token} />
      )}

      <TransactionFilters value={filters} onChange={handleFiltersChange} />

      {transactions.isLoading ? (
        <LoadingState label="Loading transactions…" />
      ) : transactions.isError ? (
        <ErrorState message={describeError(transactions.error)} onRetry={() => transactions.refetch()} />
      ) : (
        transactions.data && (
          <TransactionTable
            page={transactions.data}
            onPageChange={setOffset}
            hasFilters={hasFilters}
            onClearFilters={() => handleFiltersChange({})}
          />
        )
      )}
    </div>
  )
}
