import { NavLink, Outlet } from 'react-router-dom'
import { DemoBanner } from '../components/DemoBanner'

export function AppLayout() {
  return (
    <div className="app-shell">
      <DemoBanner />
      <header className="app-header">
        <NavLink className="app-brand" to="/">
          Biruh-Enat<span aria-hidden="true" className="app-brand__dot" />
        </NavLink>
        <nav className="app-nav" aria-label="Primary navigation">
          <NavLink to="/reporting" end>Report</NavLink>
          <NavLink to="/reporting/track">Track</NavLink>
          <NavLink to="/reporting/support">Support</NavLink>
          <NavLink to="/staff">Staff</NavLink>
          <NavLink to="/sema">SEMA</NavLink>
        </nav>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        Prototype with fictional data. Not legally compliant, not production-secure, and not a substitute for real help.
      </footer>
    </div>
  )
}
