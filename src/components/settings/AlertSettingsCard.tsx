import { useId } from 'react'
import { useSpendThreshold } from '../../hooks/useAlerts'
import { SPEND_THRESHOLD_OPTIONS, writeSpendThreshold } from '../../lib/alerts'
import { Card } from '../common/Card'

export function AlertSettingsCard() {
  const threshold = useSpendThreshold()
  const selectId = useId()
  const options: number[] = [...SPEND_THRESHOLD_OPTIONS]
  // Keep a value set some other way (another tab, an older version) selectable.
  if (threshold !== null && !options.includes(threshold)) options.push(threshold)
  options.sort((a, b) => a - b)

  return (
    <Card title="Alerts">
      <label htmlFor={selectId} className="block text-sm text-ink-muted">
        Warn me when today's spend reaches
      </label>
      <select
        id={selectId}
        value={threshold === null ? 'off' : String(threshold)}
        onChange={(event) => writeSpendThreshold(event.target.value === 'off' ? null : Number(event.target.value))}
        className="mt-1 rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
      >
        {options.map((value) => (
          <option key={value} value={value}>
            {value}% of the daily cap
          </option>
        ))}
        <option value="off">Never (alert off)</option>
      </select>
      <p className="mt-3 text-xs text-ink-muted">
        Alerts show inside this dashboard while it's open, on every screen. You'll also see one when the emergency stop is
        turned on or off, including changes made from somewhere else since you last opened it. The setting is saved in this
        browser only. Bridle doesn't send email or push notifications.
      </p>
    </Card>
  )
}
