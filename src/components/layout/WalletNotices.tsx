import { useWallet } from '../../context/walletState'
import { focusRegion } from '../../lib/focus'

/** Plain-language banners for wallet changes made in Freighter mid-session. */
export function WalletNotices() {
  const { locked, notice, dismissNotice } = useWallet()
  if (!locked && !notice) return null

  return (
    <div className="mb-4 space-y-2">
      {locked && (
        <div role="status" className="rounded-lg border border-warning bg-warning-soft p-4 text-sm">
          <p className="font-medium text-ink">Freighter is locked</p>
          <p className="mt-1 text-ink-muted">
            You can keep viewing activity. To change policy, open the Freighter extension and unlock it. Signing is blocked until then.
          </p>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-lg border border-accent bg-accent-soft p-4 text-sm">
          <p className="text-ink">{notice}</p>
          <button
            type="button"
            onClick={() => {
              focusRegion()
              dismissNotice()
            }}
            className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-accent hover:bg-paper"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}
