import { useState } from 'react'
import type { PolicyEventOut, PolicyEventType } from '../api/types'
import { Card } from '../components/common/Card'
import { DiffRow } from '../components/common/DiffRow'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { usePolicyEvents } from '../hooks/usePolicyEvents'
import { formatMoney } from '../lib/decimal'
import { formatTimestamp, shortenAddress } from '../lib/format'
import { describeError } from '../lib/userMessage'

const PAGE_SIZE = 20

const EVENT_LABELS: Record<string, string> = {
  daily_cap_updated: 'Daily cap',
  per_call_max_updated: 'Per-call max',
  allowlist_added: 'Allowlist added',
  allowlist_removed: 'Allowlist removed',
  agent_added: 'Agent added',
  agent_removed: 'Agent removed',
  kill_switch_toggled: 'Kill switch',
  ownership_transferred: 'Owner',
}

const AMOUNT_EVENT_TYPES = new Set<PolicyEventType>(['daily_cap_updated', 'per_call_max_updated'])

function formatEventValue(event: PolicyEventOut, raw: string | null): string {
  if (raw === null || raw === '') return '—'
  if (AMOUNT_EVENT_TYPES.has(event.event_type)) {
    return formatMoney(raw, event.token ?? 'native')
  }
  if (event.event_type === 'kill_switch_toggled') {
    if (raw === 'true') return 'Active'
    if (raw === 'false') return 'Inactive'
  }
  if (raw.length >= 32 && /^[GC][A-Z2-7]+$/.test(raw)) {
    return shortenAddress(raw)
  }
  return raw
}

function eventLabel(eventType: PolicyEventType): string {
  return EVENT_LABELS[eventType] ?? eventType.replaceAll('_', ' ')
}

export function PolicyEventsPage() {
  const [offset, setOffset] = useState(0)
  const events = usePolicyEvents({ limit: PAGE_SIZE, offset })

  if (events.isLoading) return <LoadingState label="Loading policy events…" />
  if (events.isError) return <ErrorState message={describeError(events.error)} onRetry={() => events.refetch()} />
  if (!events.data) return null

  const { items, total } = events.data
  const hasPrev = offset > 0
  const hasNext = offset + items.length < total

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-ink">Policy history</h1>

      {items.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-muted">No policy changes recorded yet.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((event) => (
            <Card key={event.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>
                  Changed by{' '}
                  <span className="font-mono text-ink" title={event.actor}>
                    {shortenAddress(event.actor)}
                  </span>
                </span>
                <time dateTime={event.created_at}>{formatTimestamp(event.created_at)}</time>
              </div>
              <DiffRow
                label={eventLabel(event.event_type)}
                from={formatEventValue(event, event.old_value)}
                to={formatEventValue(event, event.new_value)}
              />
            </Card>
          ))}

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-2 text-sm">
              <span className="text-ink-muted">
                Showing {offset + 1}–{offset + items.length} of {total}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  className="rounded-md border border-border bg-paper px-3 py-1.5 font-medium text-ink disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  className="rounded-md border border-border bg-paper px-3 py-1.5 font-medium text-ink disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
