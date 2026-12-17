import Navbar from './components/layout/Navbar.jsx'
import Hero from './components/home/Hero.jsx'
import AboutPreview from './components/home/AboutPreview.jsx'
import SiteFooter from './components/layout/SiteFooter.jsx'
import CarListingPage from './pages/CarListingPage.jsx'
import CarDetailPage from './pages/CarDetailPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import RenterDashboard from './pages/RenterDashboard.jsx'
import RenterRegistrationPage from './pages/RenterRegistrationPage.jsx'
import { useAuth } from './context/AuthContext.jsx'
import { useEffect } from 'react'

function RouteLoading({ message = 'Loading your EasyRide account...' }) {
  return <main className="route-state page-frame"><p>{message}</p></main>
}

function RouteRedirect({ to, message }) {
  useEffect(() => { window.location.replace(to) }, [to])
  return <RouteLoading message={message} />
}

export default function App() {
  const { user, isReady } = useAuth()
  const pathname = window.location.pathname.replace(/\/$/, '') || '/'
  const detailMatch = pathname.match(/^\/cars\/([^/]+)$/)

  if (pathname === '/account') {
    if (!isReady) return <><Navbar variant="solid" /><RouteLoading /></>
    if (!user) return <RouteRedirect to="/#login" message="Sign in to view your EasyRide account..." />
    return <><Navbar variant="solid" /><AccountPage /><SiteFooter /></>
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!isReady) return <RouteLoading message="Checking administrator access..." />
    if (!user) return <RouteRedirect to="/#login" message="Sign in to continue to EasyRide administration..." />
    if (user.role !== 'admin') return <RouteRedirect to="/account" message="Admin access is required. Redirecting to your account..." />
    return <AdminDashboard />
  }

  if (pathname === '/renter/register') {
    if (user?.role === 'renter') return <RouteRedirect to="/renter" message="You are already signed in as a renter..." />
    return <><Navbar variant="solid" /><RenterRegistrationPage /><SiteFooter /></>
  }

  if (pathname === '/renter' || pathname.startsWith('/renter/')) {
    if (!isReady) return <RouteLoading message="Checking renter access..." />
    if (!user) return <RouteRedirect to="/#login" message="Sign in to continue to your renter dashboard..." />
    if (user.role !== 'renter') return <RouteRedirect to="/account" message="Renter access is required. Redirecting to your account..." />
    return <RenterDashboard />
  }

  if (pathname === '/cars') {
    return (
      <>
        <Navbar variant="solid" />
        <CarListingPage />
        <SiteFooter />
      </>
    )
  }

  if (detailMatch) {
    return (
      <>
        <Navbar variant="solid" />
        <CarDetailPage carId={decodeURIComponent(detailMatch[1])} />
        <SiteFooter />
      </>
    )
  }

  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <AboutPreview />
      </main>
      <SiteFooter />
    </>
  )
}
