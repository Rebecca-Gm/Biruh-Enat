import { useSyncExternalStore } from 'react'

type Store<T> = { get: () => T | null; subscribe: (l: () => void) => () => void }

export function useStore<T>(store: Store<T>): T | null {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
