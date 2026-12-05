// Types follow Document 1 (API-01 .. API-23). If the backend DTOs differ, fix them HERE.

export type LoadingState = 'idle' | 'loading' | 'success' | 'error'

export type ReportMode = 'anonymous'

export type ReportStatus =
  | 'received'
  | 'initial_screening'
  | 'assigned'
  | 'support_in_progress'
  | 'resolved'
  | 'closed'

export type StatusLabel = 'Received' | 'Being reviewed' | 'Support in progress' | 'Closed'

export type IncidentCategory =
  | 'physical'
  | 'sexual'
  | 'emotional_psychological'
  | 'economic'
  | 'harmful_traditional_practices'
  | 'online_technology'
  | 'other'
  | 'not_sure'

export type OnlineSubtype =
  | 'harassment'
  | 'cyberstalking'
  | 'threats_blackmail'
  | 'impersonation'
  | 'intimate_image_sharing'

/** Document 2 (DB CHECK list, marked [Q]). UNRESOLVED against backend DTO; see README. */
export type Relationship = 'self' | 'someone_i_know' | 'other' | 'prefer_not_to_say'

export type DateMode = 'exact' | 'approximate' | 'unknown'

export type ReportCreateRequest = {
  mode: ReportMode
  consents: {
    c1: true
    /** Optional consent, never pre-selected. */
    c2: boolean
    textVersion: string
    language: string
  }
  userReportedUrgent: boolean
  details: {
    relationship?: Relationship
    categories?: IncidentCategory[]
    onlineSubtypes?: OnlineSubtype[]
    ongoing?: 'yes' | 'no' | 'not_sure'
    dateMode: DateMode
    dateFrom?: string
    dateTo?: string
    dateNote?: string
    place?: string
    description?: string
    helpWanted?: string[]
  }
}

export type ReportCreateResponse = {
  reference: string
  secret: string
  status: 'received'
  createdDate: string
  incomplete: boolean
  notice: string
}

export type SafetyInfoResponse = {
  /** The demo ships no emergency contact entries; no contact shape is defined by the documents. */
  emergencyContacts: unknown[]
  message: string
  demo: true
}

export type TrackingSessionRequest = { reference: string; secret: string }
export type TrackingSessionResponse = { token: string; expiresInSeconds: number }

export type TrackingResponse = {
  reference: string
  createdDate: string
  statusLabel: StatusLabel
  submission: {
    categories: IncidentCategory[]
    description: string
    dateMode: DateMode
    dateNote: string
    place: string
    userReportedUrgent: boolean
    evidenceCount: number
  }
  unreadMessages: number
}

export type TrackingMessage = {
  id: string
  sentAt: string
  from: string
  body: string
  read: boolean
}

export type TrackingMessagesResponse = { messages: TrackingMessage[] }

export type EvidenceUploadResponse = {
  evidenceId: string
  mimeType: string
  sizeBytes: number
  scanResult: string
  metadataStripped: boolean
  prototypeNote: string
}

export type WithdrawalResponse = { statusLabel: StatusLabel; withdrawnAt: string; notice: string }
export type DeletionResponse = { deletedAt: string; notice: string }

export type SemaManifestItem =
  | {
      clientItemId: string
      kind: 'file'
      mimeType: string
      sizeBytes: number
      fingerprintSha256: string
    }
  | {
      clientItemId: string
      kind: 'text'
      mimeType: 'text/plain'
      sizeBytes: number
      text: string
    }

export type SemaShareManifest = {
  consentC7: true
  textVersion: string
  items: SemaManifestItem[]
}

export type SemaShareResponse = {
  sharedAt: string
  receipt: { clientItemId: string; evidenceId: string; stored: boolean }[]
  notice: string
}

export type ServiceCategory =
  | 'medical'
  | 'psychosocial'
  | 'legal'
  | 'shelter'
  | 'social_economic'
  | 'digital_safety'
  | 'information_only'

export type ServiceEntry = {
  id: string
  name: string
  category: ServiceCategory
  region: string | null
  city: string | null
  hours: string | null
  languages: string[] | null
  cost: 'free' | 'paid' | null
  accessibility: string | null
  focus: string | null
  acceptsReferrals: boolean
  participatesInStatus: boolean
  contactPhone: string | null
  source: string
  lastVerifiedDate: string | null
  mayBeOutOfDate: boolean
  isDemo: true
}

export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number }
export type ServiceDirectoryResponse = Paged<ServiceEntry>

export type ServiceQuery = {
  category?: ServiceCategory
  region?: string
  language?: string
  cost?: 'free' | 'paid'
  page?: number
  pageSize?: number
}

