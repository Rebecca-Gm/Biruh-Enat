import { useEffect, useState } from 'react'
import { describeError } from '../../api/errors'
import { getAuditEvents } from '../../api/staff'
import { Empty, ErrorNotice, Loading, Pager } from '../../components/ui'
import { auditActions } from '../../labels'
import type { AuditAction, AuditEventResponse } from '../../types'

const PAGE_SIZE = 20

export function AuditPage() {
  const [action, setAction] = useState<AuditAction | ''>('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<AuditEventResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getAuditEvents({ action: action || undefined, page, pageSize: PAGE_SIZE })
      .then((value) => active && setData(value))
      .catch((caught) => active && setError(describeError(caught)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [action, page, attempt])

  return (
    <section className="page" aria-labelledby="audit-title">
      <div className="page-head">
        <h1 id="audit-title">Audit log</h1>
        <label className="field field--inline">
          <span>Action</span>
          <select value={action} onChange={(e) => { setAction(e.target.value as AuditAction | ''); setPage(1) }}>
            <option value="">All</option>
            {auditActions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
      </div>
      <p className="muted">Shows who did what and when. It never contains report content. It is append-only by convention in this prototype; tamper-evidence is not provided.</p>

      {loading && <Loading label="Loading audit log…" />}
      {error && <ErrorNotice onRetry={() => setAttempt((n) => n + 1)}>{error}</ErrorNotice>}
      {!loading && !error && data && data.items.length === 0 && <Empty>No audit events match.</Empty>}
      {!loading && !error && data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Time (UTC)</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Action</th>
                  <th scope="col">Record</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id}>
                    <td>{e.occurredAt.replace('T', ' ').slice(0, 19)}</td>
                    <td>{e.actorType === 'system' ? 'System' : (e.actorRole ?? 'staff').replace('_', ' ')}</td>
                    <td className="mono">{e.action}</td>
                    <td className="mono">{e.recordType} {e.recordId.slice(0, 8)}</td>
                    <td>{e.reasonCode ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </>
      )}
    </section>
  )
}
