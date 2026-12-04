import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import LandingPage from './shared/pages/LandingPage.jsx'
import SignInPage from './shared/pages/SignInPage.jsx'
import SignUpPage from './shared/pages/SignUpPage.jsx'
import NotFoundPage from './shared/pages/NotFoundPage.jsx'
import { RequireAuth, RequireRole } from './routes/guards.jsx'
import { useAuth } from './shared/context/AuthContext.jsx'
import { LoadingScreen } from './shared/components/States.jsx'

const StudentPortal = lazy(() => import('./student/pages/StudentPortal.jsx'))
const OrganizerPortal = lazy(() => import('./organizer/pages/OrganizerPortal.jsx'))
const AdminPortal = lazy(() => import('./admin/pages/AdminPortal.jsx'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function RoleRedirect() {
  const { user, homeForRole } = useAuth()
  return user ? <Navigate to={homeForRole} replace /> : <LandingPage />
}

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen label="Opening your UniEvents space" />}>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<RoleRedirect />} />
        <Route path="/events" element={<LandingPage discoveryOnly />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<RequireRole role="STUDENT" />}>
            <Route path="/student/*" element={<StudentPortal />} />
          </Route>
          <Route element={<RequireRole role="ORGANIZER" />}>
            <Route path="/organizer/*" element={<OrganizerPortal />} />
          </Route>
          <Route element={<RequireRole role="ADMIN" />}>
            <Route path="/admin/*" element={<AdminPortal />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
