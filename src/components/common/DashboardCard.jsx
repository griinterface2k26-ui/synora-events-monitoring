export function DashboardCard({ title, value, subtitle, icon: Icon, tone = 'navy' }) {
  const toneClasses = {
    navy: 'bg-navy/6 text-navy ring-navy/10',
    blue: 'bg-blue-50 text-royal ring-blue-200/70',
    gold: 'bg-amber-50 text-amber-700 ring-amber-200/70',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    orange: 'bg-orange-50 text-orange-700 ring-orange-200/70',
    red: 'bg-red-50 text-red-700 ring-red-200/70',
  }

  return (
    <div className="saas-card group rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/90">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 font-display text-3xl font-bold tracking-tight text-navy tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div
            className={`rounded-xl p-2.5 ring-1 transition-transform duration-200 group-hover:scale-105 ${
              toneClasses[tone] || toneClasses.navy
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  )
}
