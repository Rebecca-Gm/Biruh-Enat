import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSafetyInfo } from '../api/reporter'
import { ErrorNotice, Loading } from '../components/ui'
import type { SafetyInfoResponse } from '../types'

export function ReporterWelcomePage() {
  const [info, setInfo] = useState<SafetyInfoResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setFailed(false)
    getSafetyInfo()
      .then((value) => active && setInfo(value))
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [attempt])

  return (
    <section className="page page--narrow" aria-labelledby="welcome-title">
      <h1 id="welcome-title">You are not alone. Take your time.</h1>
      <p className="lede">
        Biruh-Enat is a fictional prototype of a reporting service. It is not an emergency service.
      </p>

      {loading && <Loading label="Loading safety information…" />}
      {failed && <ErrorNotice onRetry={() => setAttempt((n) => n + 1)}>Safety information could not be loaded.</ErrorNotice>}
      {!loading && !failed && info && info.emergencyContacts.length === 0 && (
        <div className="notice">
          <p>{info.message}</p>
        </div>
      )}

      <div className="actions">
        <Link className="button" to="/reporting/report">
          Make a demo report
        </Link>
        <Link className="button button--quiet" to="/reporting/track">
          Track a report
        </Link>
        <Link className="button button--quiet" to="/reporting/support">
          Find support
        </Link>
      </div>

      <p className="muted">
        Anonymous submission does not guarantee you cannot be identified. Your device, browser, network and any
        files you submit can reveal information. A shared or monitored device may expose your activity. This demo
        does not provide production security.
      </p>
    </section>
  )
}
