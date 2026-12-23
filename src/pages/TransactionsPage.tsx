import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { ExportCsvButton } from '../components/transactions/ExportCsvButton'
import { SpendOverTimeChart } from '../components/transactions/SpendOverTimeChart'
import { TransactionFilters, type FilterState } from '../components/transactions/TransactionFilters'
import { TransactionTable } from '../components/transactions/TransactionTable'
import { useStats } from '../hooks/useStats'
import { useTransactions } from '../hooks/useTransactions'
import { isX402Payment } from '../lib/x402'
import { describeError } from '../lib/userMessage'

const PAGE_SIZE = 20
const X402_PARAM = 'x402'

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [filters, setFilters] = useState<FilterState>(() => (searchParams.get(X402_PARAM) === '1' ? { x402: true } : {}))
  const [offset, setOffset] = useState(0)

  const { x402, ...apiFilters } = filters
  const params = useMemo(() => ({ ...apiFilters, limit: PAGE_SIZE, offset }), [apiFilters, offset])
  const transactions = useTransactions(params)
  const stats = useStats({ start_date: apiFilters.start_date, end_date: apiFilters.end_date, bucket: 'day' })

  function handleFiltersChange(next: FilterState) {
    setFilters(next)
    setOffset(0)
    setSearchParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        if (next.x402) updated.set(X402_PARAM, '1')
        else updated.delete(X402_PARAM)
        return updated
      },
      { replace: true },
    )
  }

  const token = transactions.data?.items[0]?.token ?? 'native'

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
        page && <TransactionTable page={page} onPageChange={setOffset} />
      )}
    </div>
  )
}