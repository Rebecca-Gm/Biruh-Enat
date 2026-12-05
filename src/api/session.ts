import { createApiClient } from './client'
import type { StaffProfile } from '../types'

/**
 * In-memory only. Nothing here is ever written to localStorage, sessionStorage,
 * cookies, URLs or logs. A page reload intentionally ends every session.
 */
type Listener = () => void

function createStore<T>() {
  let value: T | null = null
  const listeners = new Set<Listener>()
  return {
    get: () => value,
    set(next: T) {
      value = next
      listeners.forEach((l) => l())
    },
    clear() {
      if (value === null) return
      value = null
      listeners.forEach((l) => l())
    },
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const reporterToken = createStore<string>()
export const staffToken = createStore<string>()
export const staffProfile = createStore<StaffProfile>()

/** Set when a staff session ends without the user choosing to log out. */
export const staffExpired = createStore<boolean>()

export function clearReporterSession() {
  reporterToken.clear()
}

export function clearStaffSession(expired = false) {
  staffToken.clear()
  staffProfile.clear()
  if (expired) staffExpired.set(true)
  else staffExpired.clear()
}

export const publicApi = createApiClient()

export const reporterApi = createApiClient({
  getBearerToken: reporterToken.get,
  onSessionToken: (token) => reporterToken.set(token),
  onUnauthorized: clearReporterSession,
})

export const staffApi = createApiClient({
  getBearerToken: staffToken.get,
  onSessionToken: (token) => staffToken.set(token),
  onUnauthorized: () => clearStaffSession(true),
})
