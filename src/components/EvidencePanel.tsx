import { useCallback, useEffect, useState } from 'react'
import { describeError } from '../api/errors'
import { fetchEvidenceContent, listEvidence } from '../api/staff'
import { Empty, ErrorNotice, Loading } from './ui'
import { accessReasonLabels } from '../labels'
import type { AccessReason, EvidenceMeta } from '../types'

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
}

/**
 * Evidence is attachment-only: files are saved, never rendered in the page.
 * Document 1 (API-20) says images/text may be shown inline while Document security.md,
 * test.md and the traceability matrix say attachment-only. The stricter rule is followed.
 * The generic file name below avoids using any original (possibly sensitive) file name.
 */
function saveAttachment(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function EvidencePanel({ reportId }: { reportId: string }) {
  const [items, setItems] = useState<EvidenceMeta[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reason, setReason] = useState<AccessReason | ''>('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setItems((await listEvidence(reportId)).items)
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setLoading(false)
    }
  }, [reportId])

  useEffect(() => {
    void load()
  }, [load])

  const download = async (item: EvidenceMeta) => {
    if (!reason) return
    setBusyId(item.evidenceId)
    setDownloadError('')
    try {
      const blob = await fetchEvidenceContent(reportId, item.evidenceId, reason)
      const ext = extensions[item.mimeType] ?? 'bin'
      saveAttachment(blob, `evidence-${item.evidenceId.slice(0, 8)}.${ext}`)
    } catch (caught) {
      setDownloadError(describeError(caught))
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <Loading label="Loading evidence list…" />
  if (error) return <ErrorNotice onRetry={() => void load()}>{error}</ErrorNotice>
  if (!items || items.length === 0) return <Empty>No evidence on this case.</Empty>

  return (
    <div className="stack">
      <label className="field">
        <span>Reason for opening (required, recorded in the audit log)</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as AccessReason | '')}>
          <option value="">Choose a reason</option>
          {(Object.keys(accessReasonLabels) as AccessReason[]).map((r) => (
            <option key={r} value={r}>{accessReasonLabels[r]}</option>
          ))}
        </select>
      </label>
      {downloadError && <ErrorNotice>{downloadError}</ErrorNotice>}
      <ul className="list">
        {items.map((item) => (
          <li key={item.evidenceId} className="list__row">
            <span>
              <strong>{item.mimeType}</strong> · {Math.ceil(item.sizeBytes / 1024)} KB · added {item.addedDate} ·{' '}
              {item.source === 'sema_share' ? 'shared from SEMA' : 'uploaded'} · scan: {item.scanResult} (simulated)
            </span>
            <button
              className="button button--quiet button--small"
              type="button"
              disabled={!reason || busyId !== null}
              onClick={() => void download(item)}
            >
              {busyId === item.evidenceId ? 'Preparing…' : 'Save file'}
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">
        Files are saved, not displayed. Saving a file cannot be prevented from being copied afterwards, and no
        watermarking is applied in this demo.
      </p>
    </div>
  )
}
