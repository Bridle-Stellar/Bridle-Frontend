import { useState } from 'react'
import { collectTransactions } from '../../api/transactions'
import type { TransactionListParams, TransactionOut } from '../../api/types'
import { EXPORT_MAX_ROWS, exportFilename, transactionsToCsv } from '../../lib/csv'
import { downloadTextFile } from '../../lib/download'
import { jsonExportFilename, transactionsToJson } from '../../lib/transactionsJson'
import { describeError } from '../../lib/userMessage'

type ExportState = { kind: 'idle' } | { kind: 'busy' } | { kind: 'done'; message: string; partial: boolean } | { kind: 'error'; message: string }

type Filters = Omit<TransactionListParams, 'limit' | 'offset'>

export function ExportCsvButton({ filters }: { filters: Filters }) {
  return <ExportButton filters={filters} format="CSV" save={(items) => downloadTextFile(exportFilename(), transactionsToCsv(items))} />
}

export function ExportJsonButton({ filters }: { filters: Filters }) {
  return (
    <ExportButton
      filters={filters}
      format="JSON"
      save={(items) => downloadTextFile(jsonExportFilename(), transactionsToJson(items), 'application/json;charset=utf-8', { byteOrderMark: false })}
    />
  )
}

/** Exports every transaction matching the current filters, not just the visible page. */
function ExportButton({ filters, format, save }: { filters: Filters; format: 'CSV' | 'JSON'; save: (items: TransactionOut[]) => void }) {
  const [state, setState] = useState<ExportState>({ kind: 'idle' })

  async function handleExport() {
    setState({ kind: 'busy' })
    try {
      const result = await collectTransactions(filters, { maxRows: EXPORT_MAX_ROWS })
      save(result.items)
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

  // `contents` lets both buttons share one row, with any message on its own line under them.
  return (
    <div className="contents">
      <button
        type="button"
        onClick={handleExport}
        disabled={state.kind === 'busy'}
        className="rounded-md border border-border bg-paper px-3 py-1.5 text-sm font-medium text-ink hover:bg-paper-muted disabled:opacity-60"
      >
        {state.kind === 'busy' ? `Preparing ${format}…` : `Export ${format}`}
      </button>
      {state.kind === 'done' && (
        <p role="status" className={`order-last w-full text-right text-sm ${state.partial ? 'text-warning' : 'text-ink-muted'}`}>
          {state.message}
        </p>
      )}
      {state.kind === 'error' && (
        <p role="alert" className="order-last w-full text-right text-sm text-blocked">
          {state.message}
        </p>
      )}
    </div>
  )
}
