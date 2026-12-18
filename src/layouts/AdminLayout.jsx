import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  CalendarRange,
  CheckSquare,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Award,
  Settings,
  Users,
  Wifi,
  WifiOff,
  X,
  ArrowUpRight,
} from 'lucide-react'
import { BrandLogo } from '../components/common/BrandLogo'
import { CampusBackdrop } from '../components/common/CampusBackdrop'
import { FirebaseSetupBanner } from '../components/common/FirebaseSetupBanner'
import { useAuth } from '../contexts/AuthContext'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useToast } from '../contexts/ToastContext'

const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/registration-db', label: 'Registration Database', icon: Database },
  { to: '/admin/winners', label: 'Winner Verification', icon: CheckSquare },
  { to: '/admin/events', label: 'Events & Codes', icon: CalendarRange },
  { to: '/admin/participants', label: 'Participants & Colleges', icon: Users },
  { to: '/admin/reports', label: 'Reports & Audit Logs', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function SidebarContent({ userEmail, onCloseMobile, onLogout }) {
  return (
    <div className="flex h-full flex-col justify-between bg-[#0F172A]/84 backdrop-blur-lg text-white border-r border-white/15">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link to="/admin/dashboard" onClick={onCloseMobile}>
            <BrandLogo light size="sm" />
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 py-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Admin Workspace
          </p>
          <nav className="mt-2.5 space-y-1">
            {ADMIN_LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-royal text-white shadow-sm ring-1 ring-white/15'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>

          <p className="mt-7 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Connected Displays
          </p>
          <div className="mt-2.5 space-y-1">
            <Link
              to="/live"
              className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-300 transition hover:bg-white/8 hover:text-white"
            >
              <span className="flex items-center gap-3">
                <Radio className="h-4 w-4 text-gold" />
                Auditorium Live
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
            </Link>
            <Link
              to="/certificates"
              className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-300 transition hover:bg-white/8 hover:text-white"
            >
              <span className="flex items-center gap-3">
                <Award className="h-4 w-4 text-gold" />
                Certificate Desk
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">Super Admin</p>
          <p className="mt-0.5 truncate text-xs font-medium text-white">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-red-400/30 hover:bg-red-500/20 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const isOnline = useOnlineStatus()
  const toast = useToast()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.info('Signed out', 'Your admin session has been closed.')
    navigate('/admin/login')
  }

  return (
    <div className="relative min-h-screen flex flex-col">
      <CampusBackdrop variant="light" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <FirebaseSetupBanner />
        <div className="flex flex-1">
          <aside className="hidden w-64 shrink-0 lg:block no-print">
            <div className="sticky top-0 h-screen">
              <SidebarContent
                userEmail={user?.email}
                onCloseMobile={() => setSidebarOpen(false)}
                onLogout={handleLogout}
              />
            </div>
          </aside>

          {sidebarOpen && (
            <div className="fixed inset-0 z-40 flex lg:hidden no-print">
              <div
                className="fixed inset-0 bg-navy/60 backdrop-blur-xs"
                onClick={() => setSidebarOpen(false)}
              />
              <div className="relative z-50 w-64 max-w-[80vw]">
                <SidebarContent
                  userEmail={user?.email}
                  onCloseMobile={() => setSidebarOpen(false)}
                  onLogout={handleLogout}
                />
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/92 px-4 backdrop-blur-lg shadow-[0_4px_20px_rgba(15,23,42,0.06)] sm:px-6 no-print">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open admin sidebar"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-royal" />
                <span className="text-sm font-semibold text-navy">Central Control Desk</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {isOnline ? 'Firestore Live' : 'Offline'}
              </span>
              <Link
                to="/"
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Public Home
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
      </div>
    </div>
  )
}
