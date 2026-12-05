const DEFAULT_API_BASE_URL = '/api/v1'

export type ApiErrorField = { field: string; issue: string }

export type ApiErrorBody = {
  error?: { code?: string; message?: string; fields?: ApiErrorField[] }
}

export type ApiRequestOptions = {
  json?: unknown
  form?: FormData
  headers?: HeadersInit
  query?: Record<string, string | number | undefined>
  /** Return the body as a Blob (used for evidence download). */
  blob?: boolean
  signal?: AbortSignal
}

export type ApiClientOptions = {
  baseUrl?: string
  getBearerToken?: () => string | null
  /** Called when the server sends a refreshed X-Session-Token (sliding session). */
  onSessionToken?: (token: string) => void
  /** Called on 401 for a request that carried a token (expired or invalid session). */
  onUnauthorized?: () => void
}

/**
 * Deliberately generic: the raw server message and body are never kept, so they
 * can never be rendered or logged by accident. Only the stable code is retained.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: ApiErrorField[]
  readonly retryAfterSeconds: number | null

  constructor(
    status: number,
    code = 'REQUEST_FAILED',
    fields: ApiErrorField[] = [],
    retryAfterSeconds: number | null = null,
  ) {
    super('Request failed')
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
    this.retryAfterSeconds = retryAfterSeconds
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export function createApiClient(options: ApiClientOptions = {}) {
  const configuredBase = import.meta.env.VITE_API_BASE
  const baseUrl = (options.baseUrl ?? configuredBase ?? DEFAULT_API_BASE_URL).replace(/\/$/, '')

  async function request<T>(path: string, method: Method, opts: ApiRequestOptions = {}): Promise<T> {
    const headers = new Headers(opts.headers)

    if (opts.json !== undefined) headers.set('Content-Type', 'application/json')

    const bearerToken = options.getBearerToken?.() ?? null
    if (bearerToken) headers.set('Authorization', `Bearer ${bearerToken}`)

    // Query strings carry filters only, never secrets, tokens or report content.
    let url = `${baseUrl}${path}`
    if (opts.query) {
      const params = new URLSearchParams()
      for (const [key, value] of Object.entries(opts.query)) {
        if (value !== undefined && value !== '') params.set(key, String(value))
      }
      const qs = params.toString()
      if (qs) url += `?${qs}`
    }

    let response: Response
    try {
      response = await fetch(url, {
        method,
        headers,
        body: opts.form ?? (opts.json === undefined ? undefined : JSON.stringify(opts.json)),
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: opts.signal,
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      throw new ApiError(0, 'NETWORK_ERROR')
    }

    const refreshed = response.headers.get('X-Session-Token')
    if (refreshed && bearerToken) options.onSessionToken?.(refreshed)

    if (!response.ok) {
      let payload: ApiErrorBody = {}
      if ((response.headers.get('content-type') ?? '').includes('application/json')) {
        try {
          payload = (await response.json()) as ApiErrorBody
        } catch {
          payload = {}
        }
      }
      const retryAfter = Number.parseInt(response.headers.get('retry-after') ?? '', 10)

      if (response.status === 401 && bearerToken) options.onUnauthorized?.()

      throw new ApiError(
        response.status,
        payload.error?.code ?? 'REQUEST_FAILED',
        Array.isArray(payload.error?.fields) ? payload.error.fields : [],
        Number.isNaN(retryAfter) ? null : retryAfter,
      )
    }

    if (response.status === 204) return undefined as T
    if (opts.blob) return (await response.blob()) as T

    try {
      return (await response.json()) as T
    } catch {
      throw new ApiError(response.status, 'BAD_RESPONSE')
    }
  }

  return {
    get: <T>(path: string, o?: ApiRequestOptions) => request<T>(path, 'GET', o),
    post: <T>(path: string, o?: ApiRequestOptions) => request<T>(path, 'POST', o),
    patch: <T>(path: string, o?: ApiRequestOptions) => request<T>(path, 'PATCH', o),
    delete: <T>(path: string, o?: ApiRequestOptions) => request<T>(path, 'DELETE', o),
  }
}

export type DataSourceMode = 'mock' | 'api'

export async function resolveDataSource<T>(
  mode: DataSourceMode,
  source: { mock: () => T | Promise<T>; api: () => T | Promise<T> },
): Promise<T> {
  return mode === 'mock' ? source.mock() : source.api()
}
