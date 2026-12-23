import type { TransactionOut } from '../../api/types'
import { Link } from 'react-router-dom'
import { fixShortcutFor } from '../../lib/blockedFix'
import { formatRelativeTime, shortenAddress } from '../../lib/format'
import { getRejectionDescription } from '../../lib/rejectionReasons'
import { Card } from '../common/Card'
import { FixShortcutLink } from '../common/FixShortcutLink'
import { MoneyAmount } from '../common/MoneyAmount'

/** "A blocked spend the owner doesn't know about is a support problem waiting to happen" — so this is always visible, not tucked into the transaction log. */
export function LastRejectionCard({ transaction }: { transaction: TransactionOut | null }) {
  if (!transaction) {
    return (
      <Card title="Most recent blocked payment">
        <p className="text-sm text-healthy">No blocked payments — everything the agent has tried has gone through.</p>
      </Card>
    )
  }

  const description = getRejectionDescription(transaction.rejection_reason)
  const hasFixShortcut = fixShortcutFor(transaction) !== null

  return (
    <Card title="Most recent blocked payment" className="border-warning">
      <p className="text-sm font-medium text-ink">{description.title}</p>
      <p className="mt-1 text-sm text-ink-muted">{description.help}</p>
      <p className="mt-2 text-sm text-ink-muted">
        <MoneyAmount amount={transaction.amount} token={transaction.token} /> to {shortenAddress(transaction.destination)} ·{' '}
        {formatRelativeTime(transaction.created_at)}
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
