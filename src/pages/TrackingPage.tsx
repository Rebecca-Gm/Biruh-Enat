import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { describeError } from '../api/errors'
import { deleteReport, getTrackingMessages, getTrackingReport, withdrawReport } from '../api/reporter'
import { clearReporterSession, reporterToken } from '../api/session'
import { EvidenceUploader } from '../components/EvidenceUploader'
import { Badge, Empty, ErrorNotice, Loading, SuccessNotice } from '../components/ui'
import { useStore } from '../hooks/useStore'
import { categoryLabels } from '../labels'
import type { TrackingMessage, TrackingResponse } from '../types'

export function TrackingPage() {
  const token = useStore(reporterToken)
  const navigate = useNavigate()
  const [report, setReport] = useState<TrackingResponse | null>(null)
  const [messages, setMessages] = useState<TrackingMessage[] | null>(null)
  const [messagesFailed, setMessagesFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<null | 'withdraw' | 'delete'>(null)
  const [busy, setBusy] = useState(false)
  const leaving = useRef(false)
  const [actionError, setActionError] = useState('')
  const [withdrawNotice, setWithdrawNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setReport(await getTrackingReport())
      try {
        setMessages((await getTrackingMessages()).messages)
        setMessagesFailed(false)
      } catch {
        // Messages are an optional feature on the backend.
        setMessagesFailed(true)
      }
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (reporterToken.get()) void load()
  }, [load])

  if (!token && !leaving.current) {
    return (
      <Navigate
        to="/reporting/track"
        replace
        state={{ notice: 'Your session has ended. Please sign in again.' }}
      />
    )
  }

  const leave = (notice?: string) => {
    leaving.current = true
    navigate('/reporting/track', { replace: true, state: notice ? { notice } : undefined })
    clearReporterSession()
  }

  const withdraw = async () => {
    setBusy(true)
    setActionError('')
    try {
      const result = await withdrawReport()
      setWithdrawNotice(result.notice)
      setConfirming(null)
      await load()
    } catch (caught) {
      setActionError(describeError(caught))
      setConfirming(null)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setActionError('')
    try {
      const result = await deleteReport()
      leave(result.notice)
    } catch (caught) {
      setActionError(describeError(caught))
      setConfirming(null)
      setBusy(false)
    }
  }

  if (loading) return <section className="page page--narrow"><Loading label="Loading your report…" /></section>

  if (error || !report) {
    return (
      <section className="page page--narrow">
        <ErrorNotice onRetry={() => void load()}>{error || 'This is not available.'}</ErrorNotice>
        <button className="button button--quiet" type="button" onClick={() => leave()}>
          Back to sign in
        </button>
      </section>
    )
  }

  const closed = report.statusLabel === 'Closed'

  return (
    <section className="page page--narrow" aria-labelledby="tracking-title">
      <div className="page-head">
        <h1 id="tracking-title">Your report</h1>
        <button className="button button--quiet" type="button" onClick={() => leave()}>
          Sign out
        </button>
      </div>

      <dl className="facts">
        <div>
          <dt>Reference</dt>
          <dd className="mono">{report.reference}</dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>{report.createdDate}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <Badge tone={closed ? 'neutral' : 'rose'}>{report.statusLabel}</Badge>
          </dd>
        </div>
      </dl>

      {withdrawNotice && <SuccessNotice>{withdrawNotice}</SuccessNotice>}

      <h2>What you told us</h2>
      <dl className="facts facts--stack">
        <div>
          <dt>Categories</dt>
          <dd>
            {report.submission.categories.length
              ? report.submission.categories.map((c) => categoryLabels[c]).join(', ')
              : 'None chosen'}
          </dd>
        </div>
        <div>
          <dt>Description</dt>
          <dd className="prewrap">{report.submission.description || 'No description'}</dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>{report.submission.dateNote || report.submission.dateMode}</dd>
        </div>
        <div>
          <dt>Place</dt>
          <dd>{report.submission.place || 'Not given'}</dd>
        </div>
        <div>
          <dt>Marked urgent by you</dt>
          <dd>{report.submission.userReportedUrgent ? 'Yes' : 'No'}</dd>
        </div>
        <div>
          <dt>Files added</dt>
          <dd>{report.submission.evidenceCount}</dd>
        </div>
      </dl>

      <h2>Messages</h2>
      {messagesFailed && <p className="muted">Messages could not be loaded right now.</p>}
      {!messagesFailed && messages && messages.length === 0 && <Empty>No messages yet.</Empty>}
      {messages && messages.length > 0 && (
        <ul className="messages">
          {messages.map((m) => (
            <li key={m.id}>
              <p className="muted">
                {m.from} · {m.sentAt.slice(0, 10)}
              </p>
              <p className="prewrap">{m.body}</p>
            </li>
          ))}
        </ul>
      )}

      {!closed && (
        <>
          <h2>Add evidence</h2>
          <EvidenceUploader onUploaded={() => void load()} />
        </>
      )}

      <h2>Stop or remove</h2>
      <p className="muted">
        Withdrawing stops contact and closes the report. Deleting removes what this demo holds for the report. A
        content-free audit entry remains; backups are not modelled, so do not rely on this as permanent deletion.
      </p>
      {actionError && <ErrorNotice>{actionError}</ErrorNotice>}

      {confirming === null && (
        <div className="actions">
          {!closed && (
            <button className="button button--quiet" type="button" onClick={() => setConfirming('withdraw')}>
              Withdraw report
            </button>
          )}
          <button className="button button--danger" type="button" onClick={() => setConfirming('delete')}>
            Delete report
          </button>
        </div>
      )}
      {confirming !== null && (
        <div className="notice" role="group" aria-label="Confirm">
          <p>
            {confirming === 'delete'
              ? 'Delete everything this demo holds for this report? You will not be able to track it again.'
              : 'Withdraw this report? Staff will stop working on it and it will be closed.'}
          </p>
          <div className="actions">
            <button
              className={confirming === 'delete' ? 'button button--danger' : 'button'}
              type="button"
              disabled={busy}
              onClick={() => void (confirming === 'delete' ? remove() : withdraw())}
            >
              {busy ? 'Working…' : 'Yes, continue'}
            </button>
            <button className="button button--quiet" type="button" disabled={busy} onClick={() => setConfirming(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <p className="muted">
        Need support? <Link to="/reporting/support">Browse the demo directory</Link>.
      </p>
    </section>
  )
}
