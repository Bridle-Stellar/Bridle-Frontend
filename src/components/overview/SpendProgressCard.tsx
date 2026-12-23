import type { SpendSummary } from '../../api/types'
import { useTranslation } from '../../hooks/useTranslation'
import { spentFraction } from '../../lib/decimal'
import { Card } from '../common/Card'
import { MoneyAmount } from '../common/MoneyAmount'
import { SpendProgressBar } from '../common/SpendProgressBar'

export function SpendProgressCard({ summary }: { summary: SpendSummary }) {
  const { t, rich } = useTranslation()
  const fraction = spentFraction(summary.total_spent, summary.cap)

  return (
    <Card title={t('spending.title')}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-2xl font-semibold text-ink">
          <MoneyAmount amount={summary.total_spent} token={summary.token} />
        </p>
        <p className="text-sm text-ink-muted">
          {rich('spending.ofDailyCap', { amount: <MoneyAmount amount={summary.cap} token={summary.token} /> })}
        </p>
      </div>
      <SpendProgressBar fraction={fraction} />
      <p className="mt-3 text-sm text-ink-muted">
        {rich('spending.remaining', { amount: <MoneyAmount amount={summary.remaining} token={summary.token} /> })}
      </p>
    </Card>
  )
}
