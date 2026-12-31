import type { TransactionOut } from '../../api/types'
import { useTranslation } from '../../hooks/useTranslation'
import { shortenAddress } from '../../lib/format'
import { describeRejection, helpUrlForRejection } from '../../lib/rejectionReasons'
import { Card } from '../common/Card'
import { FixShortcutLink } from '../common/FixShortcutLink'
import { MoneyAmount } from '../common/MoneyAmount'
import { RelativeTime } from '../common/RelativeTime'

/** "A blocked spend the owner doesn't know about is a support problem waiting to happen" — so this is always visible, not tucked into the transaction log. */
export function LastRejectionCard({ transaction }: { transaction: TransactionOut | null }) {
  const { t, rich } = useTranslation()

  if (!transaction) {
    return (
      <Card title={t('lastRejection.title')}>
        <p className="text-sm text-healthy">{t('lastRejection.none')}</p>
      </Card>
    )
  }

  const description = getRejectionDescription(transaction.rejection_reason)
  const hasFixShortcut = fixShortcutFor(transaction) !== null

  return (
    <Card title={t('lastRejection.title')} className="border-warning">
      <p className="text-sm font-medium text-ink">{describeRejection(transaction.rejection_reason)}</p>
      <a
        href={helpUrlForRejection(transaction.rejection_reason)}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-block text-sm font-medium text-accent hover:underline"
      >
        {t('lastRejection.learnMore')}
      </a>
      <p className="mt-2 text-sm text-ink-muted">
        {rich('lastRejection.detail', {
          amount: <MoneyAmount amount={transaction.amount} token={transaction.token} />,
          destination: shortenAddress(transaction.destination),
          time: <RelativeTime iso={transaction.created_at} />,
        })}
      </p>
      <FixShortcutLink transaction={transaction} className="mt-3 inline-block text-sm" />
      {!hasFixShortcut && description.linkTo && (
        <Link to={description.linkTo} className="mt-3 inline-block text-sm font-medium text-accent hover:text-accent-hover">
          Review policy →
        </Link>
      )}
    </Card>
  )
}
