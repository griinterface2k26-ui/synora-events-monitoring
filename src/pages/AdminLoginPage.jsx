import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Lock, Mail, ShieldCheck, AlertCircle, Eye, EyeOff } from 'lucide-react'
import { adminLoginSchema } from '../schemas/authSchema'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { FormField, inputClass } from '../components/common/FormField'
import { isFirebaseConfigured } from '../services/firebaseClient'

export function AdminLoginPage() {
  const { isAdmin, loginAdmin } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (isAdmin) {
    const dest = location.state?.from?.pathname || '/admin/dashboard'
    return <Navigate to={dest} replace />
  }

  const onSubmit = async (values) => {
    setServerError('')
    try {
      await loginAdmin(values.email, values.password)
      toast.success('Welcome back', 'Signed in to SYNORA Admin Desk.')
      const dest = location.state?.from?.pathname || '/admin/dashboard'
      navigate(dest, { replace: true })
    } catch (err) {
      let msg = err?.message || 'Unable to sign in. Please verify your email and password.'
      if (err?.code === 'auth/network-request-failed' && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
        msg =
          'Cannot connect to the local Firebase Auth Emulator (127.0.0.1:9099). Please close any old terminal and launch SYNORA using run.bat so both the Emulators and Vite start.'
      }
      setServerError(msg)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12">
      <div className="saas-card w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-gold shadow-xs">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-navy">
            Super Admin Sign In
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Authenticated via Firebase Auth & verified against the Firestore Admin Registry.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Firebase environment variables are not configured yet. Add `.env` before signing in.</span>
          </div>
        )}

        {serverError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField label="Admin Email" required error={errors.email?.message}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                autoComplete="email"
                placeholder="admin@college.edu"
                className={`${inputClass} pl-10`}
                {...register('email')}
              />
            </div>
          </FormField>

          <FormField label="Password" required error={errors.password?.message}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`${inputClass} pl-10 pr-10`}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FormField>

          <button
            type="submit"
            disabled={isSubmitting || !isFirebaseConfigured}
            className="mt-2 w-full rounded-xl bg-navy py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-light disabled:opacity-50"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In to Control Desk'}
          </button>
        </form>
      </div>
    </div>
  )
}