/* ---------------- Staff ---------------- */

export type StaffRole = 'screening_staff' | 'case_worker' | 'audit_admin'
export type Priority = 'standard' | 'elevated' | 'urgent'

export type StaffLoginRequest = { username: string; password: string }
export type StaffLoginResponse = { mfaToken: string; expiresInSeconds: number }
export type StaffMfaRequest = { mfaToken: string; code: string }

export type StaffProfile = {
  displayName: string
  roles: StaffRole[]
  canViewEvidence: boolean
}

export type StaffMfaResponse = {
  token: string
  expiresInSeconds: number
  staff: StaffProfile
}

export type StaffFlags = {
  userReportedUrgent: boolean
  safeguarding: boolean
  technologyFacilitatedRisk: boolean
  restrictedIdentity: boolean
}

export type StaffQueueItem = {
  id: string
  reference: string
  createdDate: string
  alias: 'Anonymous'
  reporterMode: 'anonymous'
  categories: IncidentCategory[]
  relationship?: Relationship | null
  status: ReportStatus
  priority: Priority | null
  flags: StaffFlags
  hasEvidence: boolean
  incomplete: boolean
}

export type StaffQueueResponse = Paged<StaffQueueItem>

export type StaffCaseResponse = {
  id: string
  reference: string
  status: ReportStatus
  priority: Priority | null
  assignedTo: { displayName: string } | null
  // Summary fields: screening staff receive them; the API-14 example for case workers omits them.
  createdDate?: string
  categories?: IncidentCategory[]
  relationship?: Relationship | null
  flags?: StaffFlags
  hasEvidence?: boolean
  incomplete?: boolean
  // Only the assigned case worker receives these.
  details?: {
    description: string
    dateMode: DateMode
    dateNote: string
    place: string
    helpWanted: string[]
  }
  evidenceCount?: number
}

export type TriageReasonCode =
  | 'reporter_reported_danger'
  | 'ongoing_threats'
  | 'sensitive_media_involved'
  | 'routine_review'
  | 'other'

export type TriageRequest = {
  priority: Priority
  flags: { safeguarding: boolean; technologyFacilitatedRisk: boolean; restrictedIdentity: boolean }
  reasonCode: TriageReasonCode
}

export type TriageResponse = {
  priority: Priority
  flags: TriageRequest['flags']
  priorityReasonCode: TriageReasonCode
  setAt: string
}

export type CaseWorker = { id: string; displayName: string }
export type CaseWorkersResponse = { items: CaseWorker[] }
export type AssignmentResponse = { status: ReportStatus; assignedTo: { displayName: string } }

export type ClosureReason =
  | 'resolved'
  | 'withdrawn'
  | 'out_of_scope'
  | 'duplicate'
  | 'unable_to_proceed'
  | 'transferred_with_consent'
  | 'safeguarding_handed_over'
  | 'other'

export type StatusChangeRequest = { toStatus: ReportStatus; closureReason?: ClosureReason }
export type StatusChangeResponse = { status: ReportStatus; updatedAt: string }

export type EvidenceMeta = {
  evidenceId: string
  source: 'upload' | 'sema_share'
  mimeType: string
  sizeBytes: number
  scanResult: string
  addedDate: string
}
export type EvidenceListResponse = { items: EvidenceMeta[] }

export type AccessReason = 'case_review' | 'safeguarding_check' | 'supervisor_review' | 'other'

export type StaffMessageResponse = { messageId: string; sentAt: string }
export type ConflictReason = 'personal_conflict'
export type ConflictResponse = {
  assignmentEnded: boolean
  status: ReportStatus
  needsReassignment: boolean
}

export type AuditAction =
  | 'report.created'
  | 'report.withdrawn'
  | 'report.deleted'
  | 'evidence.added'
  | 'evidence.shared'
  | 'evidence.listed'
  | 'evidence.opened'
  | 'queue.viewed'
  | 'case.opened'
  | 'triage.updated'
  | 'assignment.changed'
  | 'status.changed'
  | 'conflict.declared'
  | 'message.sent'
  | 'staff.login.succeeded'
  | 'staff.login.failed'
  | 'access.denied'
  | 'audit.viewed'

export type AuditEvent = {
  id: string
  occurredAt: string
  actorType: 'staff' | 'system'
  actorRole: StaffRole | null
  action: AuditAction
  recordType: 'report' | 'evidence'
  recordId: string
  reasonCode: string | null
}

export type AuditEventResponse = Paged<AuditEvent>
export type AuditQuery = {
  action?: AuditAction
  recordId?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}
