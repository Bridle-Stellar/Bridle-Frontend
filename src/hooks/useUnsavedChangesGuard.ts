import { useBlocker, type Blocker } from 'react-router-dom'

/**
 * Blocks in-app navigation (links and the browser back/forward buttons)
 * while `dirty` is true. Render a dialog from the returned blocker: call
 * `blocker.proceed()` to leave or `blocker.reset()` to stay.
 * Needs a data router (createBrowserRouter / createMemoryRouter).
 */
export function useUnsavedChangesGuard(dirty: boolean): Blocker {
  return useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
}
