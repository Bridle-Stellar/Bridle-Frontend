import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile } from '../../lib/download'
import { json, mockBackend, mockBackendDown } from '../../test/mockFetch'
import { tx } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { ExportCsvButton } from './ExportCsvButton'

vi.mock('../../lib/download', () => ({ downloadTextFile: vi.fn() }))

describe('ExportCsvButton', () => {
  beforeEach(() => vi.mocked(downloadTextFile).mockReset())

  it('exports every row matching the filters, not just the visible page', async () => {
    const all = Array.from({ length: 250 }, (_, i) => tx({ id: `t${i}`, status: 'rejected', rejection_reason: 'daily_cap_exceeded' }))
    mockBackend({
      '/transactions': (url) => {
        const limit = Number(url.searchParams.get('limit'))
        const offset = Number(url.searchParams.get('offset'))
        expect(url.searchParams.get('status')).toBe('rejected')
        return json({ items: all.slice(offset, offset + limit), total: all.length, limit, offset })
      },
    })
    renderWithProviders(<ExportCsvButton filters={{ status: 'rejected' }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Exported 250 transactions.')
    expect(downloadTextFile).toHaveBeenCalledTimes(1)
    const [filename, csv] = vi.mocked(downloadTextFile).mock.calls[0]
    expect(filename).toMatch(/^bridle-transactions-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(csv.trimEnd().split('\r\n')).toHaveLength(251)
  })

  it('shows a plain-language error and downloads nothing when the backend is down', async () => {
    mockBackendDown()
    renderWithProviders(<ExportCsvButton filters={{}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach Bridle")
    expect(downloadTextFile).not.toHaveBeenCalled()
  })
})
