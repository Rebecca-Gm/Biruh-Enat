import { useEffect, useState } from 'react'
import { describeError } from '../api/errors'
import { getServices } from '../api/reporter'
import { Badge, Empty, ErrorNotice, Loading, Pager } from '../components/ui'
import { serviceCategoryLabels } from '../labels'
import type { ServiceCategory, ServiceDirectoryResponse, ServiceEntry } from '../types'

const NOT_CONFIRMED = 'Not confirmed'
const PAGE_SIZE = 10

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value ? value : NOT_CONFIRMED}</dd>
    </div>
  )
}

function Entry({ s }: { s: ServiceEntry }) {
  return (
    <li className="entry">
      <div className="entry__head">
        <h3>{s.name}</h3>
        <div className="entry__badges">
          <Badge tone="rose">{serviceCategoryLabels[s.category]}</Badge>
          {s.isDemo && <Badge tone="dark">Demo entry</Badge>}
          {s.mayBeOutOfDate && <Badge tone="warn">May be out of date</Badge>}
        </div>
      </div>
      <dl className="facts facts--grid">
        <Row label="Area" value={[s.city, s.region].filter(Boolean).join(', ')} />
        <Row label="Hours" value={s.hours} />
        <Row label="Languages" value={s.languages?.join(', ')} />
        <Row label="Cost" value={s.cost} />
        <Row label="Accessibility" value={s.accessibility} />
        <Row label="Focus" value={s.focus} />
        <Row label="Phone" value={s.contactPhone} />
        <Row label="Last checked" value={s.lastVerifiedDate} />
      </dl>
      <p className="muted">Source: {s.source}</p>
    </li>
  )
}

export function SupportPage() {
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [cost, setCost] = useState<'' | 'free' | 'paid'>('')
  const [language, setLanguage] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<ServiceDirectoryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getServices({
      category: category || undefined,
      cost: cost || undefined,
      language: language.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((value) => active && setData(value))
      .catch((caught) => active && setError(describeError(caught)))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [category, cost, language, page, attempt])

  return (
    <section className="page" aria-labelledby="support-title">
      <h1 id="support-title">Support directory</h1>
      <p className="lede">A demo list of fictional services. Nothing you search for is stored.</p>

      <div className="filters">
        <label className="field">
          <span>Type of support</span>
          <select value={category} onChange={(e) => { setCategory(e.target.value as ServiceCategory | ''); setPage(1) }}>
            <option value="">All</option>
            {(Object.keys(serviceCategoryLabels) as ServiceCategory[]).map((c) => (
              <option key={c} value={c}>{serviceCategoryLabels[c]}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Cost</span>
          <select value={cost} onChange={(e) => { setCost(e.target.value as '' | 'free' | 'paid'); setPage(1) }}>
            <option value="">Any</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </label>
        <label className="field">
          <span>Language code</span>
          <input value={language} placeholder="e.g. en" onChange={(e) => { setLanguage(e.target.value); setPage(1) }} />
        </label>
      </div>

      {loading && <Loading label="Loading directory…" />}
      {error && <ErrorNotice onRetry={() => setAttempt((n) => n + 1)}>{error}</ErrorNotice>}
      {!loading && !error && data && data.items.length === 0 && <Empty>No entries match these filters.</Empty>}
      {!loading && !error && data && data.items.length > 0 && (
        <>
          <ul className="entries">{data.items.map((s) => <Entry key={s.id} s={s} />)}</ul>
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </>
      )}
      <p className="muted">
        Entries are demonstration data. Fields shown as “Not confirmed” have not been verified. No emergency
        numbers are listed here.
      </p>
    </section>
  )
}
