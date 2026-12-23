import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { KeyboardShortcutsDialog } from './KeyboardShortcutsDialog'

describe('KeyboardShortcutsDialog', () => {
  it('opens, traps focus, and restores focus on Escape', async () => {
    const user = userEvent.setup()
    render(<KeyboardShortcutsDialog />)

    const trigger = screen.getByRole('button', { name: 'Keyboard shortcuts' })
    trigger.focus()
    await user.keyboard('?')

    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(dialog).toBeVisible()
    const close = screen.getByRole('button', { name: 'Close' })
    expect(close).toHaveFocus()

    await user.tab()
    expect(close).toHaveFocus() // only one focusable control; focus stays trapped

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})
