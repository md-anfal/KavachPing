import { AlertTriangle, CheckCheck, Clock3, MapPin, Radio, RefreshCw, Send, ShieldCheck, Users } from 'lucide-react'
import { useT } from '../../lib/settings'
import { nodeStatus } from '../../lib/sim'
import { Badge, KeyValue } from '../ui'

export default function DispatchCard({ node, onDispatch, feed, liveRssi }) {
  const t = useT()
  const status = nodeStatus(node)
  const armed = node.hazard !== 'none' || node.locked
  const locked = node.locked
  const nodeFeed = feed.filter((entry) => entry.nodeId === node.id).slice(0, 2)

  return (
    <div className="panel overflow-hidden">
      <div className="panel-head">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-canvas-sunken font-mono text-[9px] font-bold text-ink-500">
            A
          </span>
          <div>
            <p className="eyebrow">{t('dispatch.eyebrow')}</p>
            <h2 className="mt-0.5 font-display text-sm font-bold tracking-tight text-ink-900">{t('dispatch.title')}</h2>
          </div>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-tight text-ink-500">{node.id}</p>
            <p className="mt-0.5 font-display text-[13px] font-bold leading-snug text-ink-900">{node.name}</p>
          </div>
          <div className="shrink-0 rounded border border-slate-200 bg-canvas-sunken px-2 py-1 text-right">
            <p className="font-mono text-[8px] uppercase tracking-wide text-ink-400">{t('dispatch.liveRssi')}</p>
            <p className="font-mono text-xs font-semibold text-ink-800 num">{Math.round(liveRssi)} dBm</p>
          </div>
        </div>

        <div className="mt-2.5 flex items-start gap-1.5 rounded-md border border-warn-ring bg-warn-soft px-2.5 py-2">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
          <div>
            <p className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-warn-deep">{t('dispatch.vulnerability')}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-warn-deep">{node.vulnerability}</p>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
          <KeyValue label={t('dispatch.occupants')} value={node.occupants} className="col-span-2" />
          <KeyValue label={t('dispatch.coords')} value={node.gps} mono />
          <KeyValue label={t('dispatch.battery')} value={`${node.battery}% · ${node.firmware}`} mono />
          <div className="col-span-2 flex items-start gap-1.5">
            <MapPin className="mt-2.5 h-3 w-3 shrink-0 text-ink-300" />
            <KeyValue label={t('dispatch.landmark')} value={node.landmark} />
          </div>
          <KeyValue label={t('dispatch.structure')} value={node.structure} className="col-span-2" />
        </div>

        <div
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 ${
            locked ? 'border-safe-ring bg-safe-soft' : 'border-slate-200 bg-canvas-sunken'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className={`relative flex h-2.5 w-2.5 ${locked ? '' : 'opacity-60'}`}>
              {locked && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-safe opacity-60" />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${locked ? 'bg-safe' : 'bg-slate-300'}`} />
            </span>
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-400">{t('dispatch.led')}</p>
              <p className={`text-[11px] font-semibold ${locked ? 'text-safe-deep' : 'text-ink-500'}`}>
                {locked ? t('dispatch.ledOn') : t('dispatch.ledOff')}
              </p>
            </div>
          </div>
          <Radio className={`h-4 w-4 ${locked ? 'text-safe' : 'text-ink-300'}`} />
        </div>

        {nodeFeed.length > 0 && (
          <ul className="mt-2 space-y-1">
            {nodeFeed.map((entry) => (
              <li key={entry.id} className="flex items-center gap-1.5 font-mono text-[9px] text-ink-400">
                <Clock3 className="h-2.5 w-2.5" />
                <span className="text-ink-600">{entry.time}</span>
                <span className="truncate">{entry.label}</span>
              </li>
            ))}
          </ul>
        )}

        {locked ? (
          <div className="mt-2.5">
            <div className="flex items-center justify-center gap-2 rounded-md border border-safe bg-safe px-3 py-2.5 text-center">
              <CheckCheck className="h-4 w-4 text-white" />
              <div>
                <p className="text-[11px] font-bold uppercase leading-none tracking-wide text-white">{t('dispatch.locked')}</p>
                <p className="mt-1 font-mono text-[9px] text-white/85">{t('dispatch.lockedSub')}</p>
              </div>
            </div>
            <button type="button" onClick={onDispatch} className="btn btn-ghost mt-1.5 w-full py-1.5 text-[10px]">
              <RefreshCw className="h-3 w-3" /> {t('dispatch.again')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onDispatch}
            disabled={!armed}
            className="btn btn-critical mt-2.5 w-full flex-col gap-0.5 py-2.5"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
              <Send className="h-3.5 w-3.5" /> {t('dispatch.send')}
            </span>
            <span className="text-[9px] font-medium normal-case tracking-normal text-white/80">
              {t('dispatch.sendSub', { id: node.id })}
            </span>
          </button>
        )}

        {!armed && (
          <p className="mt-1.5 flex items-start gap-1 font-mono text-[9px] leading-relaxed text-ink-400">
            <ShieldCheck className="mt-px h-2.5 w-2.5 shrink-0" />
            {t('dispatch.safeHint')}
          </p>
        )}
      </div>
    </div>
  )
}
