import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '../components/common/ErrorState'
import { CardSkeleton, TransactionTableSkeleton } from '../components/common/Skeleton'
import { ExportCsvButton } from '../components/transactions/ExportCsvButton'
import { FilterSummaryBar } from '../components/transactions/FilterSummaryBar'
import { SpendOverTimeChart } from '../components/transactions/SpendOverTimeChart'
import { CHART_RANGES, RANGE_DAYS, type ChartRange } from '../components/transactions/chartRange'
import { TransactionFilters, type FilterState } from '../components/transactions/TransactionFilters'
import { TransactionTable } from '../components/transactions/TransactionTable'
import { useStats } from '../hooks/useStats'
import { useTransactions } from '../hooks/useTransactions'
import { isX402Payment } from '../lib/x402'
import { describeError } from '../lib/userMessage'
import { filtersToSearchParams, parseTransactionFilters } from '../lib/transactionFilters'

const SpendOverTimeChart = lazy(() =>
  import('../components/transactions/SpendOverTimeChart').then((m) => ({ default: m.SpendOverTimeChart })),
)

const PAGE_SIZE = 20
const X402_PARAM = 'x402'

function ChartFallback() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <LoadingState label="Loading chart..." />
    </div>
  )
}

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
 
  const { filters, offset } = parseTransactionFilters(searchParams)  
  const { x402, ...apiFilters } = filters
  const params = useMemo(() => ({ ...apiFilters, limit: PAGE_SIZE, offset }), [apiFilters, offset])
  const transactions = useTransactions(params)
  const stats = useStats({ start_date: apiFilters.start_date, end_date: apiFilters.end_date, bucket: 'day' })

  function handleFiltersChange(next: FilterState) {
    setSearchParams(filtersToSearchParams(next, 0))
  }

  function handlePageChange(nextOffset: number) {
    setSearchParams(filtersToSearchParams(filters, nextOffset))
  }

  const token = transactions.data?.items[0]?.token ?? 'native'
  // While a changed filter loads, `data` is still the previous result, so an
  // empty page then doesn't mean there is no history.
  const hasFilters =
    Boolean(filters.status || filters.destination || filters.start_date || filters.end_date) || transactions.isPlaceholderData

  const page = useMemo(() => {
    const data = transactions.data
    if (!data || !x402) return data
    const items = data.items.filter(isX402Payment)
    return { ...data, items, total: items.length, offset: 0 }
  }, [transactions.data, x402])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-lg font-semibold text-ink">Transaction history</h1>
        <ExportCsvButton filters={apiFilters} />
      </div>

      {stats.isLoading ? (
        <CardSkeleton title="Spend over time (approved)" label="Loading chart…" lines={['h-64 w-full']} />
      ) : stats.isError ? (
        <ErrorState message="Couldn't load the spend chart." onRetry={() => stats.refetch()} />
      ) : (
        stats.data && (
          <SpendOverTimeChart
            buckets={stats.data.over_time}
            token={token}
            range={chartRange}
            onRangeChange={handleRangeChange}
          />
        )
      )}

      <TransactionFilters value={filters} onChange={handleFiltersChange} />

      {transactions.isLoading ? (
        <TransactionTableSkeleton label="Loading transactions…" />
      ) : transactions.isError ? (
        <ErrorState message={describeError(transactions.error)} onRetry={() => transactions.refetch()} />
      ) : (
        page && <TransactionTable page={page} onPageChange={handlePageChange} />
      )}
    </div>
  )
}