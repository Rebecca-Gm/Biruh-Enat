/**
 * In-browser stand-in for the backend, used only when VITE_API_MODE is not "api".
 * All data is fictional. It mirrors Document 1 closely enough for demos, but it is
 * NOT the real authorization logic: the real server is authoritative.
 */
import { ApiError } from '../api/client'
import { reporterToken, staffToken } from '../api/session'
import type {
  AccessReason,
  AssignmentResponse,
  AuditAction,
  AuditEvent,
  AuditEventResponse,
  AuditQuery,
  CaseWorkersResponse,
  ClosureReason,
  ConflictResponse,
  DateMode,
  DeletionResponse,
  EvidenceListResponse,
  EvidenceMeta,
  EvidenceUploadResponse,
  IncidentCategory,
  Priority,
  ReportCreateRequest,
  ReportCreateResponse,
  ReportStatus,
  SafetyInfoResponse,
  SemaShareManifest,
  SemaShareResponse,
  ServiceDirectoryResponse,
  ServiceEntry,
  ServiceQuery,
  StaffCaseResponse,
  StaffFlags,
  StaffMessageResponse,
  StaffMfaResponse,
  StaffProfile,
  StaffQueueItem,
  StaffQueueResponse,
  StaffRole,
  StatusChangeResponse,
  StatusLabel,
  TrackingMessagesResponse,
  TrackingResponse,
  TrackingSessionResponse,
  TriageRequest,
  TriageResponse,
  WithdrawalResponse,
} from '../types'

export const MOCK_STAFF_PASSWORD = 'demo-password'
export const MOCK_MFA_CODE = '000000'

type MockStaff = StaffProfile & { id: string; username: string }

const staffAccounts: MockStaff[] = [
  { id: 's-1', username: 'screener.demo', displayName: 'Demo Screener', roles: ['screening_staff'], canViewEvidence: false },
  { id: 's-2', username: 'caseworker.demo', displayName: 'Demo Case Worker', roles: ['case_worker'], canViewEvidence: true },
  { id: 's-3', username: 'caseworker2.demo', displayName: 'Demo Case Worker Two', roles: ['case_worker'], canViewEvidence: false },
  { id: 's-4', username: 'auditor.demo', displayName: 'Demo Auditor', roles: ['audit_admin'], canViewEvidence: false },
]

type MockMessage = { id: string; sentAt: string; from: string; body: string; read: boolean }

type MockReport = {
  id: string
  reference: string
  secret: string
  createdDate: string
  status: ReportStatus
  priority: Priority | null
  flags: StaffFlags
  categories: IncidentCategory[]
  relationship: StaffQueueItem['relationship']
  description: string
  place: string
  dateMode: DateMode
  dateNote: string
  helpWanted: string[]
  userReportedUrgent: boolean
  incomplete: boolean
  assignedToId: string | null
  blocked: string[]
  evidence: EvidenceMeta[]
  messages: MockMessage[]
}

const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms))
const nowIso = () => new Date().toISOString()
const today = () => nowIso().slice(0, 10)
const uuid = () => crypto.randomUUID()
const normalise = (value: string) => value.replace(/[\s-]/g, '').toUpperCase()

const flags = (extra: Partial<StaffFlags> = {}): StaffFlags => ({
  userReportedUrgent: false,
  safeguarding: false,
  technologyFacilitatedRisk: false,
  restrictedIdentity: false,
  ...extra,
})

