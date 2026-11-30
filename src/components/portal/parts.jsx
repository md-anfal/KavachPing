export function Section({ id, children, className = '' }) {
  return (
    <section id={id} className={`scroll-mt-24 ${className}`}>
      {children}
    </section>
  )
}

export function SectionHead({ index, eyebrow, title, description, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
      <div className="max-w-2xl">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-ink-300">{index}</span>
          <span className="h-px w-6 bg-slate-300" />
          <p className="eyebrow">{eyebrow}</p>
        </div>
        <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-[28px]">{title}</h2>
        {description && <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function SpecRow({ label, value, mono = true }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-400">{label}</dt>
      <dd className={`text-right text-[11px] font-medium text-ink-800 ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  )
}
