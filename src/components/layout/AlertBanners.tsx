import { Link } from 'react-router-dom'
import { useAlerts } from '../../hooks/useAlerts'
import { focusRegion } from '../../lib/focus'
import { MoneyAmount } from '../common/MoneyAmount'

function DismissButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        // This button disappears with its alert.
        focusRegion()
        onClick()
      }}
      aria-label={label}
      className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-ink-muted hover:bg-paper"
    >
      Dismiss
    </button>
  )
}

/** In-app alerts shown on every screen: spend nearing the daily cap, and emergency-stop changes. */
export function AlertBanners() {
  const { spend, killSwitch } = useAlerts()
  if (!spend && !killSwitch) return null

  return (
    <div className="mb-4 space-y-2">
      {killSwitch && (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-lg border p-4 text-sm ${
            killSwitch.active ? 'border-blocked bg-blocked-soft' : 'border-healthy bg-healthy-soft'
          }`}
        >
          <div>
            <p className="font-medium text-ink">{killSwitch.active ? 'The emergency stop was turned on' : 'The emergency stop was turned off'}</p>
            <p className="mt-1 text-ink-muted">
              {killSwitch.active
                ? 'All agent spending is halted until it is turned off again.'
                : 'Agents can spend again, within your allowlist and limits.'}{' '}
              <Link to="/policy" className="font-medium text-accent hover:text-accent-hover">
                Review policy
              </Link>
            </p>
          </div>
          <DismissButton onClick={killSwitch.dismiss} label="Dismiss emergency stop alert" />
        </div>
      )}
      {spend && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-lg border border-warning bg-warning-soft p-4 text-sm">
          <div>
            <p className="font-medium text-ink">
              {spend.percent >= 100 ? "Today's daily cap is used up" : `${spend.percent}% of today's daily cap is used`}
            </p>
            <p className="mt-1 text-ink-muted">
              <MoneyAmount amount={spend.spent} token={spend.token} /> of <MoneyAmount amount={spend.cap} token={spend.token} /> spent.
              Payments that would go over the cap are blocked until the day resets at 00:00 UTC. This alert is set
              at {spend.threshold}% in{' '}
              <Link to="/settings" className="font-medium text-accent hover:text-accent-hover">
                Settings
              </Link>
              .
            </p>
          </div>
          <DismissButton onClick={spend.dismiss} label="Dismiss spend alert" />
        </div>
      )}
    </div>
  )
}
