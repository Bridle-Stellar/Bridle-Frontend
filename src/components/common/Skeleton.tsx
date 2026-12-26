import { Card } from './Card'

/**
 * Loading placeholders that take the same space as the content they stand in
 * for, so nothing jumps when data arrives. They never show a value: a
 * placeholder must not look like an amount, a limit or an emergency-stop state.
 * The pulse only runs when the user hasn't asked for reduced motion.
 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded bg-border motion-safe:animate-pulse ${className}`} />
}

/** Screen-reader announcement for a region that only shows placeholders. */
function LoadingAnnouncement({ label }: { label: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  )
}

interface CardSkeletonProps {
  title: string
  /** Leave out when a surrounding skeleton already announces the loading. */
  label?: string
  /** Height and width classes, one per placeholder line. */
  lines?: string[]
}

export function CardSkeleton({ title, label, lines = ['h-5 w-full', 'h-5 w-2/3'] }: CardSkeletonProps) {
  return (
    <Card title={title}>
      {label && <LoadingAnnouncement label={label} />}
      <div className="space-y-3">
        {lines.map((line, index) => (
          <Skeleton key={index} className={line} />
        ))}
      </div>
    </Card>
  )
}

export function ListSkeleton({ title, label, rows }: { title: string; label?: string; rows: number }) {
  return (
    <Card title={title}>
      {label && <LoadingAnnouncement label={label} />}
      <ul aria-hidden="true" className="divide-y divide-border">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} className="py-2.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-0.5 h-4 w-56 max-w-full" />
          </li>
        ))}
      </ul>
    </Card>
  )
}

const TRANSACTION_COLUMNS = ['Status', 'Amount', 'Destination', 'Reason', 'When']

/** Mirrors TransactionTable: same header, cell padding and pagination bar. */
export function TransactionTableSkeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-paper">
      <LoadingAnnouncement label={label} />
      <div aria-hidden="true">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-ink-muted">
                {TRANSACTION_COLUMNS.map((column) => (
                  <th key={column} className="px-4 py-2.5 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {Array.from({ length: rows }, (_, row) => (
                <tr key={row}>
                  {TRANSACTION_COLUMNS.map((column) => (
                    <td key={column} className="px-4 py-2.5">
                      <Skeleton className="h-5 w-20" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-40" />
        </div>
      </div>
    </div>
  )
}
