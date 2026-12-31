import { Link } from 'react-router-dom'
import type { TransactionOut } from '../../api/types'
import { useTranslation } from '../../hooks/useTranslation'
import { shortenAddress } from '../../lib/format'
import { describeRejection } from '../../lib/rejectionReasons'
import { AddressLabel } from '../common/AddressLabel'
import { Card } from '../common/Card'
import { FirstStepsHint } from '../common/FirstStepsHint'
import { MoneyAmount } from '../common/MoneyAmount'
import { RelativeTime } from '../common/RelativeTime'
import { StatusPill } from '../common/StatusPill'
import { X402Badge } from '../common/X402Badge'
import { isX402Payment } from '../../lib/x402'

export function RecentActivityList({ transactions }: { transactions: TransactionOut[] }) {
  const { t } = useTranslation()

  return (
    <Card
      title={t('activity.title')}
      action={
        <Link to="/transactions" className="text-sm font-medium text-accent hover:text-accent-hover">
          {t('activity.viewAll')}
        </Link>
      }
    >
      {transactions.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('activity.none')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {transactions.map((tx) => (
            <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <StatusPill status={tx.status} />
                  {isX402Payment(tx) && <X402Badge />}
                  <span className="truncate font-medium text-ink">
                    <MoneyAmount amount={tx.amount} token={tx.token} />
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {t('activity.to', { destination: shortenAddress(tx.destination) })}
                  {tx.status === 'rejected' && ` · ${describeRejection(tx.rejection_reason)}`}
                </p>
              </div>
              <RelativeTime iso={tx.created_at} className="shrink-0 text-xs text-ink-muted" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
