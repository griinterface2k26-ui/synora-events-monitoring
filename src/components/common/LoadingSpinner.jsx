import { Loader2 } from 'lucide-react'

export function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-500">
      <Loader2 className="h-7 w-7 animate-spin text-royal" />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </div>
  )
}

