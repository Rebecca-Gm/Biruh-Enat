import { CaseStatus as S, Role as R } from '@prisma/client';

export const CLOSURE_REASONS = [
  'RESOLVED',
  'WITHDRAWN',
  'OUT_OF_SCOPE',
  'DUPLICATE',
  'UNABLE_TO_PROCEED',
  'TRANSFERRED_WITH_CONSENT',
  'SAFEGUARDING_HANDED_OVER',
  'OTHER',
];
export const EARLY_CLOSE_REASONS = ['OUT_OF_SCOPE', 'DUPLICATE', 'WITHDRAWN'];

export const PRIORITY_REASONS = [
  'USER_REPORTED_URGENT',
  'THREAT_DESCRIBED',
  'ONGOING_HARM',
  'STANDARD_ASSESSMENT',
  'REVIEW_UPDATE',
  'OTHER_DOCUMENTED',
];

export const EVIDENCE_REASONS = [
  'CASE_REVIEW',
  'SAFETY_ASSESSMENT',
  'REFERRAL_PREPARATION',
  'SUPERVISOR_REVIEW',
];

interface Rule {
  from: S;
  to: S;
  roles: R[];
}

// Section 14.2 of the Use Case Specification. Anything not listed is refused.
export const TRANSITIONS: Rule[] = [
  { from: S.RECEIVED, to: S.INITIAL_SCREENING, roles: [R.SCREENER] },
  { from: S.INITIAL_SCREENING, to: S.ASSIGNED, roles: [R.SCREENER, R.ORG_ADMIN] },
  { from: S.INITIAL_SCREENING, to: S.CLOSED, roles: [R.SCREENER] },
  { from: S.ASSIGNED, to: S.SUPPORT_IN_PROGRESS, roles: [R.CASE_WORKER] },
  { from: S.ASSIGNED, to: S.CLOSED, roles: [R.CASE_WORKER] },
  { from: S.SUPPORT_IN_PROGRESS, to: S.RESOLVED, roles: [R.CASE_WORKER] },
  { from: S.SUPPORT_IN_PROGRESS, to: S.CLOSED, roles: [R.CASE_WORKER] },
  { from: S.RESOLVED, to: S.CLOSED, roles: [R.CASE_WORKER, R.ORG_ADMIN] },
  { from: S.CLOSED, to: S.SUPPORT_IN_PROGRESS, roles: [R.CASE_WORKER, R.ORG_ADMIN] }, // reopen
];

export function findTransition(from: S, to: S): Rule | undefined {
  return TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export function reporterLabel(s: S): string {
  switch (s) {
    case S.RECEIVED:
      return 'Received';
    case S.INITIAL_SCREENING:
    case S.ASSIGNED:
      return 'Being reviewed';
    case S.SUPPORT_IN_PROGRESS:
      return 'Support in progress';
    default:
      return 'Closed';
  }
}

export const DEFAULT_CLOSURE_MESSAGES: Record<string, string> = {
  RESOLVED: 'This report has been closed. Thank you for reaching out.',
  WITHDRAWN: 'This report was withdrawn.',
  OUT_OF_SCOPE:
    'We could not help with this report. You can still look at the support directory for other services.',
  DUPLICATE: 'This report was linked to another report and closed.',
  UNABLE_TO_PROCEED: 'We were not able to continue with this report. You can submit a new report at any time.',
  TRANSFERRED_WITH_CONSENT: 'This report was passed on as you agreed.',
  SAFEGUARDING_HANDED_OVER: 'This report was handed to the team responsible for it.',
  OTHER: 'This report has been closed.',
};
