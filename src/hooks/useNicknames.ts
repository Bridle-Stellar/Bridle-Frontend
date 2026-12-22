import { useCallback, useSyncExternalStore } from 'react'
import {
  clearNicknames,
  exportNicknamesJson,
  NICKNAMES_STORAGE_KEY,
  parseNicknames,
  removeNickname,
  setNickname,
  subscribeToNicknames,
  type NicknameMap,
} from '../lib/nicknames'

const EMPTY: NicknameMap = {}
let cachedRaw: string | null = null
let cachedMap: NicknameMap = EMPTY

function getSnapshot(): NicknameMap {
  let raw: string | null = null
  try {
    raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(NICKNAMES_STORAGE_KEY)
  } catch {
    return EMPTY
  }
  if (raw === cachedRaw) return cachedMap
  cachedRaw = raw
  cachedMap = parseNicknames(raw)
  return cachedMap
}

function getServerSnapshot(): NicknameMap {
  return EMPTY
}

export function useNicknames() {
  const nicknames = useSyncExternalStore(subscribeToNicknames, getSnapshot, getServerSnapshot)

  const get = useCallback((address: string | null | undefined): string | null => {
    if (!address) return null
    return nicknames[address.trim()] ?? null
  }, [nicknames])

  const set = useCallback((address: string, nickname: string) => {
    setNickname(address, nickname)
  }, [])

  const remove = useCallback((address: string) => {
    removeNickname(address)
  }, [])

  const clear = useCallback(() => {
    clearNicknames()
  }, [])

  const exportJson = useCallback(() => exportNicknamesJson(), [])

  return {
    nicknames,
    getNickname: get,
    setNickname: set,
    removeNickname: remove,
    clearNicknames: clear,
    exportNicknamesJson: exportJson,
  }
}
