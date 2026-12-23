import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useWallet } from '../../context/walletState'
import { DEMO_MODE } from '../../demo/demoMode'
import { focusRegion, MAIN_CONTENT_ID } from '../../lib/focus'
import { shortenAddress } from '../../lib/format'
import { AlertBanners } from './AlertBanners'
import { NetworkChip } from './NetworkChip'
import { WalletNotices } from './WalletNotices'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/transactions', label: 'Transactions', end: false },
  { to: '/policy', label: 'Policy', end: false },
  { to: '/settings', label: 'Settings', end: false },
]

export function AppShell() {
  const { address, networkPassphrase, disconnect } = useWallet()
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)

  // A link inside a page ("View all", "Set up policy") is gone after the page
  // changes. Only then move focus; nav links and autofocused fields keep it.
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (document.activeElement === document.body) focusRegion()
  }, [pathname])

  return (
    <div className="relative min-h-screen">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        onClick={(event) => {
          event.preventDefault()
          focusRegion()
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-paper focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-accent"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="text-base font-semibold text-ink">Bridle</span>
            <nav className="flex gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-paper-muted'}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          {address && (
            <div className="flex items-center gap-3">
              <NetworkChip walletPassphrase={networkPassphrase} />
              <span className="rounded-full bg-paper-muted px-2.5 py-1 font-mono text-xs text-ink-muted" title={address}>
                {DEMO_MODE ? `Demo wallet ${shortenAddress(address)}` : shortenAddress(address)}
              </span>
              <button type="button" onClick={disconnect} className="text-sm font-medium text-ink-muted hover:text-ink">
                Disconnect
              </button>
            </div>
          )}
        </div>
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto max-w-5xl px-4 py-6">
        <WalletNotices />
        <AlertBanners />
        <Outlet />
      </main>
    </div>
  )
}
