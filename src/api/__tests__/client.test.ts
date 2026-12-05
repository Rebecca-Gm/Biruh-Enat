import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient } from '../client'
import { describeError } from '../errors'

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

afterEach(() => vi.restoreAllMocks())

describe('api client', () => {
  it('sends bearer token, no-store, no credentials, and swaps the refreshed token', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(respond(200, { ok: true }, { 'X-Session-Token': 'new' }))
    const onSessionToken = vi.fn()
    const client = createApiClient({ baseUrl: '/api/v1', getBearerToken: () => 'old', onSessionToken })
    await client.get('/tracking/report')
    const [url, init] = spy.mock.calls[0]
    expect(url).toBe('/api/v1/tracking/report')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer old')
    expect(init?.cache).toBe('no-store')
    expect(init?.credentials).toBe('omit')
    expect(onSessionToken).toHaveBeenCalledWith('new')
  })

  it('does not adopt a session token when no token was sent', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(respond(200, {}, { 'X-Session-Token': 'x' }))
    const onSessionToken = vi.fn()
    await createApiClient({ baseUrl: '/a', getBearerToken: () => null, onSessionToken }).get('/p')
    expect(onSessionToken).not.toHaveBeenCalled()
  })

  it('throws a generic ApiError (no server message) and signals 401 only for authenticated calls', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      respond(401, { error: { code: 'UNAUTHENTICATED', message: 'SECRET DETAIL' } }),
    )
    const onUnauthorized = vi.fn()
    const authed = createApiClient({ baseUrl: '/a', getBearerToken: () => 't', onUnauthorized })
    const error = await authed.get('/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('Request failed')
    expect(JSON.stringify(error)).not.toContain('SECRET DETAIL')
    expect(onUnauthorized).toHaveBeenCalledTimes(1)

    const anon = createApiClient({ baseUrl: '/a', onUnauthorized })
    await anon.post('/tracking/session', { json: {} }).catch(() => undefined)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('reads Retry-After and maps network failure to status 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(respond(429, { error: { code: 'RATE_LIMITED' } }, { 'retry-after': '30' }))
    const client = createApiClient({ baseUrl: '/a' })
    const limited = (await client.get('/x').catch((e: unknown) => e)) as ApiError
    expect(limited.retryAfterSeconds).toBe(30)
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('fail'))
    const down = (await client.get('/x').catch((e: unknown) => e)) as ApiError
    expect(down.status).toBe(0)
  })

  it('keeps secrets out of query strings and drops empty query values', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(respond(200, {}))
    await createApiClient({ baseUrl: '/a' }).get('/services', { query: { category: 'medical', region: '', page: 2 } })
    expect(spy.mock.calls[0][0]).toBe('/a/services?category=medical&page=2')
  })
})

describe('describeError', () => {
  it('gives one identical message for any tracking login failure', () => {
    expect(describeError(new ApiError(401, 'INVALID_CREDENTIALS'), 'tracking-login')).toBe(
      describeError(new ApiError(404, 'NOT_FOUND'), 'tracking-login'),
    )
  })
  it('never echoes unknown errors', () => {
    expect(describeError(new Error('db password is hunter2'))).not.toContain('hunter2')
  })
})
