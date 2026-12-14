import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import {
  Award,
  ClipboardEdit,
  Home,
  Menu,
  Radio,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { BrandLogo } from '../components/common/BrandLogo'
import { CampusBackdrop } from '../components/common/CampusBackdrop'
import { FirebaseSetupBanner } from '../components/common/FirebaseSetupBanner'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useSettings } from '../contexts/SettingsContext'

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/entry', label: 'Coordinator Entry', icon: ClipboardEdit },
  { to: '/live', label: 'Live Results', icon: Radio },
  { to: '/certificates', label: 'Certificates', icon: Award },
]

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const isOnline = useOnlineStatus()
  const { settings } = useSettings()

  return (
    <div className="relative min-h-screen flex flex-col">
      <CampusBackdrop variant="light" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <FirebaseSetupBanner />

        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/92 backdrop-blur-lg shadow-[0_4px_20px_rgba(15,23,42,0.08)] no-print">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-2xl border border-white/60 bg-slate-900/5 p-1 backdrop-blur-xs">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-navy to-royal text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/80 hover:text-navy'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-700'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
              title={isOnline ? 'Connected to network' : 'Offline — changes will sync when reconnected'}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Synced' : 'Offline'}
            </span>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-navy-light"
            >
              <ShieldCheck className="h-4 w-4 text-gold" />
              Admin Portal
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-navy text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <Link
                to="/admin/login"
                onClick={() => setMobileOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-xl bg-navy px-3 py-2.5 text-sm font-semibold text-white"
              >
                <ShieldCheck className="h-4 w-4 text-gold" />
                Admin Login
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/80 bg-white/92 backdrop-blur-lg py-6 text-xs text-slate-700 no-print">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-bold tracking-wider text-navy">SYNORA</span>
            <span className="text-slate-300">•</span>
            <span>{settings.eventTitle}</span>
            <span className="text-slate-300">•</span>
            <span>{settings.collegeName}</span>
          </div>
          <div className="flex items-center gap-4 font-medium text-slate-600">
            <Link to="/entry" className="hover:text-royal">Coordinator Entry</Link>
            <Link to="/live" className="hover:text-royal">Live Display</Link>
            <Link to="/certificates" className="hover:text-royal">Certificates</Link>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="hidden sm:inline text-slate-500">Enter Once → Store Once → Display Everywhere</span>
          </div>
        </div>
      </footer>
      </div>
    </div>
  )
}
