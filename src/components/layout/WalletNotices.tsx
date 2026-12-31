import { useWallet } from '../../context/walletState'
import { focusRegion } from '../../lib/focus'

/** Plain-language banners for wallet changes made in Freighter mid-session and idle timeout warnings. */
export function WalletNotices() {
  const { locked, notice, dismissNotice, idleWarningSeconds, stayConnected, disconnect } = useWallet()
  if (!locked && !notice && idleWarningSeconds === null) return null

  return (
    <div className="mb-4 space-y-2">
      {idleWarningSeconds !== null && (
        <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-warning bg-warning-soft p-4 text-sm">
          <div>
            <p className="font-medium text-ink">Session timing out soon</p>
            <p className="mt-1 text-ink-muted">
              You'll be disconnected in {idleWarningSeconds}s due to inactivity. This only clears the dashboard session and does not affect Freighter.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={stayConnected}
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-on-accent hover:bg-accent-hover"
            >
              Stay connected
            </button>
            <button
              type="button"
              onClick={disconnect}
              className="rounded-md px-2 py-1.5 text-sm font-medium text-ink-muted hover:bg-paper"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}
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
