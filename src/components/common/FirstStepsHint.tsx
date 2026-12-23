import { Link } from 'react-router-dom'
import { DEMO_MODE } from '../../demo/demoMode'

const LIVE_DEMO_URL = 'https://bridle-stellar.github.io/Bridle-Frontend/'
const LINK_CLASS = 'font-medium text-accent underline hover:text-accent-hover'

/** What a new owner can do next, shown where payments would be listed before there are any. */
export function FirstStepsHint() {
  return (
    <div className="mt-1 space-y-1 text-sm text-ink-muted">
      <p>
        <Link to="/settings" className={LINK_CLASS}>
          Register your agent
        </Link>{' '}
        and{' '}
        <Link to="/policy" className={LINK_CLASS}>
          set its spending limits
        </Link>{' '}
        to get started.
      </p>
      {!DEMO_MODE && (
        <p>
          Want to look around first? Try the{' '}
          <a href={LIVE_DEMO_URL} target="_blank" rel="noreferrer" className={LINK_CLASS}>
            demo (opens in a new tab)
          </a>
          . It uses sample data only.
        </p>
      )}
    </div>
  )
}
