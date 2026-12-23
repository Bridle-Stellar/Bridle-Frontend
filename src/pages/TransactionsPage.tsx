import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { ExportCsvButton } from '../components/transactions/ExportCsvButton'
import { SpendOverTimeChart } from '../components/transactions/SpendOverTimeChart'
import { CHART_RANGES, RANGE_DAYS, type ChartRange } from '../components/transactions/chartRange'
import { TransactionFilters, type FilterState } from '../components/transactions/TransactionFilters'
import { TransactionTable } from '../components/transactions/TransactionTable'
import { useStats } from '../hooks/useStats'
import { useTransactions } from '../hooks/useTransactions'
import { describeError } from '../lib/userMessage'

const PAGE_SIZE = 20
const DEFAULT_RANGE: ChartRange = '30d'

/** Returns the ISO date string for `days` days before now (at the start of that UTC day). */
function daysAgoISO(days: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - days)
  d.setUTCHours(0, 0, 0, 0)
  return d.toISOString()
}

function isChartRange(value: string | null): value is ChartRange {
  return CHART_RANGES.includes(value as ChartRange)
}

export function TransactionsPage() {
  const [filters, setFilters] = useState<FilterState>({})
  const [offset, setOffset] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()

  const rawRange = searchParams.get('chart_range')
  const chartRange: ChartRange = isChartRange(rawRange) ? rawRange : DEFAULT_RANGE

  function handleRangeChange(next: ChartRange) {
    setSearchParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        updated.set('chart_range', next)
        return updated
      },
      { replace: true },
    )
  }

  const params = useMemo(() => ({ ...filters, limit: PAGE_SIZE, offset }), [filters, offset])
  const transactions = useTransactions(params)

  const chartStartDate = filters.start_date ?? daysAgoISO(RANGE_DAYS[chartRange])
  const chartEndDate = filters.end_date
  const stats = useStats({ start_date: chartStartDate, end_date: chartEndDate, bucket: 'day' })

  function handleFiltersChange(next: FilterState) {
    setFilters(next)
    setOffset(0)
  }

  const token = transactions.data?.items[0]?.token ?? 'native'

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
        <LoadingState label="Loading transactions…" />
      ) : transactions.isError ? (
        <ErrorState message={describeError(transactions.error)} onRetry={() => transactions.refetch()} />
      ) : (
        transactions.data && <TransactionTable page={transactions.data} onPageChange={setOffset} />
      )}
    </div>
  )
}
