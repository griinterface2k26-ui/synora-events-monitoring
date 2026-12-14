import { useSettings } from '../../contexts/SettingsContext'

export function BrandLogo({ size = 'md', light = false }) {
  const { settings } = useSettings()
  const iconSize = size === 'lg' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
  const textSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg'

  return (
    <div className="flex items-center gap-3">
      {settings.logoUrl ? (
        <img
          src={settings.logoUrl}
          alt="SYNORA Logo"
          className={`${iconSize} rounded-xl object-cover border border-white/25 bg-white`}
        />
      ) : (
        <div
          className={`${iconSize} flex items-center justify-center rounded-xl bg-gradient-to-br from-navy via-[#1E293B] to-royal text-gold shadow-sm ring-1 ring-gold/40 shrink-0`}
        >
          <svg viewBox="0 0 64 64" className="h-6 w-6" fill="none">
            <path
              d="M20 16H44V25C44 33.2843 38.6274 40 32 40C25.3726 40 20 33.2843 20 25V16Z"
              stroke="#EAB308"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M20 19H13C13 26 16 29 20 29" stroke="#EAB308" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M44 19H51C51 26 48 29 44 29" stroke="#EAB308" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M32 40V48M23 48H41" stroke="#EAB308" strokeWidth="4" strokeLinecap="round" />
            <circle cx="49" cy="13" r="5" fill="#E11D48" />
          </svg>
        </div>
      )}
      <div className="leading-tight">
        <div
          className={`font-display font-extrabold tracking-wider ${textSize} ${
            light ? 'text-white' : 'text-navy'
          }`}
        >
          SYNORA
        </div>
        <div
          className={`text-xs font-medium ${
            light ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {settings.eventTitle || 'Inter-College Meet 2026'}
        </div>
      </div>
    </div>
  )
}
