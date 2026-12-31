import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { transactionsToCsv } from '../../lib/csv'
import { transactionsToJson } from '../../lib/transactionsJson'
import { tx } from '../../test/fixtures'
import { json, mockBackend } from '../../test/mockFetch'
import { renderWithProviders } from '../../test/renderWithProviders'
import { ExportCsvButton, ExportJsonButton } from './ExportCsvButton'

const items = [tx({ id: 'a' }), tx({ id: 'b', amount: 1 })]

/** Clicks an export button with the real download helper and returns the file it saved. */
async function download(button: 'Export CSV' | 'Export JSON') {
  mockBackend({ '/transactions': () => json({ items, total: items.length, limit: 200, offset: 0 }) })
  const blobs: Blob[] = []
  const names: string[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    blobs.push(blob as Blob)
    return 'blob:test-download'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    names.push(this.download)
  })

  const Button = button === 'Export CSV' ? ExportCsvButton : ExportJsonButton
  renderWithProviders(<Button filters={{}} />)
  await userEvent.click(screen.getByRole('button', { name: button }))
  expect(await screen.findByRole('status')).toHaveTextContent('Exported 2 transactions.')

  // Bytes, not text: decoding to text would silently drop a byte order mark.
  const bytes = new Uint8Array(await blobs[0].arrayBuffer())
  return { bytes: Array.from(bytes), name: names[0], type: blobs[0].type }
}

const utf8 = (text: string) => Array.from(new TextEncoder().encode(text))

describe('ExportJsonButton', () => {
  it('saves a .json file without a byte order mark, so strict parsers can read it', async () => {
    const file = await download('Export JSON')

    expect(file.name).toMatch(/^bridle-transactions-\d{4}-\d{2}-\d{2}\.json$/)
    expect(file.type).toBe('application/json;charset=utf-8')
    expect(file.bytes).toEqual(utf8(transactionsToJson(items)))
  })

  it('leaves the CSV file as it was, byte order mark included', async () => {
    const file = await download('Export CSV')

    expect(file.type).toBe('text/csv;charset=utf-8')
    expect(file.bytes).toEqual([0xef, 0xbb, 0xbf, ...utf8(transactionsToCsv(items))])
  })
})
