import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { TONE_CLASS } from '../lib/data'

export function Badge({ tone = 'neutral', children, className = '', dot = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${TONE_CLASS[tone]} ${className}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Eyebrow({ children, className = '' }) {
  return <p className={`eyebrow ${className}`}>{children}</p>
}

export function Meter({ value, tone = 'telemetry', className = '', segments = 1 }) {
  const pct = Math.max(0, Math.min(100, value))
  const barTone =
    tone === 'safe'
      ? 'bg-safe'
      : tone === 'warn'
        ? 'bg-warn'
        : tone === 'critical'
          ? 'bg-critical'
          : 'bg-telemetry'
  if (segments > 1) {
    return (
      <div className={`flex gap-[2px] ${className}`} aria-hidden="true">
        {Array.from({ length: segments }).map((_, index) => (
          <span
            key={index}
            className={`h-full flex-1 rounded-[1px] transition-colors duration-300 ${
              (index + 1) / segments <= pct / 100 ? barTone : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
    )
  }
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-200 ${className}`} aria-hidden="true">
      <div className={`h-full rounded-full ${barTone} transition-[width] duration-500 ease-out`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Modal({ open, onClose, title, eyebrow, children, footer, width = 'max-w-lg' }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6">
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close dialog" onClick={onClose} tabIndex={-1} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[92vh] w-full ${width} animate-rise overflow-hidden rounded-t-xl border border-slate-200 bg-white shadow-lift sm:rounded-xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            <h2 className="font-display text-base font-bold tracking-tight text-ink-900">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 p-1.5 text-ink-400 transition-colors hover:bg-slate-50 hover:text-ink-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="scroll-thin max-h-[calc(92vh-8.5rem)] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-slate-200 bg-canvas-sunken px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function KeyValue({ label, value, mono = false, className = '' }) {
  return (
    <div className={className}>
      <p className="stat-label">{label}</p>
      <p className={`mt-0.5 text-xs font-medium text-ink-800 ${mono ? 'font-mono num tracking-tight' : ''}`}>{value}</p>
    </div>
  )
}

export function Toggle({ checked, onChange, labelOn = 'ON', labelOff = 'OFF' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelOn}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
        checked ? 'border-telemetry bg-telemetry' : 'border-slate-300 bg-slate-200'
      }`}
    >
      <span
        className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-[left] ${
          checked ? 'left-[18px]' : 'left-0.5'
        }`}
      />
    </button>
  )
}
