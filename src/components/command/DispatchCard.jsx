import { Hand, Pencil, ShieldCheck, Trash2 } from 'lucide-react'
import { useT } from '../../lib/settings'

export default function DispatchCard({ node, onDispatch, onEdit, onDelete }) {
  const t = useT()
  if (!node) return null
  const locked = node.locked || node.sensor_status === 'RESCUE_DISPATCHED'

  return (
    <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3.5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-base font-bold text-light-on-surface">{t('dispatch.title')}</h2>
          <p className="text-xs text-light-on-surface-variant mt-0.5">
            {node.address_landmark || node.name} ({node.id})
          </p>
        </div>
        <span className="w-10 h-10 rounded-xl bg-safe-tint text-on-safe-tint flex items-center justify-center shrink-0">
          <Hand className="w-5 h-5" />
        </span>
      </header>

      <p className="text-xs text-light-on-surface-variant leading-relaxed">
        {t('dispatch.sub')}
      </p>

      <div className="grid grid-cols-2 gap-2 text-xs bg-light-surface-container-low rounded-xl p-3">
        <div>
          <span className="text-[10px] font-mono uppercase text-light-outline">{t('dispatch.occupants')}</span>
          <p className="font-semibold text-light-on-surface">{node.occupants}</p>
        </div>
        <div>
          <span className="text-[10px] font-mono uppercase text-light-outline">{t('dispatch.coords')}</span>
          <p className="font-mono text-[11px] text-light-on-surface tabular-nums">{node.gps}</p>
        </div>
      </div>

      <footer className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onDispatch}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 min-h-[50px] rounded-xl text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all ${
            locked
              ? 'bg-safe-tint text-on-safe-tint border border-safe-emerald'
              : 'bg-light-secondary text-light-on-secondary'
          }`}
        >
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <span>{locked ? t('dispatch.locked') : t('dispatch.send')}</span>
        </button>

        {(onEdit || onDelete) && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEdit?.(node)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary text-xs font-semibold text-light-on-surface"
            >
              <Pencil className="w-3.5 h-3.5 text-light-primary" />
              <span>Edit House</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(node)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-critical-red/40 bg-critical-tint/60 hover:bg-critical-tint text-xs font-semibold text-on-critical-tint"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete House</span>
            </button>
          </div>
        )}
      </footer>
    </article>
  )
}
