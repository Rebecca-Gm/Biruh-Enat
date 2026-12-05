import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { describeError } from '../api/errors'
import { submitAnonymousReport } from '../api/reporter'
import { ErrorNotice } from '../components/ui'
import { REPORT_LANGUAGE, TEXT_VERSION } from '../config'
import { categoryLabels, helpLabels, onlineSubtypeLabels, relationshipLabels } from '../labels'
import type {
  DateMode,
  IncidentCategory,
  OnlineSubtype,
  Relationship,
  ReportCreateRequest,
  ReportCreateResponse,
} from '../types'

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

type Props = { onSubmitted: (response: ReportCreateResponse) => void }

export function ReportFormPage({ onSubmitted }: Props) {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<IncidentCategory[]>([])
  const [subtypes, setSubtypes] = useState<OnlineSubtype[]>([])
  const [relationship, setRelationship] = useState<Relationship | ''>('')
  const [ongoing, setOngoing] = useState<'' | 'yes' | 'no' | 'not_sure'>('')
  const [dateMode, setDateMode] = useState<DateMode>('unknown')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [dateNote, setDateNote] = useState('')
  const [place, setPlace] = useState('')
  const [description, setDescription] = useState('')
  const [helpWanted, setHelpWanted] = useState<string[]>([])
  const [c1, setC1] = useState(false)
  // Optional consent is never pre-selected.
  const [c2, setC2] = useState(false)
  const [urgent, setUrgent] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // One key per form instance, reused on retry so a retry cannot create a duplicate.
  const [idempotencyKey] = useState(() => crypto.randomUUID())

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!c1) {
      setError('Please tick the required consent (C-1) before submitting.')
      return
    }
    if (categories.length === 0 && description.trim() === '') {
      setError('Choose at least one category or write a short description.')
      return
    }

    const details: ReportCreateRequest['details'] = { dateMode }
    if (categories.length) details.categories = categories
    if (categories.includes('online_technology') && subtypes.length) details.onlineSubtypes = subtypes
    if (helpWanted.length) details.helpWanted = helpWanted
    if (description.trim()) details.description = description.trim()
    if (place.trim()) details.place = place.trim()
    if (relationship) details.relationship = relationship
    if (ongoing) details.ongoing = ongoing
    if (dateMode === 'exact') {
      if (dateFrom) details.dateFrom = dateFrom
      if (dateTo) details.dateTo = dateTo
    }
    if (dateMode === 'approximate' && dateNote.trim()) details.dateNote = dateNote.trim()

    const payload: ReportCreateRequest = {
      mode: 'anonymous',
      consents: { c1: true, c2, textVersion: TEXT_VERSION, language: REPORT_LANGUAGE },
      userReportedUrgent: urgent,
      details,
    }

    setSubmitting(true)
    try {
      const response = await submitAnonymousReport(payload, idempotencyKey)
      onSubmitted(response)
      navigate('/reporting/confirmation', { replace: true })
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'DUPLICATE_SUBMISSION') {
        setError(
          'This report was already recorded. Do not submit it again. Your original reference and secret are the only way to track it.',
        )
      } else if (caught instanceof ApiError && caught.status === 0) {
        setError('Could not reach the server. Nothing was saved. You can try again; your answers are still here.')
      } else {
        setError(describeError(caught))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page page--narrow" aria-labelledby="report-form-title">
      <h1 id="report-form-title">Make a demo report</h1>
      <p className="lede">Share only what you want to. Everything is optional except one choice or a description.</p>
      <p className="muted">
        Anonymous submission does not guarantee you cannot be identified. Your device, browser, network and any
        files you add can reveal information. Use fictional details only.
      </p>

      <form className="form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>What happened?</legend>
          <p className="hint">Choose any that apply, or describe it below.</p>
          {(Object.keys(categoryLabels) as IncidentCategory[]).map((value) => (
            <label className="check" key={value}>
              <input type="checkbox" checked={categories.includes(value)} onChange={() => setCategories(toggle(categories, value))} />
              <span>{categoryLabels[value]}</span>
            </label>
          ))}
        </fieldset>

        {categories.includes('online_technology') && (
          <fieldset>
            <legend>Online abuse type (optional)</legend>
            {(Object.keys(onlineSubtypeLabels) as OnlineSubtype[]).map((value) => (
              <label className="check" key={value}>
                <input type="checkbox" checked={subtypes.includes(value)} onChange={() => setSubtypes(toggle(subtypes, value))} />
                <span>{onlineSubtypeLabels[value]}</span>
              </label>
            ))}
          </fieldset>
        )}

        <label className="field">
          <span>Description (optional)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} />
        </label>

        <label className="field">
          <span>Who is this about? (optional)</span>
          <select value={relationship} onChange={(e) => setRelationship(e.target.value as Relationship | '')}>
            <option value="">Not specified</option>
            {(Object.keys(relationshipLabels) as Relationship[]).map((value) => (
              <option key={value} value={value}>
                {relationshipLabels[value]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Is it still happening? (optional)</span>
          <select value={ongoing} onChange={(e) => setOngoing(e.target.value as typeof ongoing)}>
            <option value="">Not specified</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
            <option value="not_sure">Not sure</option>
          </select>
        </label>

        <fieldset>
          <legend>When did it happen? (optional)</legend>
          <label className="check">
            <input type="radio" name="date-mode" checked={dateMode === 'exact'} onChange={() => setDateMode('exact')} />
            <span>Exact date or range</span>
          </label>
          <label className="check">
            <input type="radio" name="date-mode" checked={dateMode === 'approximate'} onChange={() => setDateMode('approximate')} />
            <span>Approximate</span>
          </label>
          <label className="check">
            <input type="radio" name="date-mode" checked={dateMode === 'unknown'} onChange={() => setDateMode('unknown')} />
            <span>Not sure</span>
          </label>
          {dateMode === 'exact' && (
            <div className="row">
              <label className="field">
                <span>From</span>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </label>
              <label className="field">
                <span>To</span>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </label>
            </div>
          )}
          {dateMode === 'approximate' && (
            <label className="field">
              <span>In your own words</span>
              <input value={dateNote} onChange={(e) => setDateNote(e.target.value)} />
            </label>
          )}
        </fieldset>

        <label className="field">
          <span>Place (optional)</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} />
        </label>

        <fieldset>
          <legend>What help would you like? (optional)</legend>
          {Object.entries(helpLabels).map(([value, label]) => (
            <label className="check" key={value}>
              <input type="checkbox" checked={helpWanted.includes(value)} onChange={() => setHelpWanted(toggle(helpWanted, value))} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
          <span>This feels urgent to me (optional)</span>
        </label>

        <fieldset>
          <legend>Consent</legend>
          <label className="check">
            <input type="checkbox" checked={c1} onChange={(e) => setC1(e.target.checked)} />
            <span>C-1 (required): I agree to submit this demo report. Final wording pending team approval.</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={c2} onChange={(e) => setC2(e.target.checked)} />
            <span>C-2 (optional): Final wording and meaning pending team approval.</span>
          </label>
        </fieldset>

        {error && <ErrorNotice>{error}</ErrorNotice>}

        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit demo report'}
        </button>
      </form>
    </section>
  )
}
