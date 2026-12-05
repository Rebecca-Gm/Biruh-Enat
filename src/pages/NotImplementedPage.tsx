import { Link } from 'react-router-dom'

export function NotImplementedPage() {
  return (
    <section className="page page--narrow" aria-labelledby="nf-title">
      <h1 id="nf-title">Page not found</h1>
      <p className="lede">This page does not exist.</p>
      <Link className="button" to="/reporting">
        Go to start
      </Link>
    </section>
  )
}
