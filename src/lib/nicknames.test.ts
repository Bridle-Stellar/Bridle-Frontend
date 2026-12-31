import { describe, expect, it } from 'vitest'
import {
  clearNicknames,
  exportNicknamesJson,
  getNickname,
  NICKNAMES_STORAGE_KEY,
  readNicknames,
  removeNickname,
  setNickname,
} from './nicknames'

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => Array.from(map.keys())[index] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

const throwingStorage: Storage = {
  length: 0,
  clear: () => {
    throw new Error('blocked')
  },
  getItem: () => {
    throw new Error('blocked')
  },
  key: () => null,
  removeItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

const ADDR_A = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF'
const ADDR_B = 'GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB6T2'

describe('nicknames storage', () => {
  it('stores, reads, updates, and removes nicknames', () => {
    const storage = makeMemoryStorage()
    expect(readNicknames(storage)).toEqual({})
    expect(getNickname(ADDR_A, storage)).toBeNull()

    setNickname(ADDR_A, '  Treasury Agent  ', storage)
    expect(getNickname(ADDR_A, storage)).toBe('Treasury Agent')
    expect(readNicknames(storage)).toEqual({ [ADDR_A]: 'Treasury Agent' })

    setNickname(ADDR_B, 'Coffee Merchant', storage)
    expect(readNicknames(storage)).toEqual({
      [ADDR_A]: 'Treasury Agent',
      [ADDR_B]: 'Coffee Merchant',
    })

    // Setting an empty/whitespace nickname removes the entry
    setNickname(ADDR_A, '   ', storage)
    expect(getNickname(ADDR_A, storage)).toBeNull()
    expect(readNicknames(storage)).toEqual({ [ADDR_B]: 'Coffee Merchant' })

    removeNickname(ADDR_B, storage)
    expect(readNicknames(storage)).toEqual({})
  })

  it('exports and clears nicknames', () => {
    const storage = makeMemoryStorage()
    setNickname(ADDR_A, 'Agent One', storage)
    expect(JSON.parse(exportNicknamesJson(storage))).toEqual({ [ADDR_A]: 'Agent One' })

    clearNicknames(storage)
    expect(readNicknames(storage)).toEqual({})
    expect(storage.getItem(NICKNAMES_STORAGE_KEY)).toBeNull()
  })

  it('handles corrupted JSON and blocked storage gracefully without throwing', () => {
    const storage = makeMemoryStorage()
    storage.setItem(NICKNAMES_STORAGE_KEY, '{not-json')
    expect(readNicknames(storage)).toEqual({})

    storage.setItem(NICKNAMES_STORAGE_KEY, JSON.stringify(['not', 'an', 'object']))
    expect(readNicknames(storage)).toEqual({})

    expect(() => readNicknames(throwingStorage)).not.toThrow()
    expect(readNicknames(throwingStorage)).toEqual({})
    expect(() => setNickname(ADDR_A, 'Test', throwingStorage)).not.toThrow()
    expect(() => removeNickname(ADDR_A, throwingStorage)).not.toThrow()
    expect(() => clearNicknames(throwingStorage)).not.toThrow()
    expect(exportNicknamesJson(throwingStorage)).toBe('{}')
  })
})
