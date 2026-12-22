import Decimal from 'decimal.js'
import type { AgentSpend } from '../../lib/agentSpend'
import { AddressLabel } from '../common/AddressLabel'
import { Card } from '../common/Card'
import { MoneyAmount } from '../common/MoneyAmount'

interface AgentSpendCardProps {
  rows: AgentSpend[]
  token: string
  /** The shared daily cap, smallest units. */
  cap: number | string
  truncated: boolean
  countedPayments: number
  totalPayments: number
}

function shareOfCap(total: string, cap: number | string): string | null {
  const capDecimal = new Decimal(cap)
  if (capDecimal.lessThanOrEqualTo(0)) return null
  return `${new Decimal(total).div(capDecimal).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)}%`
}

export function AgentSpendCard({ rows, token, cap, truncated, countedPayments, totalPayments }: AgentSpendCardProps) {
  return (
    <Card title="Spent today, by agent">
      <p className="mb-3 text-sm text-ink-muted">
        All agents share one daily cap of <MoneyAmount amount={cap} token={token} />.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">No agents registered.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const share = shareOfCap(row.total, cap)
            return (
              <li key={row.agent ?? 'unattributed'} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className={row.agent ? 'truncate text-xs text-ink' : 'text-ink'} title={row.agent ?? undefined}>
                    {row.agent ? <AddressLabel address={row.agent} head={6} tail={6} /> : 'Not attributed to an agent'}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {row.paymentCount} {row.paymentCount === 1 ? 'payment' : 'payments'}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <MoneyAmount amount={row.total} token={token} className="font-medium text-ink" />
                  {share && <span className="block text-xs text-ink-muted">{share} of cap</span>}
                </p>
              </li>
            )
          })}
        </ul>
      )}
      {truncated && (
        <p role="note" className="mt-3 rounded-md border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
          Counted from the {countedPayments} most recent of {totalPayments} approved payments today, so these totals may be
          low. The total under "Today's spending" is exact.
        </p>
      )}
    </Card>
  )
}
