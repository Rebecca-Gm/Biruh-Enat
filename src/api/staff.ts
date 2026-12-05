import { resolveDataSource } from './client'
import { clearStaffSession, publicApi, staffApi, staffProfile, staffToken } from './session'
import { mockMode } from '../config'
import { mock } from '../mocks/backend'
import type {
  AccessReason,
  AssignmentResponse,
  AuditEventResponse,
  AuditQuery,
  CaseWorkersResponse,
  ClosureReason,
  ConflictResponse,
  EvidenceListResponse,
  ReportStatus,
  StaffCaseResponse,
  StaffLoginResponse,
  StaffMessageResponse,
  StaffMfaResponse,
  StaffQueueResponse,
  StatusChangeResponse,
  TriageRequest,
  TriageResponse,
} from '../types'

const source = mockMode ? 'mock' : 'api'

/** API-11 (password step). Passwords are never stored by the frontend. */
export function staffLogin(username: string, password: string): Promise<StaffLoginResponse> {
  return resolveDataSource(source, {
    mock: () => mock.staffLogin(username, password),
    api: () => publicApi.post<StaffLoginResponse>('/staff/auth/login', { json: { username, password } }),
  })
}

/** API-12 (simulated MFA step). Stores the session in memory only. */
export async function staffMfa(mfaToken: string, code: string): Promise<void> {
  const response = await resolveDataSource<StaffMfaResponse>(source, {
    mock: () => mock.staffMfa(mfaToken, code),
    api: () => publicApi.post<StaffMfaResponse>('/staff/auth/mfa', { json: { mfaToken, code } }),
  })
  staffToken.set(response.token)
  staffProfile.set(response.staff)
}

/**
 * The API has no logout endpoint (Document 1 lists none), so this only discards
 * client state; the token simply expires server-side (15 min). Not invented.
 */
export function staffLogout() {
  clearStaffSession(false)
}

/** API-13 */
export function getStaffQueue(params: { status?: ReportStatus; page: number; pageSize: number }): Promise<StaffQueueResponse> {
  return resolveDataSource(source, {
    mock: () => mock.staffQueue(params.status, params.page, params.pageSize),
    api: () => staffApi.get<StaffQueueResponse>('/staff/reports', { query: params }),
  })
}

/** API-14 */
export function getStaffCase(id: string): Promise<StaffCaseResponse> {
  return resolveDataSource(source, {
    mock: () => mock.staffCase(id),
    api: () => staffApi.get<StaffCaseResponse>(`/staff/reports/${encodeURIComponent(id)}`),
  })
}

/** API-15 */
export function updateTriage(id: string, body: TriageRequest): Promise<TriageResponse> {
  return resolveDataSource(source, {
    mock: () => mock.triage(id, body),
    api: () => staffApi.patch<TriageResponse>(`/staff/reports/${encodeURIComponent(id)}/triage`, { json: body }),
  })
}

/** API-18 */
export function getCaseWorkers(reportId?: string): Promise<CaseWorkersResponse> {
  return resolveDataSource(source, {
    mock: () => mock.caseWorkers(reportId),
    api: () => staffApi.get<CaseWorkersResponse>('/staff/case-workers', { query: { reportId } }),
  })
}

/** API-16 */
export function assignCase(id: string, staffId: string): Promise<AssignmentResponse> {
  return resolveDataSource(source, {
    mock: () => mock.assign(id, staffId),
    api: () => staffApi.post<AssignmentResponse>(`/staff/reports/${encodeURIComponent(id)}/assignment`, { json: { staffId } }),
  })
}

/** API-17 */
export function changeStatus(id: string, toStatus: ReportStatus, closureReason?: ClosureReason): Promise<StatusChangeResponse> {
  return resolveDataSource(source, {
    mock: () => mock.changeStatus(id, toStatus, closureReason),
    api: () =>
      staffApi.patch<StatusChangeResponse>(`/staff/reports/${encodeURIComponent(id)}/status`, {
        json: closureReason ? { toStatus, closureReason } : { toStatus },
      }),
  })
}

/** API-19 */
export function listEvidence(id: string): Promise<EvidenceListResponse> {
  return resolveDataSource(source, {
    mock: () => mock.evidenceList(id),
    api: () => staffApi.get<EvidenceListResponse>(`/staff/reports/${encodeURIComponent(id)}/evidence`),
  })
}

/** API-20. A reason code is mandatory. Returned as a Blob for attachment-only download. */
export function fetchEvidenceContent(id: string, evidenceId: string, reason: AccessReason): Promise<Blob> {
  return resolveDataSource(source, {
    mock: () => mock.evidenceContent(id, evidenceId, reason),
    api: () =>
      staffApi.get<Blob>(
        `/staff/reports/${encodeURIComponent(id)}/evidence/${encodeURIComponent(evidenceId)}/content`,
        { headers: { 'X-Access-Reason': reason }, blob: true },
      ),
  })
}

/** API-21 */
export function sendStaffMessage(id: string, body: string): Promise<StaffMessageResponse> {
  return resolveDataSource(source, {
    mock: () => mock.sendMessage(id, body),
    api: () => staffApi.post<StaffMessageResponse>(`/staff/reports/${encodeURIComponent(id)}/messages`, { json: { body } }),
  })
}

/** API-22 */
export function declareConflict(id: string): Promise<ConflictResponse> {
  return resolveDataSource(source, {
    mock: () => mock.declareConflict(id),
    api: () =>
      staffApi.post<ConflictResponse>(`/staff/reports/${encodeURIComponent(id)}/conflict-declaration`, {
        json: { reasonCode: 'personal_conflict' },
      }),
  })
}

/** API-23 */
export function getAuditEvents(query: AuditQuery): Promise<AuditEventResponse> {
  return resolveDataSource(source, {
    mock: () => mock.auditEvents(query),
    api: () => staffApi.get<AuditEventResponse>('/staff/audit-events', { query: { ...query } }),
  })
}