const reports: MockReport[] = [
  {
    id: 'r-1',
    reference: 'BE-7K3Q9XMP',
    secret: normalise('7QWD-K3MX-P9RT-B2HV-5NCG'),
    createdDate: '2026-12-01',
    status: 'assigned',
    priority: 'elevated',
    flags: flags({ technologyFacilitatedRisk: true }),
    categories: ['online_technology'],
    relationship: 'self',
    description: 'Demo text: a fictional person received repeated threatening messages.',
    place: 'Online, demo chat app',
    dateMode: 'approximate',
    dateNote: 'last week',
    helpWanted: ['psychosocial'],
    userReportedUrgent: false,
    incomplete: false,
    assignedToId: 's-2',
    blocked: [],
    evidence: [
      {
        evidenceId: 'e-1',
        source: 'upload',
        mimeType: 'text/plain',
        sizeBytes: 41,
        scanResult: 'clean',
        addedDate: '2026-12-01',
      },
    ],
    messages: [
      { id: 'm-1', sentAt: '2026-12-01T11:02:00Z', from: 'Case worker', body: 'Demo message: we received your report.', read: false },
    ],
  },
  {
    id: 'r-2',
    reference: 'BE-4M8R2TVC',
    secret: normalise('3HJK-9PQR-2STV-6WXY-8ZAB'),
    createdDate: '2026-12-03',
    status: 'received',
    priority: null,
    flags: flags({ userReportedUrgent: true }),
    categories: ['emotional_psychological'],
    relationship: 'someone_i_know',
    description: 'Demo text: a fictional report awaiting screening.',
    place: '',
    dateMode: 'unknown',
    dateNote: '',
    helpWanted: [],
    userReportedUrgent: true,
    incomplete: false,
    assignedToId: null,
    blocked: [],
    evidence: [],
    messages: [],
  },
]

export const mockAudit: AuditEvent[] = []

function audit(
  action: AuditAction,
  recordId: string,
  actorRole: StaffRole | null,
  reasonCode: string | null = null,
  recordType: 'report' | 'evidence' = 'report',
) {
  mockAudit.unshift({
    id: uuid(),
    occurredAt: nowIso(),
    actorType: actorRole ? 'staff' : 'system',
    actorRole,
    action,
    recordType,
    recordId,
    reasonCode,
  })
}
audit('report.created', 'r-1', null)
audit('triage.updated', 'r-1', 'screening_staff', 'ongoing_threats')

const labelFor = (status: ReportStatus): StatusLabel => {
  switch (status) {
    case 'received':
      return 'Received'
    case 'initial_screening':
    case 'assigned':
      return 'Being reviewed'
    case 'support_in_progress':
    case 'resolved':
      return 'Support in progress'
    case 'closed':
      return 'Closed'
  }
}

/* ---------------- helpers ---------------- */

function currentReporterReport(): MockReport {
  const token = reporterToken.get()
  const report = token?.startsWith('mock-reporter:')
    ? reports.find((r) => r.id === token.slice('mock-reporter:'.length))
    : undefined
  if (!report) throw new ApiError(401, 'UNAUTHENTICATED')
  return report
}

function currentStaff(): MockStaff {
  const token = staffToken.get()
  const staff = token?.startsWith('mock-staff:')
    ? staffAccounts.find((s) => s.username === token.slice('mock-staff:'.length))
    : undefined
  if (!staff) throw new ApiError(401, 'UNAUTHENTICATED')
  return staff
}

const hasRole = (staff: MockStaff, role: StaffRole) => staff.roles.includes(role)

function findReport(id: string): MockReport {
  const report = reports.find((r) => r.id === id)
  if (!report) throw new ApiError(404, 'NOT_FOUND')
  return report
}

function toQueueItem(r: MockReport): StaffQueueItem {
  return {
    id: r.id,
    reference: r.reference,
    createdDate: r.createdDate,
    alias: 'Anonymous',
    reporterMode: 'anonymous',
    categories: r.categories,
    relationship: r.relationship,
    status: r.status,
    priority: r.priority,
    flags: r.flags,
    hasEvidence: r.evidence.length > 0,
    incomplete: r.incomplete,
  }
}

function newReference() {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  const bytes = crypto.getRandomValues(new Uint8Array(28))
  const pick = (n: number) => Array.from(bytes.slice(0, n), (b) => alphabet[b % 32]).join('')
  const reference = `BE-${pick(8)}`
  const secret = Array.from(bytes.slice(8), (b) => alphabet[b % 32]).join('')
  return { reference, secret }
}

const submittedKeys = new Map<string, string>()

/* ---------------- public / reporter ---------------- */

