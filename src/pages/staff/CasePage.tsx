import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { describeError } from '../../api/errors'
import {
  assignCase,
  changeStatus,
  declareConflict,
  getCaseWorkers,
  getStaffCase,
  sendStaffMessage,
  updateTriage,
} from '../../api/staff'
import { staffProfile } from '../../api/session'
import { EvidencePanel } from '../../components/EvidencePanel'
import { Badge, ErrorNotice, Loading, SuccessNotice } from '../../components/ui'
import { useStore } from '../../hooks/useStore'
import {
  categoryLabels,
  closureReasonLabels,
  helpLabels,
  priorityLabels,
  triageReasonLabels,
  statusLabels,
} from '../../labels'
import type {
  CaseWorker,
  ClosureReason,
  Priority,
  ReportStatus,
  StaffCaseResponse,
  TriageReasonCode,
} from '../../types'

const screeningClosure: ClosureReason[] = ['out_of_scope', 'duplicate', 'withdrawn', 'other']
const workerClosure = Object.keys(closureReasonLabels) as ClosureReason[]

type Move = { to: ReportStatus; label: string; needsReason?: ClosureReason[] }

function movesFor(status: ReportStatus, screening: boolean, worker: boolean): Move[] {
  const moves: Move[] = []
  if (screening && status === 'received') moves.push({ to: 'initial_screening', label: 'Start initial screening' })
  if (screening && status === 'initial_screening') moves.push({ to: 'closed', label: 'Close case', needsReason: screeningClosure })
  if (worker && status === 'assigned') moves.push({ to: 'support_in_progress', label: 'Start support' })
  if (worker && status === 'support_in_progress') moves.push({ to: 'resolved', label: 'Mark resolved' })
  if (worker && (status === 'assigned' || status === 'support_in_progress' || status === 'resolved'))
    moves.push({ to: 'closed', label: 'Close case', needsReason: workerClosure })
  return moves
}

