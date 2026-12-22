import { useNicknames } from '../../hooks/useNicknames'
import { shortenAddress } from '../../lib/format'

interface AddressLabelProps {
  address: string
  /** Number of leading/trailing chars when shortening. Ignored if `full` is true. */
  head?: number
  tail?: number
  /** Show the full address instead of shortening it. */
  full?: boolean
  className?: string
}

/**
 * Displays a local-only nickname (if set) next to the Stellar address.
 */
export function AddressLabel({ address, head = 6, tail = 4, full = false, className = '' }: AddressLabelProps) {
  const { getNickname } = useNicknames()
  const nickname = getNickname(address)
  const formatted = full ? address : shortenAddress(address, head, tail)

  if (!nickname) {
    return (
      <span className={`font-mono ${className}`.trim()} title={address}>
        {formatted}
      </span>
    )
  }

  return (
    <span className={`inline-flex items-baseline gap-1.5 min-w-0 ${className}`.trim()} title={address}>
      <span className="truncate font-sans font-medium text-ink">{nickname}</span>
      <span className="shrink-0 font-mono text-xs text-ink-muted">{formatted}</span>
    </span>
  )
}
