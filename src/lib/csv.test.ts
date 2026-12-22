import { describe, expect, it } from 'vitest'
import { tx } from '../test/fixtures'
import { TRANSACTION_CSV_COLUMNS, csvCell, exportFilename, toUtcIso, transactionsToCsv } from './csv'

const UNKNOWN_TOKEN = 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75'

function parseLine(line: string): string[] {
  // Enough of RFC 4180 for these tests: quoted cells with doubled quotes.
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      cells.push(cell)
      cell = ''
    } else cell += ch
  }
  cells.push(cell)
  return cells
}

describe('csvCell', () => {
  it('quotes cells with commas, quotes or line breaks', () => {
    expect(csvCell('plain')).toBe('plain')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"')
    expect(csvCell(null)).toBe('')
  })

  it.each([
    ['=', '=1+1', "'=1+1"],
    ['= with quotes', '=HYPERLINK("http://x")', `"'=HYPERLINK(""http://x"")"`],
    ['+', '+1+1', "'+1+1"],
    ['+ with comma', "+cmd|' /C calc'!A0,1", `"'+cmd|' /C calc'!A0,1"`],
    ['-', '-1-1', "'-1-1"],
    ['@', '@SUM(A1)', "'@SUM(A1)"],
    ['tab', '\t=1+1', "'\t=1+1"],
    ['CR', '\r=1+1', `"'\r=1+1"`],
  ])('neutralizes spreadsheet formula injection for leading %s', (_label, input, expected) => {
    expect(csvCell(input)).toBe(expected)
  })

  it('does not prefix formula characters when they do not start the cell or for numeric values', () => {
    expect(csvCell('a=b+c-d@e')).toBe('a=b+c-d@e')
    expect(csvCell(-1)).toBe('-1')
  })
})

describe('toUtcIso', () => {
  it('normalises to UTC and reads a zoneless timestamp as UTC, not local time', () => {
    expect(toUtcIso('2026-12-05T10:00:00+02:00')).toBe('2026-12-05T08:00:00.000Z')
    expect(toUtcIso('2026-12-05T10:00:00.123456')).toBe('2026-12-05T10:00:00.123Z')
    expect(toUtcIso('2026-12-05T10:00:00Z')).toBe('2026-12-05T10:00:00.000Z')
  })
})

describe('transactionsToCsv', () => {
  it('writes a header and one row per transaction with exact decimal amounts, UTC times, status and reason', () => {
    const csv = transactionsToCsv([
      tx({ id: 'a', amount: 125_000_000, created_at: '2026-12-01T10:00:00Z', payment_tx_hash: 'abc' }),
      tx({ id: 'b', amount: 1, status: 'rejected', rejection_reason: 'per_call_max_exceeded', detail: 'over, by "a lot"' }),
    ])
    expect(csv.endsWith('\r\n')).toBe(true)
    const lines = csv.trimEnd().split('\r\n')
    expect(lines).toHaveLength(3)
    expect(parseLine(lines[0])).toEqual([...TRANSACTION_CSV_COLUMNS])

    const row = (line: string) => Object.fromEntries(TRANSACTION_CSV_COLUMNS.map((col, i) => [col, parseLine(line)[i]]))
    expect(row(lines[1])).toMatchObject({
      created_at_utc: '2026-12-01T10:00:00.000Z',
      id: 'a',
      status: 'approved',
      amount: '12.5',
      token: 'native',
      amount_raw_units: '125000000',
      reason: '',
      payment_tx_hash: 'abc',
    })
    expect(row(lines[2])).toMatchObject({
      status: 'rejected',
      amount: '0.0000001',
      rejection_reason: 'per_call_max_exceeded',
      reason: 'This payment is larger than the per-transaction limit allows.',
      detail: 'over, by "a lot"',
    })
  })

  it('leaves the decimal amount empty for a token with unverified decimals, keeping the exact raw units', () => {
    const [, line] = transactionsToCsv([tx({ token: UNKNOWN_TOKEN, amount: 9007199254740991 })]).trimEnd().split('\r\n')
    const cells = parseLine(line)
    expect(cells[TRANSACTION_CSV_COLUMNS.indexOf('amount')]).toBe('')
    expect(cells[TRANSACTION_CSV_COLUMNS.indexOf('amount_raw_units')]).toBe('9007199254740991')
  })

  it('writes only a header when there is nothing to export', () => {
    expect(transactionsToCsv([])).toBe(`${TRANSACTION_CSV_COLUMNS.join(',')}\r\n`)
  })

  it('neutralizes malicious labels starting with =, +, -, or @ in exported rows', () => {
    const csv = transactionsToCsv([
      tx({ id: 'eq', agent: "=CMD|' /C calc'!A0", detail: '=HYPERLINK("https://evil.example","click")' }),
      tx({ id: 'plus', agent: '+2+3', detail: '+IMPORTXML("https://evil.example","/")' }),
      tx({ id: 'minus', agent: '-2+3', detail: '-1+1,with comma' }),
      tx({ id: 'at', agent: '@SUM(1+1)', detail: '@SUM(A1:A2)' }),
    ])
    const lines = csv.trimEnd().split('\r\n')
    expect(lines).toHaveLength(5)
    const row = (line: string) => Object.fromEntries(TRANSACTION_CSV_COLUMNS.map((col, i) => [col, parseLine(line)[i]]))

    expect(row(lines[1])).toMatchObject({
      agent: "'=CMD|' /C calc'!A0",
      detail: `'=HYPERLINK("https://evil.example","click")`,
    })
    expect(row(lines[2])).toMatchObject({
      agent: "'+2+3",
      detail: `'+IMPORTXML("https://evil.example","/")`,
    })
    expect(row(lines[3])).toMatchObject({
      agent: "'-2+3",
      detail: "'-1+1,with comma",
    })
    expect(row(lines[4])).toMatchObject({
      agent: "'@SUM(1+1)",
      detail: "'@SUM(A1:A2)",
    })
  })
})

describe('exportFilename', () => {
  it('uses the UTC date', () => {
    expect(exportFilename(new Date('2026-12-05T23:30:00Z'))).toBe('bridle-transactions-2026-12-05.csv')
  })
})
