import { useNavigate } from 'react-router-dom'
import { trackingLogin } from '../api/reporter'
import { EvidenceUploader } from '../components/EvidenceUploader'
import { SecretOnce } from '../components/SecretOnce'
import { clearReporterSession, reporterToken } from '../api/session'
import type { ReportCreateResponse } from '../types'
import { Link } from 'react-router-dom'

type Props = {
  response: ReportCreateResponse | null
  onAcknowledge: () => void
}

export function ReportConfirmationPage({ response, onAcknowledge }: Props) {
  const navigate = useNavigate()

  if (!response) {
    return (
      <section className="page page--narrow" aria-labelledby="confirmation-unavailable-title">
        <h1 id="confirmation-unavailable-title">Confirmation unavailable</h1>
        <p className="lede">
          There is no active one-time confirmation. Refreshing or leaving this page does not recover or recreate a
          tracking secret.
        </p>
        <Link className="button" to="/reporting/track">
          Track a report
        </Link>
      </section>
    )
  }

  const acknowledge = () => {
    // The tracking session made for the optional evidence step is not kept.
    clearReporterSession()
    onAcknowledge()
    navigate('/reporting', { replace: true })
  }

  return (
    <SecretOnce reference={response.reference} secret={response.secret} notice={response.notice} onAcknowledge={acknowledge}>
      <details className="disclosure">
        <summary>Add evidence now (optional)</summary>
        <EvidenceUploader
          ensureSession={async () => {
            // Uses the secret still held in memory; it is never stored elsewhere.
            if (!reporterToken.get()) await trackingLogin(response.reference, response.secret)
          }}
        />
      </details>
    </SecretOnce>
  )
}