export function CasePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const profile = useStore(staffProfile)
  const [data, setData] = useState<StaffCaseResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  // triage form
  const [priority, setPriority] = useState<Priority>('standard')
  const [safeguarding, setSafeguarding] = useState(false)
  const [techRisk, setTechRisk] = useState(false)
  const [restricted, setRestricted] = useState(false)
  const [triageReason, setTriageReason] = useState<TriageReasonCode | ''>('')
  // assignment
  const [workers, setWorkers] = useState<CaseWorker[]>([])
  const [workerId, setWorkerId] = useState('')
  // status
  const [closure, setClosure] = useState<ClosureReason | ''>('')
  // staff message
  const [body, setBody] = useState('')
  const [confirmConflict, setConfirmConflict] = useState(false)

  const isScreening = !!profile?.roles.includes('screening_staff')
  // Only the assigned case worker receives `details`; its presence means "assigned to me".
  const isAssignedWorker = !!profile?.roles.includes('case_worker') && !!data?.details

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await getStaffCase(id)
      setData(result)
      setPriority(result.priority ?? 'standard')
      setSafeguarding(result.flags?.safeguarding ?? false)
      setTechRisk(result.flags?.technologyFacilitatedRisk ?? false)
      setRestricted(result.flags?.restrictedIdentity ?? false)
    } catch (caught) {
      // 403 and 404 both read as "not available": no hint whether the case exists.
      setData(null)
      setError(describeError(caught))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const needsAssignment = isScreening && !!data && (data.status === 'initial_screening' || (data.status === 'assigned' && !data.assignedTo))

  useEffect(() => {
    if (!needsAssignment) return
    let active = true
    getCaseWorkers(id)
      .then((r) => active && setWorkers(r.items))
      .catch(() => active && setWorkers([]))
    return () => {
      active = false
    }
  }, [needsAssignment, id])

  const run = async (work: () => Promise<string | void>, after: 'reload' | 'queue' = 'reload') => {
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      const done = await work()
      if (done) setMessage(done)
      if (after === 'queue') navigate('/staff', { replace: true })
      else await load()
    } catch (caught) {
      setActionError(describeError(caught))
    } finally {
      setBusy(false)
    }
  }

  if (loading && !data) return <section className="page"><Loading label="Loading case…" /></section>
  if (error || !data) {
    return (
      <section className="page">
        <ErrorNotice>{error || 'This is not available.'}</ErrorNotice>
        <Link className="button button--quiet" to="/staff">Back to cases</Link>
      </section>
    )
  }

  const moves = movesFor(data.status, isScreening, isAssignedWorker)
  const closed = data.status === 'closed'

  const saveTriage = (event: FormEvent) => {
    event.preventDefault()
    if (!triageReason) {
      setActionError('Choose a reason for this priority.')
      return
    }
    void run(async () => {
      await updateTriage(data.id, {
        priority,
        flags: { safeguarding, technologyFacilitatedRisk: techRisk, restrictedIdentity: restricted },
        reasonCode: triageReason,
      })
      return 'Priority saved.'
    })
  }

  const send = (event: FormEvent) => {
    event.preventDefault()
    if (!body.trim()) return
    void run(async () => {
      await sendStaffMessage(data.id, body.trim())
      setBody('')
      return 'Message sent. The reporter will see it when they next sign in.'
    })
  }

  return (
    <section className="page" aria-labelledby="case-title">
      <p><Link to="/staff">← Cases</Link></p>
      <div className="page-head">
        <h1 id="case-title" className="mono">{data.reference}</h1>
        <div className="entry__badges">
          <Badge tone={closed ? 'neutral' : 'rose'}>{statusLabels[data.status]}</Badge>
          {data.priority && <Badge tone={data.priority === 'urgent' ? 'rose' : 'neutral'}>{priorityLabels[data.priority]}</Badge>}
        </div>
      </div>

      {message && <SuccessNotice>{message}</SuccessNotice>}
      {actionError && <ErrorNotice>{actionError}</ErrorNotice>}

      <dl className="facts facts--grid">
        <div><dt>Reporter</dt><dd>Anonymous</dd></div>
        <div><dt>Assigned to</dt><dd>{data.assignedTo?.displayName ?? 'Not assigned'}</dd></div>
        {data.createdDate && <div><dt>Received</dt><dd>{data.createdDate}</dd></div>}
        {data.categories && (
          <div><dt>Categories</dt><dd>{data.categories.map((c) => categoryLabels[c]).join(', ') || '—'}</dd></div>
        )}
        {data.flags?.userReportedUrgent && <div><dt>Reporter</dt><dd><Badge tone="warn">Marked urgent</Badge></dd></div>}
        {data.incomplete && <div><dt>Report</dt><dd>Incomplete (no description)</dd></div>}
      </dl>

      {data.details && (
        <>
          <h2>Report details</h2>
          <dl className="facts facts--stack">
            <div><dt>Description</dt><dd className="prewrap">{data.details.description || 'No description'}</dd></div>
            <div><dt>When</dt><dd>{data.details.dateNote || data.details.dateMode}</dd></div>
            <div><dt>Place</dt><dd>{data.details.place || 'Not given'}</dd></div>
            <div>
              <dt>Help wanted</dt>
              <dd>{data.details.helpWanted.length ? data.details.helpWanted.map((h) => helpLabels[h] ?? h).join(', ') : 'Not specified'}</dd>
            </div>
          </dl>
        </>
      )}

      {moves.length > 0 && (
        <>
          <h2>Status</h2>
          <div className="actions">
            {moves.some((m) => m.needsReason) && (
              <label className="field field--inline">
                <span>Closure reason</span>
                <select value={closure} onChange={(e) => setClosure(e.target.value as ClosureReason | '')}>
                  <option value="">Choose…</option>
                  {(moves.find((m) => m.needsReason)?.needsReason ?? []).map((r) => (
                    <option key={r} value={r}>{closureReasonLabels[r]}</option>
                  ))}
                </select>
              </label>
            )}
            {moves.map((m) => (
              <button
                key={m.to + m.label}
                className="button button--quiet"
                type="button"
                disabled={busy || (!!m.needsReason && !closure)}
                onClick={() =>
                  void run(async () => {
                    await changeStatus(data.id, m.to, m.needsReason ? (closure as ClosureReason) : undefined)
                    return 'Status updated.'
                  })
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </>
      )}

      {needsAssignment && (
        <>
          <h2>Assign a case worker</h2>
          {workers.length === 0 ? (
            <p className="muted">No assignable case workers are available.</p>
          ) : (
            <div className="actions">
              <label className="field field--inline">
                <span>Case worker</span>
                <select value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
                  <option value="">Choose…</option>
                  {workers.map((w) => <option key={w.id} value={w.id}>{w.displayName}</option>)}
                </select>
              </label>
              <button
                className="button"
                type="button"
                disabled={busy || !workerId}
                onClick={() => void run(async () => { await assignCase(data.id, workerId); return 'Case assigned.' })}
              >
                Assign
              </button>
            </div>
          )}
        </>
      )}

      {isScreening && !closed && (
        <>
          <h2>Priority and flags</h2>
          <form className="form" onSubmit={saveTriage}>
            <div className="row">
              <label className="field">
                <span>Priority</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                  {(Object.keys(priorityLabels) as Priority[]).map((p) => <option key={p} value={p}>{priorityLabels[p]}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Reason</span>
                <select value={triageReason} onChange={(e) => setTriageReason(e.target.value as TriageReasonCode | '')}>
                  <option value="">Choose…</option>
                  {(Object.keys(triageReasonLabels) as TriageReasonCode[]).map((r) => <option key={r} value={r}>{triageReasonLabels[r]}</option>)}
                </select>
              </label>
            </div>
            <label className="check"><input type="checkbox" checked={safeguarding} onChange={(e) => setSafeguarding(e.target.checked)} /><span>Safeguarding concern</span></label>
            <label className="check"><input type="checkbox" checked={techRisk} onChange={(e) => setTechRisk(e.target.checked)} /><span>Technology-facilitated risk</span></label>
            <label className="check"><input type="checkbox" checked={restricted} onChange={(e) => setRestricted(e.target.checked)} /><span>Restricted identity</span></label>
            <button className="button button--quiet" type="submit" disabled={busy}>Save priority</button>
          </form>
        </>
      )}

      {isAssignedWorker && (
        <>
          <h2>Evidence</h2>
          {profile?.canViewEvidence ? (
            <EvidencePanel reportId={data.id} />
          ) : (
            <p className="muted">
              {data.evidenceCount ?? 0} file(s) on this case. Your account does not have evidence permission.
            </p>
          )}

          {!closed && (
            <>
              <h2>Message the reporter</h2>
              <form className="form" onSubmit={send}>
                <label className="field">
                  <span>Message (max 1000 characters; no real SMS or email is sent)</span>
                  <textarea value={body} maxLength={1000} rows={4} onChange={(e) => setBody(e.target.value)} />
                </label>
                <button className="button button--quiet" type="submit" disabled={busy || !body.trim()}>Send message</button>
              </form>
            </>
          )}

          <h2>Conflict of interest</h2>
          <p className="muted">
            If you have a conflict with this case, declare it. Your assignment ends and you will not be able to open
            this case again.
          </p>
          {!confirmConflict ? (
            <button className="button button--quiet" type="button" onClick={() => setConfirmConflict(true)}>
              Declare a conflict
            </button>
          ) : (
            <div className="notice" role="group" aria-label="Confirm conflict declaration">
              <p>Declare a personal conflict and step away from this case?</p>
              <div className="actions">
                <button
                  className="button button--danger"
                  type="button"
                  disabled={busy}
                  onClick={() => void run(async () => { await declareConflict(data.id) }, 'queue')}
                >
                  Yes, declare
                </button>
                <button className="button button--quiet" type="button" onClick={() => setConfirmConflict(false)}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
