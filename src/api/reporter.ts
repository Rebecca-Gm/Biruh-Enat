import { ApiError, resolveDataSource } from './client'
import { publicApi, reporterApi, reporterToken } from './session'
import { mockMode } from '../config'
import { mock } from '../mocks/backend'
import type {
  DeletionResponse,
  EvidenceUploadResponse,
  ReportCreateRequest,
  ReportCreateResponse,
  SafetyInfoResponse,
  ServiceDirectoryResponse,
  ServiceQuery,
  TrackingMessagesResponse,
  TrackingResponse,
  TrackingSessionResponse,
  WithdrawalResponse,
} from '../types'

const source = mockMode ? 'mock' : 'api'

/** API-01 */
export function getSafetyInfo(): Promise<SafetyInfoResponse> {
  return resolveDataSource(source, {
    mock: () => mock.safetyInfo(),
    api: () => publicApi.get<SafetyInfoResponse>('/safety-info'),
  })
}

/** API-02. The Idempotency-Key is generated once per form and reused on retry. */
export function submitAnonymousReport(
  payload: ReportCreateRequest,
  idempotencyKey: string,
): Promise<ReportCreateResponse> {
  return resolveDataSource(source, {
    mock: () => mock.submitReport(payload, idempotencyKey),
    api: () =>
      publicApi.post<ReportCreateResponse>('/reports', {
        json: payload,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
  })
}

/**
 * API-03. On success the token is kept in memory only (see session.ts).
 * The secret is passed through and never stored by this module.
 */
export async function trackingLogin(reference: string, secret: string): Promise<void> {
  const response = await resolveDataSource<TrackingSessionResponse>(source, {
    mock: () => mock.trackingLogin(reference, secret),
    api: () =>
      publicApi.post<TrackingSessionResponse>('/tracking/session', {
        json: { reference, secret },
      }),
  })
  reporterToken.set(response.token)
}

/** API-04 */
export function getTrackingReport(): Promise<TrackingResponse> {
  return resolveDataSource(source, {
    mock: () => mock.trackingReport(),
    api: () => reporterApi.get<TrackingResponse>('/tracking/report'),
  })
}

/** API-05 (stretch tier on the backend; callers must tolerate failure). */
export function getTrackingMessages(): Promise<TrackingMessagesResponse> {
  return resolveDataSource(source, {
    mock: () => mock.trackingMessages(),
    api: () => reporterApi.get<TrackingMessagesResponse>('/tracking/messages'),
  })
}

/** API-06. multipart/form-data with a single field named "file". */
export function uploadEvidence(file: File): Promise<EvidenceUploadResponse> {
  return resolveDataSource(source, {
    mock: () => mock.uploadEvidence(file),
    api: () => {
      const form = new FormData()
      form.append('file', file)
      return reporterApi.post<EvidenceUploadResponse>('/tracking/evidence', { form })
    },
  })
}

/** API-08 */
export function withdrawReport(): Promise<WithdrawalResponse> {
  return resolveDataSource(source, {
    mock: () => mock.withdraw(),
    api: () => reporterApi.post<WithdrawalResponse>('/tracking/withdrawal', { json: { confirm: true } }),
  })
}

/** API-09 */
export function deleteReport(): Promise<DeletionResponse> {
  return resolveDataSource(source, {
    mock: () => mock.deleteReport(),
    api: () => reporterApi.delete<DeletionResponse>('/tracking/report', { headers: { 'X-Confirm-Delete': 'yes' } }),
  })
}

/** API-10 */
export function getServices(query: ServiceQuery): Promise<ServiceDirectoryResponse> {
  return resolveDataSource(source, {
    mock: () => mock.services(query),
    api: () => publicApi.get<ServiceDirectoryResponse>('/services', { query }),
  })
}

export { ApiError }
