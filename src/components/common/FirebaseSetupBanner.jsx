import { AlertCircle } from 'lucide-react'
import { isFirebaseConfigured } from '../../services/firebaseClient'

export function FirebaseSetupBanner() {
  if (isFirebaseConfigured) return null

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 no-print">
      <div className="mx-auto flex max-w-7xl items-start gap-3">
        <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold">Firebase Configuration Required:</span>{' '}
          Copy <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.example</code> to{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env</code> and add your Firebase Web App credentials to enable live Firestore sync and Authentication. See{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">README.md</code> for setup steps.
        </div>
      </div>
    </div>
  )
}

