import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { StaffLayout } from './layouts/StaffLayout'
import { NotImplementedPage } from './pages/NotImplementedPage'
import { ReporterWelcomePage } from './pages/ReporterWelcomePage'
import { ReportFormPage } from './pages/ReportFormPage'
import { ReportConfirmationPage } from './pages/ReportConfirmationPage'
import { TrackLoginPage } from './pages/TrackLoginPage'
import { TrackingPage } from './pages/TrackingPage'
import { SupportPage } from './pages/SupportPage'
import { SemaPage } from './pages/SemaPage'
import { StaffLoginPage } from './pages/staff/StaffLoginPage'
import { QueuePage } from './pages/staff/QueuePage'
import { CasePage } from './pages/staff/CasePage'
import { AuditPage } from './pages/staff/AuditPage'
import { clearReporterSession } from './api/session'
import type { ReportCreateResponse } from './types'

function AppRoutes({
  confirmation,
  setConfirmation,
}: {
  confirmation: ReportCreateResponse | null
  setConfirmation: (response: ReportCreateResponse | null) => void
}) {
  const location = useLocation()

  useEffect(() => {
    const path = location.pathname.replace(/\/+$/, '')
    // The one-time secret is dropped as soon as the user leaves the confirmation page.
    if (path !== '/reporting/confirmation') setConfirmation(null)
    // The reporter session only lives on the tracking page.
    if (path !== '/reporting/track/report' && path !== '/reporting/confirmation') clearReporterSession()
  }, [location.pathname, setConfirmation])

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/reporting" replace />} />
        <Route path="reporting" element={<ReporterWelcomePage />} />
        <Route path="reporting/report" element={<ReportFormPage onSubmitted={setConfirmation} />} />
        <Route
          path="reporting/confirmation"
          element={<ReportConfirmationPage response={confirmation} onAcknowledge={() => setConfirmation(null)} />}
        />
        <Route path="reporting/track" element={<TrackLoginPage />} />
        <Route path="reporting/track/report" element={<TrackingPage />} />
        <Route path="reporting/support" element={<SupportPage />} />
        <Route path="staff/login" element={<StaffLoginPage />} />
        <Route path="staff" element={<StaffLayout />}>
          <Route index element={<QueuePage />} />
          <Route path="cases/:id" element={<CasePage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
        <Route path="sema/*" element={<SemaPage />} />
        <Route path="*" element={<NotImplementedPage />} />
      </Route>
    </Routes>
  )
}

export function AppRouter() {
  const [confirmation, setConfirmation] = useState<ReportCreateResponse | null>(null)

  return (
    <BrowserRouter>
      <AppRoutes confirmation={confirmation} setConfirmation={setConfirmation} />
    </BrowserRouter>
  )
}
