import { useState } from 'react'
import { collectTransactions } from '../../api/transactions'
import type { TransactionListParams } from '../../api/types'
import { EXPORT_MAX_ROWS, exportFilename, transactionsToCsv } from '../../lib/csv'
import { downloadTextFile } from '../../lib/download'
import { describeError } from '../../lib/userMessage'

type ExportState = { kind: 'idle' } | { kind: 'busy' } | { kind: 'done'; message: string; partial: boolean } | { kind: 'error'; message: string }

/** Exports every transaction matching the current filters, not just the visible page. */
export function ExportCsvButton({ filters }: { filters: Omit<TransactionListParams, 'limit' | 'offset'> }) {
  const [state, setState] = useState<ExportState>({ kind: 'idle' })

  async function handleExport() {
    setState({ kind: 'busy' })
    try {
      const result = await collectTransactions(filters, { maxRows: EXPORT_MAX_ROWS })
      downloadTextFile(exportFilename(), transactionsToCsv(result.items))
      const count = result.items.length.toLocaleString()
      setState(
        result.truncated
          ? {
              kind: 'done',
              partial: true,
              message: `Exported the newest ${count} of ${result.total.toLocaleString()} matching transactions. Narrow the date range to export the rest.`,
            }
          : { kind: 'done', partial: false, message: `Exported ${count} ${result.items.length === 1 ? 'transaction' : 'transactions'}.` },
      )
    } catch (error) {
      setState({ kind: 'error', message: describeError(error) })
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={handleExport}
        disabled={state.kind === 'busy'}
        className="rounded-md border border-border bg-paper px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper-muted disabled:opacity-60"
      >
        {state.kind === 'busy' ? 'Preparing CSV…' : 'Export CSV'}
      </button>
      {state.kind === 'done' && (
        <p role="status" className={`text-sm ${state.partial ? 'text-warning' : 'text-ink-muted'}`}>
          {state.message}
        </p>
      )}
      {state.kind === 'error' && (
        <p role="alert" className="text-sm text-blocked">
          {state.message}
        </p>
      )}
    </div>
  )
}
