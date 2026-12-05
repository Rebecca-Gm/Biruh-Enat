/**
 * Data-source mode. Default is mock so the app always runs for demos.
 * Set VITE_API_MODE=api to use the real backend.
 */
export const mockMode = import.meta.env.VITE_API_MODE !== 'api'

export const TEXT_VERSION = 'demo-1'
export const REPORT_LANGUAGE = 'en'
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024
export const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'application/pdf', 'text/plain']
/** Staff UI state is cleared after this much inactivity (API tokens last 15 min, sliding). */
export const STAFF_IDLE_MS = 15 * 60 * 1000
