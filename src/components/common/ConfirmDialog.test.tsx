import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

function Harness({ busy = false, onConfirm = vi.fn() }: { busy?: boolean; onConfirm?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        title="Update daily cap?"
        description="This raises the limit."
        confirmLabel="Sign & save"
        busy={busy}
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}

describe('ConfirmDialog', () => {
  it('is named and described by its title and description', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog', { name: 'Update daily cap?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('This raises the limit.')
  })

  it('focuses Cancel on open so Enter never signs by accident', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps Tab and Shift+Tab inside the dialog', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    const confirm = screen.getByRole('button', { name: 'Sign & save' })
    await user.tab()
    expect(confirm).toHaveFocus()
    await user.tab()
    expect(cancel).toHaveFocus()
    await user.tab({ shift: true })
    expect(confirm).toHaveFocus()
  })

  it('closes on Escape and returns focus to the opener', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open' })
    await user.click(opener)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('ignores Escape while a signature is in flight', async () => {
    const user = userEvent.setup()
    function BusyHarness() {
      const [open, setOpen] = useState(true)
      return <ConfirmDialog open={open} title="Halt?" busy onConfirm={vi.fn()} onCancel={() => setOpen(false)} />
    }
    render(<BusyHarness />)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('holds focus on the dialog while a signature is in flight, then hands it to Cancel', () => {
    const dialogWith = (busy: boolean) => <ConfirmDialog open title="Halt?" busy={busy} onConfirm={vi.fn()} onCancel={vi.fn()} />
    const { rerender } = render(dialogWith(false))
    rerender(dialogWith(true))
    expect(screen.getByRole('dialog')).toHaveFocus()
    rerender(dialogWith(false))
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it.each(['removed', 'disabled'] as const)('focuses the surrounding card when the opener was %s', async (change) => {
    const user = userEvent.setup()
    function ChangingHarness() {
      const [open, setOpen] = useState(false)
      const [changed, setChanged] = useState(false)
      return (
        <section aria-label="Card">
          {!(changed && change === 'removed') && (
            <button type="button" disabled={changed && change === 'disabled'} onClick={() => setOpen(true)}>
              Remove
            </button>
          )}
          <ConfirmDialog
            open={open}
            title="Remove?"
            onConfirm={() => {
              setChanged(true)
              setOpen(false)
            }}
            onCancel={() => setOpen(false)}
          />
        </section>
      )
    }
    render(<ChangingHarness />)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByRole('region', { name: 'Card' })).toHaveFocus()
  })
})
