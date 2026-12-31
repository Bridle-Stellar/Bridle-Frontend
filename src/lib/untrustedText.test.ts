import { describe, expect, it } from 'vitest'
import { sanitizeText, stripUntrustedCharacters, truncateText } from './untrustedText'

describe('untrustedText', () => {
  it('strips control and bidirectional override characters', () => {
    expect(stripUntrustedCharacters('Safe\u202Eevil\ntext\u0007')).toBe('Safeeviltext')
  })

  it('truncates long strings with a Unicode-safe ellipsis', () => {
    expect(truncateText('😀'.repeat(30), 12)).toBe(`${'😀'.repeat(12)}…`)
  })

  it('trims, sanitizes and limits labels', () => {
    expect(sanitizeText(`  API\u202E label\u0000${'x'.repeat(100)}  `, 20)).toBe(`${'API label'}${'x'.repeat(11)}…`)
  })
})
