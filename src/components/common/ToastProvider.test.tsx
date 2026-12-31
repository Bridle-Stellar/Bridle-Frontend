import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ToastProvider, useToast } from './ToastProvider'

function Demo() {
  const { notify } = useToast()
  return <button onClick={() => notify('Saved', 'success')}>Notify</button>
}

describe('ToastProvider', () => {
  it('announces toast with role=status and allows dismiss', async () => {
    const user = userEvent.setup()
    render(
      <ToastProvider>
        <Demo />
      </ToastProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Notify' }))

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Saved')

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
