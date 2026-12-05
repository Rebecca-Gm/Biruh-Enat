import { Link } from 'react-router-dom'

/**
 * Placeholder. Person 1's SEMA component has not been received and is NOT implemented here.
 * Integration point: src/api/sema.ts (shareSemaItems, API-07). Mount the SEMA UI in this route.
 */
export function SemaPage() {
  return (
    <section className="page page--narrow" aria-labelledby="sema-title">
      <h1 id="sema-title">SEMA</h1>
      <p className="lede">The private evidence companion is not part of this build yet.</p>
      <div className="notice">
        <p>
          SEMA is being built separately. When it is added, evidence will stay on your device unless you
          deliberately choose to share it with a report. Nothing here sends any SEMA data.
        </p>
      </div>
      <p className="muted">
        You can still <Link to="/reporting/track">track a report</Link> and add an ordinary evidence file there.
      </p>
    </section>
  )
}
