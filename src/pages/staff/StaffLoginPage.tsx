import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { describeError } from '../../api/errors'
import { staffLogin, staffMfa } from '../../api/staff'
import { staffExpired, staffProfile, staffToken } from '../../api/session'
import { ErrorNotice, InfoNotice } from '../../components/ui'
import { mockMode } from '../../config'
import { useStore } from '../../hooks/useStore'
import { MOCK_MFA_CODE, MOCK_STAFF_PASSWORD } from '../../mocks/backend'

export function StaffLoginPage() {
  const token = useStore(staffToken)
  const profile = useStore(staffProfile)
  const expired = useStore(staffExpired)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => staffExpired.clear(), [])

  if (token && profile) {
    const auditOnly = profile.roles.length === 1 && profile.roles[0] === 'audit_admin'
    return <Navigate to={auditOnly ? '/staff/audit' : '/staff'} replace />
  }

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await staffLogin(username.trim(), password)
      setMfaToken(result.mfaToken)
      setPassword('')
    } catch (caught) {
      setPassword('')
      setError(describeError(caught, 'staff-login'))
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!mfaToken) return
    setError('')
    setBusy(true)
    try {
      await staffMfa(mfaToken, code.trim())
      setCode('')
      // The redirect above picks the right landing page once the session is set.
    } catch (caught) {
      setCode('')
      setError(describeError(caught, 'staff-mfa'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page page--narrow" aria-labelledby="staff-login-title">
      <h1 id="staff-login-title">Staff sign in</h1>
      <p className="lede">Demo staff accounts only.</p>
      {expired && <InfoNotice>Your staff session ended. Please sign in again.</InfoNotice>}

      {!mfaToken ? (
        <form className="form" onSubmit={submitPassword} autoComplete="off">
          <label className="field">
            <span>Username</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" spellCheck={false} required />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" required />
          </label>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <button className="button" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
          {mockMode && (
            <p className="hint">
              Mock mode accounts: screener.demo, caseworker.demo, caseworker2.demo, auditor.demo. Password:{' '}
              {MOCK_STAFF_PASSWORD}
            </p>
          )}
        </form>
      ) : (
        <form className="form" onSubmit={submitCode} autoComplete="off">
          <InfoNotice>
            Demo MFA: this step uses a fixed demo code. It is not real multi-factor authentication.
          </InfoNotice>
          <label className="field">
            <span>Demo MFA code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="off" required />
          </label>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <button className="button" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          {mockMode && <p className="hint">Mock mode code: {MOCK_MFA_CODE}</p>}
        </form>
      )}
    </section>
  )
}
