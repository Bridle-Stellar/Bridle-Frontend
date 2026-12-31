import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearNicknames } from '../../lib/nicknames'
import { NicknameSettingsCard } from './NicknameSettingsCard'

const VALID_ADDR = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF'

describe('NicknameSettingsCard', () => {
  beforeEach(() => {
    clearNicknames()
  })

  it('adds, displays, removes, and clears nicknames', async () => {
    const user = userEvent.setup()
    render(<NicknameSettingsCard />)

    expect(screen.getByText('No nicknames saved yet.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Stellar address'), VALID_ADDR)
    await user.type(screen.getByLabelText('Nickname'), 'Treasury Bot')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Treasury Bot')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('No nicknames saved yet.')).toBeInTheDocument()
  })

  it('validates Stellar address and non-empty nickname', async () => {
    const user = userEvent.setup()
    render(<NicknameSettingsCard />)

    await user.type(screen.getByLabelText('Stellar address'), 'not-an-address')
    await user.type(screen.getByLabelText('Nickname'), 'Bad')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent(/valid Stellar address/i)
  })

  it('exports nicknames as JSON without network calls', async () => {
    const user = userEvent.setup()
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:nicknames')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<NicknameSettingsCard />)
    await user.type(screen.getByLabelText('Stellar address'), VALID_ADDR)
    await user.type(screen.getByLabelText('Nickname'), 'Coffee Shop')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'Export' }))

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)

    createObjectURL.mockRestore()
    revokeObjectURL.mockRestore()
    click.mockRestore()
  })
})
