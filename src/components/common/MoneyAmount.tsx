import { formatMoney } from '../../lib/decimal'
import { isKnownToken } from '../../lib/tokens'
import { UnverifiedDecimalsBadge } from './UnverifiedDecimalsBadge'

/**
 * Every rendered amount goes through here — never print a bare number for money.
 * Amounts in a token with unverified decimals are shown in raw units with a visible badge.
 */
export function MoneyAmount({ amount, token, className }: { amount: number | string; token: string; className?: string }) {
  return (
    <span className={className}>
      {formatMoney(amount, token)}
      {!isKnownToken(token) && <UnverifiedDecimalsBadge />}
    </span>
  )
}