export const mock = {
  async safetyInfo(): Promise<SafetyInfoResponse> {
    await wait()
    return {
      emergencyContacts: [],
      message: 'No verified emergency contacts are configured in this demo.',
      demo: true,
    }
  },

  async submitReport(payload: ReportCreateRequest, key: string): Promise<ReportCreateResponse> {
    await wait()
    if (submittedKeys.has(key)) throw new ApiError(409, 'DUPLICATE_SUBMISSION')
    if (!payload.consents.c1) throw new ApiError(422, 'VALIDATION_ERROR')
    const d = payload.details
    if (!d.categories?.length && !d.description?.trim()) throw new ApiError(422, 'VALIDATION_ERROR')

    const { reference, secret } = newReference()
    submittedKeys.set(key, reference)
    const id = uuid()
    reports.push({
      id,
      reference,
      secret,
      createdDate: today(),
      status: 'received',
      priority: null,
      flags: flags({ userReportedUrgent: payload.userReportedUrgent }),
      categories: d.categories ?? [],
      relationship: d.relationship ?? null,
      description: d.description ?? '',
      place: d.place ?? '',
      dateMode: d.dateMode,
      dateNote: d.dateNote ?? '',
      helpWanted: d.helpWanted ?? [],
      userReportedUrgent: payload.userReportedUrgent,
      incomplete: !d.description?.trim(),
      assignedToId: null,
      blocked: [],
      evidence: [],
      messages: [],
    })
    audit('report.created', id, null)
    return {
      reference,
      secret: `${secret.slice(0, 4)}-${secret.slice(4, 8)}-${secret.slice(8, 12)}-${secret.slice(12, 16)}-${secret.slice(16, 20)}`,
      status: 'received',
      createdDate: today(),
      incomplete: !d.description?.trim(),
      notice: 'Save this secret now. It will not be shown again and cannot be reset.',
    }
  },

  async trackingLogin(reference: string, secret: string): Promise<TrackingSessionResponse> {
    await wait()
    const report = reports.find((r) => normalise(r.reference) === normalise(reference))
    if (!report || report.secret !== normalise(secret)) throw new ApiError(401, 'INVALID_CREDENTIALS')
    return { token: `mock-reporter:${report.id}`, expiresInSeconds: 900 }
  },

  async trackingReport(): Promise<TrackingResponse> {
    await wait()
    const r = currentReporterReport()
    return {
      reference: r.reference,
      createdDate: r.createdDate,
      statusLabel: labelFor(r.status),
      submission: {
        categories: r.categories,
        description: r.description,
        dateMode: r.dateMode,
        dateNote: r.dateNote,
        place: r.place,
        userReportedUrgent: r.userReportedUrgent,
        evidenceCount: r.evidence.length,
      },
      unreadMessages: r.messages.filter((m) => !m.read).length,
    }
  },

  async trackingMessages(): Promise<TrackingMessagesResponse> {
    await wait()
    const r = currentReporterReport()
    const out = r.messages.map((m) => ({ ...m }))
    r.messages.forEach((m) => (m.read = true))
    return { messages: out }
  },

  async uploadEvidence(file: File): Promise<EvidenceUploadResponse> {
    await wait()
    const r = currentReporterReport()
    if (file.size > 5 * 1024 * 1024) throw new ApiError(413, 'PAYLOAD_TOO_LARGE')
    if (!['image/jpeg', 'image/png', 'application/pdf', 'text/plain'].includes(file.type))
      throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE')
    const evidenceId = uuid()
    r.evidence.push({
      evidenceId,
      source: 'upload',
      mimeType: file.type,
      sizeBytes: file.size,
      scanResult: 'clean',
      addedDate: today(),
    })
    audit('evidence.added', r.id, null, null, 'evidence')
    return {
      evidenceId,
      mimeType: file.type,
      sizeBytes: file.size,
      scanResult: 'clean',
      metadataStripped: false,
      prototypeNote: 'Scanning and metadata stripping are simulated in this demo.',
    }
  },

  async semaShare(manifest: SemaShareManifest): Promise<SemaShareResponse> {
    await wait()
    const r = currentReporterReport()
    if (!manifest.consentC7) throw new ApiError(422, 'VALIDATION_ERROR')
    const receipt = manifest.items.map((item) => {
      const evidenceId = uuid()
      r.evidence.push({
        evidenceId,
        source: 'sema_share',
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        scanResult: 'clean',
        addedDate: today(),
      })
      return { clientItemId: item.clientItemId, evidenceId, stored: true }
    })
    audit('evidence.shared', r.id, null, null, 'evidence')
    return {
      sharedAt: nowIso(),
      receipt,
      notice: 'The copy on this server and the copy in your vault are independent.',
    }
  },

  async withdraw(): Promise<WithdrawalResponse> {
    await wait()
    const r = currentReporterReport()
    if (r.status === 'closed') throw new ApiError(409, 'CONFLICT')
    r.status = 'closed'
    r.assignedToId = null
    audit('report.withdrawn', r.id, null)
    return {
      statusLabel: 'Closed',
      withdrawnAt: nowIso(),
      notice: 'Contact has stopped. Retention rules for closed records need legal review.',
    }
  },

  async deleteReport(): Promise<DeletionResponse> {
    await wait()
    const r = currentReporterReport()
    reports.splice(reports.indexOf(r), 1)
    audit('report.deleted', r.id, null)
    return {
      deletedAt: nowIso(),
      notice: 'All data this demo holds for the report has been deleted. A content-free audit entry remains.',
    }
  },

  async services(query: ServiceQuery): Promise<ServiceDirectoryResponse> {
    await wait()
    let items = directory
    if (query.category) items = items.filter((s) => s.category === query.category)
    if (query.cost) items = items.filter((s) => s.cost === query.cost)
    if (query.language) items = items.filter((s) => s.languages?.includes(query.language!))
    if (query.region) items = items.filter((s) => s.region?.toLowerCase().includes(query.region!.toLowerCase()))
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: items.length }
  },

  /* ---------------- staff ---------------- */

  async staffLogin(username: string, password: string) {
    await wait()
    const staff = staffAccounts.find((s) => s.username === username.trim())
    if (!staff || password !== MOCK_STAFF_PASSWORD) throw new ApiError(401, 'INVALID_CREDENTIALS')
    return { mfaToken: `mock-mfa:${staff.username}`, expiresInSeconds: 300 }
  },

  async staffMfa(mfaToken: string, code: string): Promise<StaffMfaResponse> {
    await wait()
    const staff = staffAccounts.find((s) => `mock-mfa:${s.username}` === mfaToken)
    if (!staff || code !== MOCK_MFA_CODE) throw new ApiError(401, 'INVALID_CREDENTIALS')
    return {
      token: `mock-staff:${staff.username}`,
      expiresInSeconds: 900,
      staff: { displayName: staff.displayName, roles: staff.roles, canViewEvidence: staff.canViewEvidence },
    }
  },

  async staffQueue(status: string | undefined, page: number, pageSize: number): Promise<StaffQueueResponse> {
    await wait()
    const me = currentStaff()
    if (hasRole(me, 'audit_admin') && me.roles.length === 1) throw new ApiError(403, 'FORBIDDEN')
    const rank = { urgent: 3, elevated: 2, standard: 1 } as const
    let list = reports.filter((r) => !r.blocked.includes(me.id))
    if (!hasRole(me, 'screening_staff')) list = list.filter((r) => r.assignedToId === me.id)
    if (status) list = list.filter((r) => r.status === status)
    list = [...list].sort(
      (a, b) =>
        (b.priority ? rank[b.priority] : 0) - (a.priority ? rank[a.priority] : 0) ||
        Number(b.userReportedUrgent) - Number(a.userReportedUrgent) ||
        a.createdDate.localeCompare(b.createdDate),
    )
    return {
      items: list.slice((page - 1) * pageSize, page * pageSize).map(toQueueItem),
      page,
      pageSize,
      total: list.length,
    }
  },

  async staffCase(id: string): Promise<StaffCaseResponse> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    if (r.blocked.includes(me.id)) throw new ApiError(403, 'FORBIDDEN')
    const assignee = staffAccounts.find((s) => s.id === r.assignedToId)
    const summary = {
      id: r.id,
      reference: r.reference,
      status: r.status,
      priority: r.priority,
      assignedTo: assignee ? { displayName: assignee.displayName } : null,
    }
    if (hasRole(me, 'screening_staff')) {
      const q = toQueueItem(r)
      return { ...summary, createdDate: q.createdDate, categories: q.categories, relationship: q.relationship, flags: q.flags, hasEvidence: q.hasEvidence, incomplete: q.incomplete }
    }
    if (hasRole(me, 'case_worker') && r.assignedToId === me.id) {
      audit('case.opened', r.id, 'case_worker')
      return {
        ...summary,
        details: {
          description: r.description,
          dateMode: r.dateMode,
          dateNote: r.dateNote,
          place: r.place,
          helpWanted: r.helpWanted,
        },
        evidenceCount: r.evidence.length,
      }
    }
    throw new ApiError(403, 'FORBIDDEN')
  },

  async triage(id: string, body: TriageRequest): Promise<TriageResponse> {
    await wait()
    const me = currentStaff()
    if (!hasRole(me, 'screening_staff')) throw new ApiError(403, 'FORBIDDEN')
    const r = findReport(id)
    if (r.status === 'closed') throw new ApiError(409, 'CONFLICT')
    r.priority = body.priority
    r.flags = { ...r.flags, ...body.flags }
    audit('triage.updated', r.id, 'screening_staff', body.reasonCode)
    return { priority: body.priority, flags: body.flags, priorityReasonCode: body.reasonCode, setAt: nowIso() }
  },

  async caseWorkers(reportId?: string): Promise<CaseWorkersResponse> {
    await wait()
    const me = currentStaff()
    if (!hasRole(me, 'screening_staff')) throw new ApiError(403, 'FORBIDDEN')
    const blocked = reportId ? reports.find((r) => r.id === reportId)?.blocked ?? [] : []
    return {
      items: staffAccounts
        .filter((s) => hasRole(s, 'case_worker') && !blocked.includes(s.id))
        .map((s) => ({ id: s.id, displayName: s.displayName })),
    }
  },

  async assign(id: string, staffId: string): Promise<AssignmentResponse> {
    await wait()
    const me = currentStaff()
    if (!hasRole(me, 'screening_staff')) throw new ApiError(403, 'FORBIDDEN')
    const r = findReport(id)
    const target = staffAccounts.find((s) => s.id === staffId && hasRole(s, 'case_worker'))
    const allowed = r.status === 'initial_screening' || (r.status === 'assigned' && !r.assignedToId)
    if (!target || r.blocked.includes(target.id) || !allowed) throw new ApiError(409, 'INVALID_TRANSITION')
    r.assignedToId = target.id
    r.status = 'assigned'
    audit('assignment.changed', r.id, 'screening_staff')
    return { status: 'assigned', assignedTo: { displayName: target.displayName } }
  },

  async changeStatus(id: string, toStatus: ReportStatus, closureReason?: ClosureReason): Promise<StatusChangeResponse> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    const screening = hasRole(me, 'screening_staff')
    const worker = hasRole(me, 'case_worker') && r.assignedToId === me.id
    if (!screening && !worker) throw new ApiError(403, 'FORBIDDEN')
    const from = r.status
    const ok =
      (screening && from === 'received' && toStatus === 'initial_screening') ||
      (screening && from === 'initial_screening' && toStatus === 'closed') ||
      (worker && from === 'assigned' && toStatus === 'support_in_progress') ||
      (worker && from === 'support_in_progress' && toStatus === 'resolved') ||
      (worker && ['assigned', 'support_in_progress', 'resolved'].includes(from) && toStatus === 'closed')
    if (!ok) throw new ApiError(409, 'INVALID_TRANSITION')
    if (toStatus === 'closed' && !closureReason) throw new ApiError(422, 'VALIDATION_ERROR')
    r.status = toStatus
    audit('status.changed', r.id, screening ? 'screening_staff' : 'case_worker', closureReason ?? null)
    return { status: toStatus, updatedAt: nowIso() }
  },

  async evidenceList(id: string): Promise<EvidenceListResponse> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    if (!hasRole(me, 'case_worker') || r.assignedToId !== me.id || !me.canViewEvidence)
      throw new ApiError(403, 'FORBIDDEN')
    audit('evidence.listed', r.id, 'case_worker', null, 'evidence')
    return { items: r.evidence }
  },

  async evidenceContent(id: string, evidenceId: string, reason: AccessReason): Promise<Blob> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    if (!hasRole(me, 'case_worker') || r.assignedToId !== me.id || !me.canViewEvidence)
      throw new ApiError(403, 'FORBIDDEN')
    const item = r.evidence.find((e) => e.evidenceId === evidenceId)
    if (!item) throw new ApiError(404, 'NOT_FOUND')
    audit('evidence.opened', r.id, 'case_worker', reason, 'evidence')
    return new Blob(['Demo evidence file (fictional content).'], { type: 'text/plain' })
  },

  async sendMessage(id: string, body: string): Promise<StaffMessageResponse> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    if (!hasRole(me, 'case_worker') || r.assignedToId !== me.id) throw new ApiError(403, 'FORBIDDEN')
    if (!body.trim() || body.length > 1000) throw new ApiError(422, 'VALIDATION_ERROR')
    const message = { id: uuid(), sentAt: nowIso(), from: 'Case worker', body, read: false }
    r.messages.push(message)
    audit('message.sent', r.id, 'case_worker')
    return { messageId: message.id, sentAt: message.sentAt }
  },

  async declareConflict(id: string): Promise<ConflictResponse> {
    await wait()
    const me = currentStaff()
    const r = findReport(id)
    if (!hasRole(me, 'case_worker') || r.assignedToId !== me.id) throw new ApiError(403, 'FORBIDDEN')
    r.assignedToId = null
    r.blocked.push(me.id)
    audit('conflict.declared', r.id, 'case_worker', 'personal_conflict')
    return { assignmentEnded: true, status: r.status, needsReassignment: true }
  },

  async auditEvents(query: AuditQuery): Promise<AuditEventResponse> {
    await wait()
    const me = currentStaff()
    if (!hasRole(me, 'audit_admin')) throw new ApiError(403, 'FORBIDDEN')
    let items = mockAudit
    if (query.action) items = items.filter((e) => e.action === query.action)
    if (query.recordId) items = items.filter((e) => e.recordId === query.recordId)
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: items.length }
  },
}

