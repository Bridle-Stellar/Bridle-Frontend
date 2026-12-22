import Decimal from 'decimal.js'
import { sumAgentSpend, type AgentSpend, type AgentSpendRange } from '../../lib/agentSpend'
import { shortenAddress } from '../../lib/format'
import { describeError } from '../../lib/userMessage'
import { Card } from '../common/Card'
import { ErrorState } from '../common/ErrorState'
import { LoadingState } from '../common/LoadingState'
import { MoneyAmount } from '../common/MoneyAmount'

const RANGE_OPTIONS: { value: AgentSpendRange; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
]

const RANGE_TITLE: Record<AgentSpendRange, string> = {
  today: 'Spent today, by agent',
  '7d': 'Spent in last 7 days, by agent',
  '30d': 'Spent in last 30 days, by agent',
}

interface AgentSpendCardProps {
  rows: AgentSpend[]
  token: string
  /** The shared daily cap, smallest units (used when range is 'today'). */
  cap: number | string
  truncated: boolean
  countedPayments: number
  totalPayments: number
  range?: AgentSpendRange
  onRangeChange?: (range: AgentSpendRange) => void
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  /** Total spent across the chosen range (smallest units), if known. */
  rangeTotal?: number | string
}

function shareOfDenominator(total: string, denominator: number | string): string | null {
  const denomDecimal = new Decimal(denominator)
  if (denomDecimal.lessThanOrEqualTo(0)) return null
  return `${new Decimal(total).div(denomDecimal).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)}%`
}

export function AgentSpendCard({
  rows,
  token,
  cap,
  truncated,
  countedPayments,
  totalPayments,
  range = 'today',
  onRangeChange,
  isLoading = false,
  error,
  onRetry,
  rangeTotal,
}: AgentSpendCardProps) {
  const isToday = range === 'today'
  const effectiveRangeTotal = rangeTotal !== undefined ? new Decimal(rangeTotal).toFixed(0) : sumAgentSpend(rows)
  const shareDenominator = isToday ? cap : effectiveRangeTotal
  const shareLabel = isToday ? 'of cap' : 'of total'

  const rangeSelector = onRangeChange ? (
    <div role="group" aria-label="Time range" className="inline-flex rounded-md border border-border bg-paper-muted p-0.5 text-xs">
      {RANGE_OPTIONS.map((option) => {
        const active = option.value === range
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onRangeChange(option.value)}
            className={`rounded px-2.5 py-1 transition-colors ${
              active ? 'bg-paper font-medium text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  ) : undefined

  return (
    <Card title={RANGE_TITLE[range]} action={rangeSelector}>
      {isToday ? (
        <p className="mb-3 text-sm text-ink-muted">
          All agents share one daily cap of <MoneyAmount amount={cap} token={token} />.
        </p>
      ) : (
        !isLoading &&
        !error && (
          <p className="mb-3 text-sm text-ink-muted">
            Total spent in this range: <MoneyAmount amount={effectiveRangeTotal} token={token} />.
          </p>
        )
      )}

      {isLoading ? (
        <LoadingState label="Adding up spend by agent…" />
      ) : error ? (
        <ErrorState message={describeError(error)} onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-muted">No agents registered.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const share = shareOfDenominator(row.total, shareDenominator)
            return (
              <li key={row.agent ?? 'unattributed'} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className={row.agent ? 'truncate font-mono text-xs text-ink' : 'text-ink'} title={row.agent ?? undefined}>
                    {row.agent ? shortenAddress(row.agent, 6, 6) : 'Not attributed to an agent'}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {row.paymentCount} {row.paymentCount === 1 ? 'payment' : 'payments'}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <MoneyAmount amount={row.total} token={token} className="font-medium text-ink" />
                  {share && (
                    <span className="block text-xs text-ink-muted">
                      {share} {shareLabel}
                    </span>
                  )}
                </p>
              </li>
            )
          })}
        </ul>
      )}

      {isToday && !isLoading && !error && truncated && (
        <p role="note" className="mt-3 rounded-md border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
          Counted from the {countedPayments} most recent of {totalPayments} approved payments today, so these totals may be
          low. The total under "Today's spending" is exact.
        </p>
      )}
    </Card>
  )
}
