import { ApiError } from './client'

export type ErrorContext =
  | 'tracking-login'
  | 'staff-login'
  | 'staff-mfa'
  | 'upload'
  | 'generic'

/** Maps any failure to a short, safe message. Raw server text is never shown. */
export function describeError(error: unknown, context: ErrorContext = 'generic'): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'

  if (error.status === 0) return 'Could not reach the server. Check your connection and try again.'
  if (error.status === 429) {
    return error.retryAfterSeconds
      ? `Too many attempts. Please wait ${error.retryAfterSeconds} seconds and try again.`
      : 'Too many attempts. Please wait a while and try again.'
  }

  if (context === 'tracking-login') {
    // One message for every failure, so nothing reveals whether a reference exists.
    return 'Reference or secret is not correct.'
  }
  if (context === 'staff-login') return 'Username or password is not correct.'
  if (context === 'staff-mfa') return 'That code was not accepted, or the sign-in step expired.'

  if (context === 'upload') {
    if (error.status === 413) return 'That file is too large. The demo limit is 5 MB.'
    if (error.status === 415) return 'That file type is not allowed. Use JPEG, PNG, PDF or plain text.'
    if (error.status === 422) return 'That file was rejected. Your report was not affected.'
  }

  switch (error.status) {
    case 401:
      return 'Your session has ended. Please sign in again.'
    case 403:
      return 'You do not have access to this.'
    case 404:
      return 'This is not available.'
    case 409:
      return error.code === 'INVALID_TRANSITION'
        ? 'That change is not allowed for this case right now.'
        : 'That could not be completed because the record has changed or is already closed.'
    case 422:
      return 'Some details need attention. Please review and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}
