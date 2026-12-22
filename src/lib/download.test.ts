import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile } from './download'

describe('downloadTextFile', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('creates one object URL, downloads under the given name and releases it', () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-download')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    // The link is removed straight after the click, so read it while it is clicked.
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href })
    })

    downloadTextFile('spend-report.csv', 'a,b\r\n')

    expect(create).toHaveBeenCalledOnce()
    expect(clicked).toEqual([{ download: 'spend-report.csv', href: 'blob:test-download' }])
    expect(document.body).toBeEmptyDOMElement()

    vi.runAllTimers()

    expect(revoke).toHaveBeenCalledOnce()
    expect(revoke).toHaveBeenCalledWith('blob:test-download')
  })
})
