import { useState } from 'react'
import type { FormEvent } from 'react'
import { describeError } from '../api/errors'
import { uploadEvidence } from '../api/reporter'
import { ErrorNotice, SuccessNotice } from './ui'
import { ALLOWED_EVIDENCE_TYPES, MAX_EVIDENCE_BYTES } from '../config'
import type { EvidenceUploadResponse } from '../types'

type Props = {
  /** Runs before the first upload if no reporter session exists yet. */
  ensureSession?: () => Promise<void>
  onUploaded?: () => void
}

export function EvidenceUploader({ ensureSession, onUploaded }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<EvidenceUploadResponse | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setResult(null)
    if (!file) {
      setError('Choose a file first.')
      return
    }
    if (file.size > MAX_EVIDENCE_BYTES) {
      setError('That file is too large. The demo limit is 5 MB.')
      return
    }
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      setError('That file type is not allowed. Use JPEG, PNG, PDF or plain text.')
      return
    }
    setBusy(true)
    try {
      await ensureSession?.()
      setResult(await uploadEvidence(file))
      setFile(null)
      event.currentTarget.reset()
      onUploaded?.()
    } catch (caught) {
      setError(describeError(caught, 'upload'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Evidence file (optional)</span>
        <input
          type="file"
          accept={ALLOWED_EVIDENCE_TYPES.join(',')}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <span className="hint">JPEG, PNG, PDF or plain text, up to 5 MB. Use fictional files only.</span>
      </label>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {result && (
        <SuccessNotice>
          File added. {result.prototypeNote} Your report is not affected if a file fails.
        </SuccessNotice>
      )}
      <button className="button button--quiet" type="submit" disabled={busy || !file}>
        {busy ? 'Uploading…' : 'Add file'}
      </button>
    </form>
  )
}
