export type DataSourceMode = 'mock' | 'api'

/** Default is mock so the demo runs without PostgreSQL. Set VITE_API_MODE=api for the Nest backend. */
export function dataMode(): DataSourceMode {
  return import.meta.env.VITE_API_MODE === 'api' ? 'api' : 'mock'
}

export function apiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE?.trim()
  return (configured && configured.length > 0 ? configured : '/api').replace(/\/$/, '')
}