const directory: ServiceEntry[] = [
  {
    id: 'd-1',
    name: 'Demo Community Health Clinic (fictional)',
    category: 'medical',
    region: 'Demo Region',
    city: 'Demo City',
    hours: null,
    languages: ['am', 'en'],
    cost: 'free',
    accessibility: null,
    focus: null,
    acceptsReferrals: false,
    participatesInStatus: false,
    contactPhone: '000-000-0000 (fictional)',
    source: 'Demo seed data',
    lastVerifiedDate: '2026-11-01',
    mayBeOutOfDate: false,
    isDemo: true,
  },
  {
    id: 'd-2',
    name: 'Demo Counselling Circle (fictional)',
    category: 'psychosocial',
    region: null,
    city: null,
    hours: null,
    languages: ['en'],
    cost: null,
    accessibility: null,
    focus: 'Group support',
    acceptsReferrals: false,
    participatesInStatus: false,
    contactPhone: null,
    source: 'Demo seed data',
    lastVerifiedDate: '2026-02-01',
    mayBeOutOfDate: true,
    isDemo: true,
  },
  {
    id: 'd-3',
    name: 'Demo Digital Safety Desk (fictional)',
    category: 'digital_safety',
    region: 'Demo Region',
    city: null,
    hours: null,
    languages: ['en'],
    cost: 'free',
    accessibility: null,
    focus: null,
    acceptsReferrals: false,
    participatesInStatus: false,
    contactPhone: null,
    source: 'Demo seed data',
    lastVerifiedDate: '2026-11-15',
    mayBeOutOfDate: false,
    isDemo: true,
  },
]
