import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useEffect, useId, useRef } from 'react'

const FOCUSABLE = 'button:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface UnsavedChangesDialogProps {
  onStay: () => void
  onDiscard: () => void
}

export function UnsavedChangesDialog({ onStay, onDiscard }: UnsavedChangesDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const stayRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    stayRef.current?.focus()
    return () => {
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onStay()
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return
    const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && (document.activeElement === last || !panelRef.current.contains(document.activeElement))) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onKeyDown={handleKeyDown}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-xl border border-border bg-paper p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold text-ink">
          Discard unsaved changes?
        </h2>
        <p id={descriptionId} className="mt-2 text-sm text-ink-muted">
          Your policy edits haven’t been saved. Leave this page and discard them?
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={stayRef}
            type="button"
            onClick={onStay}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted hover:bg-paper-muted"
          >
            Stay on page
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-md bg-blocked px-3 py-1.5 text-sm font-medium text-on-blocked hover:opacity-90"
          >
            Discard changes
          </button>
        </div>
      </div>
    </div>
  )
}
