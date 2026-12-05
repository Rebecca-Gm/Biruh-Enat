import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { describeError } from '../../api/errors'
import { getStaffQueue } from '../../api/staff'
import { Badge, Empty, ErrorNotice, Loading, Pager } from '../../components/ui'
import { categoryLabels, priorityLabels, statusLabels } from '../../labels'
import type { ReportStatus, StaffQueueResponse } from '../../types'

const PAGE_SIZE = 20

export function QueuePage() {
  const [status, setStatus] = useState<ReportStatus | ''>('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<StaffQueueResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getStaffQueue({ status: status || undefined, page, pageSize: PAGE_SIZE })
      .then((value) => active && setData(value))
      .catch((caught) => active && setError(describeError(caught)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [status, page, attempt])

  return (
    <section className="page" aria-labelledby="queue-title">
      <div className="page-head">
        <h1 id="queue-title">Case queue</h1>
        <label className="field field--inline">
          <span>Status</span>
          <select value={status} onChange={(e) => { setStatus(e.target.value as ReportStatus | ''); setPage(1) }}>
            <option value="">All</option>
            {(Object.keys(statusLabels) as ReportStatus[]).map((s) => (
              <option key={s} value={s}>{statusLabels[s]}</option>
            ))}
          </select>
        </label>
      </div>

      {loading && <Loading label="Loading cases…" />}
      {error && <ErrorNotice onRetry={() => setAttempt((n) => n + 1)}>{error}</ErrorNotice>}
      {!loading && !error && data && data.items.length === 0 && <Empty>No cases to show.</Empty>}

      {!loading && !error && data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Received</th>
                  <th scope="col">Status</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Categories</th>
                  <th scope="col">Flags</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <th scope="row">
                      <Link to={`/staff/cases/${encodeURIComponent(item.id)}`} className="mono">{item.reference}</Link>
                    </th>
                    <td>{item.createdDate}</td>
                    <td>{statusLabels[item.status]}</td>
                    <td>{item.priority ? <Badge tone={item.priority === 'urgent' ? 'rose' : 'neutral'}>{priorityLabels[item.priority]}</Badge> : 'Unset'}</td>
                    <td>{item.categories.map((c) => categoryLabels[c]).join(', ') || '—'}</td>
                    <td className="flags">
                      {item.flags.userReportedUrgent && <Badge tone="warn">Reporter urgent</Badge>}
                      {item.flags.safeguarding && <Badge tone="rose">Safeguarding</Badge>}
                      {item.flags.technologyFacilitatedRisk && <Badge>Tech risk</Badge>}
                      {item.flags.restrictedIdentity && <Badge>Restricted</Badge>}
                      {item.hasEvidence && <Badge>Evidence</Badge>}
                      {item.incomplete && <Badge>Incomplete</Badge>}
                    </td>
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
