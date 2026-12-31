import { useTranslation } from '../../hooks/useTranslation'

/**
 * Healthy under 80% of cap, warning from 80% up to the cap, blocked once
 * spend has reached/exceeded it — the same three-color vocabulary used
 * everywhere else in the app (see src/index.css). Color is never the only
 * signal: the bar has an accessible name and a spoken percentage.
 */
export function SpendProgressBar({ fraction, label }: { fraction: number; label?: string }) {
  const { t } = useTranslation()
  const pct = Math.round(Math.min(Math.max(fraction, 0), 1) * 100)
  const colorClass = fraction >= 1 ? 'bg-blocked' : fraction >= 0.8 ? 'bg-warning' : 'bg-healthy'

  return (
    <div
      className="h-3 w-full overflow-hidden rounded-full border border-border bg-paper-muted"
      role="progressbar"
      aria-label={label ?? t('spending.progressLabel')}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={t('spending.progressValue', { percent: pct })}
    >
      <div className={`h-full rounded-full ${colorClass} transition-[width] duration-500 ease-out motion-reduce:transition-[width] motion-reduce:duration-0`} style={{ width: `${pct}%` }} />
    </div>
  )
}
