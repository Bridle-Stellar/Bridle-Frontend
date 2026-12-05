import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { KillSwitchToggle } from './KillSwitchToggle'

describe('KillSwitchToggle', () => {
  it('turning it ON: one danger-styled confirm, then signs with active=true', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn().mockResolvedValue(undefined)
    render(<KillSwitchToggle active={false} onToggle={onToggle} saving={false} error={null} />)

    expect(screen.getByText('Spending is allowed, subject to your allowlist and limits.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop all spending' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Halt all spending immediately?' }))
    expect(onToggle).not.toHaveBeenCalled()
    const confirm = dialog.getByRole('button', { name: 'Sign & stop spending' })
    expect(confirm.className).toContain('bg-blocked')
    await user.click(confirm)

    expect(onToggle).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('turning it OFF: confirm, then signs with active=false', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn().mockResolvedValue(undefined)
    render(<KillSwitchToggle active onToggle={onToggle} saving={false} error={null} />)

    expect(screen.getByText('All spending is currently halted.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Resume spending' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Resume spending?' }))
    await user.click(dialog.getByRole('button', { name: 'Sign & resume' }))
    expect(onToggle).toHaveBeenCalledWith(false)
  })

  it('cancelling never signs', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(<KillSwitchToggle active={false} onToggle={onToggle} saving={false} error={null} />)
    await user.click(screen.getByRole('button', { name: 'Stop all spending' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('keeps the dialog open with the error when signing fails', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn().mockRejectedValue(new Error('declined'))
    const { rerender } = render(<KillSwitchToggle active={false} onToggle={onToggle} saving={false} error={null} />)
    await user.click(screen.getByRole('button', { name: 'Stop all spending' }))
    await user.click(screen.getByRole('button', { name: 'Sign & stop spending' }))
    rerender(<KillSwitchToggle active={false} onToggle={onToggle} saving={false} error="You declined the request in Freighter." />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('You declined the request in Freighter.')
  })

  it('shows a busy label and blocks both buttons while signing', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<KillSwitchToggle active={false} onToggle={vi.fn(() => new Promise<void>(() => {}))} saving={false} error={null} />)
    await user.click(screen.getByRole('button', { name: 'Stop all spending' }))
    rerender(<KillSwitchToggle active={false} onToggle={vi.fn()} saving error={null} />)
    expect(screen.getByRole('button', { name: 'Working…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })
})
