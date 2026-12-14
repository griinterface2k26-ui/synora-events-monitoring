import { useState } from 'react'
import { KeyRound, ShieldAlert, ArrowRight, Lock, Eye, EyeOff } from 'lucide-react'
import { verifyCoordinatorAccessCode } from '../../services/coordinatorService'
import { isFirebaseConfigured } from '../../services/firebaseClient'

export function AccessCodeGate({ onVerified }) {
  const [code, setCode] = useState('')
  const [showCode, setShowCode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const session = await verifyCoordinatorAccessCode(code)
      onVerified(session)
    } catch (err) {
      setError(err?.message || 'Unable to verify access code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md py-14 px-4">
      <div className="saas-card rounded-3xl p-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-gold shadow-sm ring-1 ring-gold/30">
            <KeyRound className="h-6 w-6" />
          </div>
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-royal">
            <Lock className="h-3 w-3" /> Venue-Scoped Portal
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold text-navy">
            Coordinator Entry Portal
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter your event-specific access code to unlock winner submission for your assigned venue.
          </p>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">
              Event Access Code
            </label>
            <div className="relative">
              <input
                type={showCode ? 'text' : 'password'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., EV-XXXX-XXXX"
                required
                autoFocus
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-11 font-mono text-sm tracking-wider text-navy uppercase placeholder:normal-case placeholder:tracking-normal focus:border-royal focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal/15"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
                aria-label={showCode ? 'Hide access code' : 'Show access code'}
              >
                {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !code.trim() || !isFirebaseConfigured}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-royal py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-royal-dark disabled:opacity-50"
          >
            {loading ? 'Verifying Access Code...' : 'Verify & Open Portal'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Need an access code? Request one from the Central Admin Desk.
        </p>
      </div>
    </div>
  )
}
