import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { describeError } from '../api/errors'
import { trackingLogin } from '../api/reporter'
import { reporterToken } from '../api/session'
import { ErrorNotice, InfoNotice } from '../components/ui'

type LocationState = { notice?: string } | null

export function TrackLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const notice = (location.state as LocationState)?.notice
  const [reference, setReference] = useState('')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Starting here always starts clean: an old session is dropped.
  useEffect(() => {
    reporterToken.clear()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!reference.trim() || !secret.trim()) {
      setError('Enter both your reference and your secret.')
      return
    }
    setBusy(true)
    try {
      await trackingLogin(reference.trim(), secret.trim())
      setSecret('')
      // Nothing about the report goes in the URL or history state.
      navigate('/reporting/track/report', { replace: true })
    } catch (caught) {
      setSecret('')
      setError(describeError(caught, 'tracking-login'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page page--narrow" aria-labelledby="track-title">
      <h1 id="track-title">Track your report</h1>
      <p className="lede">Enter the reference and secret you saved when you made your report.</p>
      {notice && <InfoNotice>{notice}</InfoNotice>}

      <form className="form" onSubmit={submit} autoComplete="off">
        <label className="field">
          <span>Reference</span>
          <input value={reference} onChange={(e) => setReference(e.target.value)} autoCapitalize="characters" spellCheck={false} />
        </label>
        <label className="field">
          <span>Secret</span>
          <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} spellCheck={false} autoComplete="off" />
        </label>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </form>
      <p className="muted">There is no way to reset a lost secret. This keeps reports anonymous.</p>
    </section>
  )
}
