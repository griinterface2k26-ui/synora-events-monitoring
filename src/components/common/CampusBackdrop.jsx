export function CampusBackdrop({ variant = 'light' }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none no-print"
    >
      <img
        src="/campus-bg.jpg"
        alt=""
        className="h-full w-full object-cover object-center"
      />
      {variant === 'dark' ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B1526]/65 via-[#14233B]/52 to-[#0B1526]/72" />
          <div className="hero-dot-grid absolute inset-0 opacity-30" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/15 via-white/10 to-slate-900/25" />
      )}
    </div>
  )
}
