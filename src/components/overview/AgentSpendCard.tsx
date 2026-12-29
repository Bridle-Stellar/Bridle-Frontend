import Decimal from 'decimal.js'
import { useTranslation } from '../../hooks/useTranslation'
import type { AgentSpend } from '../../lib/agentSpend'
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

export function AgentSpendCard({ rows, token, cap, truncated, countedPayments, totalPayments }: AgentSpendCardProps) {
  const { t, rich } = useTranslation()

  return (
    <Card title={t('agentSpend.title')}>
      <p className="mb-3 text-sm text-ink-muted">
        {rich('agentSpend.sharedCap', { amount: <MoneyAmount amount={cap} token={token} /> })}
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('agentSpend.noAgents')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const share = shareOfDenominator(row.total, shareDenominator)
            return (
              <li key={row.agent ?? 'unattributed'} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className={row.agent ? 'truncate font-mono text-xs text-ink' : 'text-ink'} title={row.agent ?? undefined}>
                    {row.agent ? shortenAddress(row.agent, 6, 6) : t('agentSpend.unattributed')}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {t(row.paymentCount === 1 ? 'agentSpend.onePayment' : 'agentSpend.manyPayments', { count: row.paymentCount })}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <MoneyAmount amount={row.total} token={token} className="font-medium text-ink" />
                  {share && <span className="block text-xs text-ink-muted">{t('agentSpend.shareOfCap', { share })}</span>}
                </p>
              </li>
            )
          })}
        </ul>
      )}

      {isToday && !isLoading && !error && truncated && (
        <p role="note" className="mt-3 rounded-md border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
          {t('agentSpend.truncated', { counted: countedPayments, total: totalPayments })}
        </p>
      )}
    </Card>
  )
}
