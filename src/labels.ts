import type {
  AccessReason,
  AuditAction,
  ClosureReason,
  IncidentCategory,
  OnlineSubtype,
  Priority,
  Relationship,
  ReportStatus,
  ServiceCategory,
  TriageReasonCode,
} from './types'

export const categoryLabels: Record<IncidentCategory, string> = {
  physical: 'Physical abuse',
  sexual: 'Sexual abuse',
  emotional_psychological: 'Emotional or psychological abuse',
  economic: 'Economic abuse',
  harmful_traditional_practices: 'Harmful traditional practices',
  online_technology: 'Online or technology-facilitated abuse',
  other: 'Other',
  not_sure: 'Not sure',
}

export const onlineSubtypeLabels: Record<OnlineSubtype, string> = {
  harassment: 'Harassment',
  cyberstalking: 'Cyberstalking',
  threats_blackmail: 'Threats or blackmail',
  impersonation: 'Impersonation',
  intimate_image_sharing: 'Intimate image sharing',
}

/**
 * UNRESOLVED: Document 2 (DB CHECK list [Q]) is used. Stage 1 used self/third_party.
 * Confirm against the backend DTO and edit this one list if it differs.
 */
export const relationshipLabels: Record<Relationship, string> = {
  self: 'Myself',
  someone_i_know: 'Someone I know',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
}

export const statusLabels: Record<ReportStatus, string> = {
  received: 'Received',
  initial_screening: 'Initial screening',
  assigned: 'Assigned',
  support_in_progress: 'Support in progress',
  resolved: 'Resolved',
  closed: 'Closed',
}

export const priorityLabels: Record<Priority, string> = {
  standard: 'Standard',
  elevated: 'Elevated',
  urgent: 'Urgent',
}

export const serviceCategoryLabels: Record<ServiceCategory, string> = {
  medical: 'Medical',
  psychosocial: 'Psychosocial',
  legal: 'Legal',
  shelter: 'Shelter',
  social_economic: 'Social and economic',
  digital_safety: 'Digital safety',
  information_only: 'Information only',
}

export const closureReasonLabels: Record<ClosureReason, string> = {
  resolved: 'Resolved',
  withdrawn: 'Withdrawn',
  out_of_scope: 'Out of scope',
  duplicate: 'Duplicate',
  unable_to_proceed: 'Unable to proceed',
  transferred_with_consent: 'Transferred with consent',
  safeguarding_handed_over: 'Safeguarding handed over',
  other: 'Other',
}

export const triageReasonLabels: Record<TriageReasonCode, string> = {
  reporter_reported_danger: 'Reporter reported danger',
  ongoing_threats: 'Ongoing threats',
  sensitive_media_involved: 'Sensitive media involved',
  routine_review: 'Routine review',
  other: 'Other',
}

export const accessReasonLabels: Record<AccessReason, string> = {
  case_review: 'Case review',
  safeguarding_check: 'Safeguarding check',
  supervisor_review: 'Supervisor review',
  other: 'Other',
}

export const helpLabels: Record<string, string> = {
  psychosocial: 'Psychosocial support',
  digital_safety: 'Digital safety support',
}

export const auditActions: AuditAction[] = [
  'report.created', 'report.withdrawn', 'report.deleted', 'evidence.added', 'evidence.shared',
  'evidence.listed', 'evidence.opened', 'queue.viewed', 'case.opened', 'triage.updated',
  'assignment.changed', 'status.changed', 'conflict.declared', 'message.sent',
  'staff.login.succeeded', 'staff.login.failed', 'access.denied', 'audit.viewed',
]

export const labelOf = (map: Record<string, string>, key: string) => map[key] ?? key
