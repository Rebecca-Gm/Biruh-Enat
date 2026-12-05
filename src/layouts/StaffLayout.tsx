import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { staffLogout } from '../api/staff'
import { staffProfile, staffToken } from '../api/session'
import { STAFF_IDLE_MS } from '../config'
import { useStore } from '../hooks/useStore'

export function StaffLayout() {
  const token = useStore(staffToken)
  const profile = useStore(staffProfile)
  const navigate = useNavigate()
  const location = useLocation()

  const signOut = () => {
    staffLogout()
    navigate('/staff/login', { replace: true })
  }

  // Clear sensitive staff state after inactivity.
  useEffect(() => {
    if (!token) return
    let timer = window.setTimeout(expire, STAFF_IDLE_MS)
    function expire() {
      staffLogout()
      navigate('/staff/login', { replace: true })
    }
    const reset = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(expire, STAFF_IDLE_MS)
    }
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [token, navigate])

  if (!token || !profile) return <Navigate to="/staff/login" replace />

  const isAudit = profile.roles.includes('audit_admin')
  const isOperational = profile.roles.some((r) => r === 'screening_staff' || r === 'case_worker')

  if (!isOperational && isAudit && location.pathname.replace(/\/+$/, '') === '/staff') {
    return <Navigate to="/staff/audit" replace />
  }

  return (
    <div className="staff">
      <div className="staff-bar">
        <nav aria-label="Staff navigation" className="staff-bar__nav">
          {isOperational && <NavLink to="/staff" end>Cases</NavLink>}
          {isAudit && <NavLink to="/staff/audit">Audit log</NavLink>}
        </nav>
        <div className="staff-bar__user">
          <span>
            {profile.displayName} · {profile.roles.map((r) => r.replace('_', ' ')).join(', ')}
          </span>
          <button className="button button--quiet button--small" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </div>
      <Outlet />
    </div>
  )
}
