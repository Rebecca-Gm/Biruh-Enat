import type { FormEvent, ReactNode } from 'react'

type SecretOnceProps = {
  reference: string
  secret: string
  notice: string
  onAcknowledge: () => void
  children?: ReactNode
}

/** Shows the tracking secret once. It lives in React state/memory only. */
export function SecretOnce({ reference, secret, notice, onAcknowledge, children }: SecretOnceProps) {
  const savedDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onAcknowledge()
  }

  return (
    <section className="page page--narrow" aria-labelledby="secret-title">
      <h1 id="secret-title">Save your tracking details</h1>
      <p className="lede">The secret is shown only once and cannot be recovered or reset if lost.</p>

      <dl className="secret-card">
        <div>
          <dt>Reference</dt>
          <dd>{reference}</dd>
        </div>
        <div>
          <dt>Secret</dt>
          <dd className="secret-value">{secret}</dd>
        </div>
      </dl>

      <p className="muted">{notice}</p>

      {children}

      <form onSubmit={savedDetails} className="stack">
        <label className="check">
          <input type="checkbox" name="saved-details" required />
          <span>I have saved these tracking details somewhere safe.</span>
        </label>
        <button className="button" type="submit">
          Continue
        </button>
      </form>
    </section>
  )
}
