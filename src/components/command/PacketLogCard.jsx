import { useEffect, useRef } from 'react'
import { Pause, Play, Trash2, TerminalSquare } from 'lucide-react'
import { useT } from '../../lib/settings'
import { fmtTime } from '../../lib/sim'

const sevText = {
  critical: 'text-[#FCA5A5]',
  warn: 'text-[#FCD34D]',
  safe: 'text-[#6EE7B7]',
  info: 'text-slate-300',
}

export default function PacketLogCard({ packets, paused, onTogglePause, onClear, frames }) {
  const t = useT()
  const scrollRef = useRef(null)

  useEffect(() => {
    if (!paused && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [packets.length, paused])

  return (
    <div className="panel overflow-hidden">
      <div className="panel-head !bg-ink-900 !border-ink-800">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded border border-white/15 bg-white/5 font-mono text-[9px] font-bold text-slate-300">
            C
          </span>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">{t('log.eyebrow')}</p>
            <h2 className="mt-0.5 flex items-center gap-1.5 font-display text-sm font-bold tracking-tight text-white">
              <TerminalSquare className="h-3.5 w-3.5 text-slate-400" />
              {t('log.title')}
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onTogglePause}
            title={paused ? t('log.resume') : t('log.pause')}
            aria-label={paused ? t('log.resume') : t('log.pause')}
            className="rounded border border-white/15 bg-white/5 p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={onClear}
            title={t('log.clear')}
            aria-label={t('log.clear')}
            className="rounded border border-white/15 bg-white/5 p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="scroll-thin h-[300px] overflow-y-auto bg-ink-900 px-1 py-1 font-mono">
        {packets.length === 0 ? (
          <p className="px-3 py-6 text-center font-mono text-[10px] uppercase tracking-wide text-slate-500">
            {t('log.empty')}
          </p>
        ) : (
          packets.map((packet) => (
            <div key={packet.key} className="border-b border-white/[0.06] px-2 py-1.5 transition-colors hover:bg-white/[0.04]">
              <div className="flex items-center gap-1.5 text-[8.5px] leading-none">
                <span className="text-slate-500">{fmtTime(packet.ts)}</span>
                <span
                  className={`rounded px-1 py-0.5 text-[8px] font-bold tracking-wide ${
                    packet.dir === 'TX' ? 'bg-warn/20 text-[#FCD34D]' : 'bg-telemetry/20 text-[#93C5FD]'
                  }`}
                >
                  {packet.dir}
                </span>
                <span className={`font-semibold ${sevText[packet.sev] ?? sevText.info}`}>{packet.type}</span>
                {packet.rssi != null && <span className="text-slate-400">{packet.rssi} dBm</span>}
                <span className="ml-auto text-slate-600">seq 0x{packet.seq}</span>
              </div>
              <p className="mt-1 flex items-center gap-1 text-[8px] leading-none text-slate-500">
                <span>{packet.nodeId}</span>
                <span className="text-slate-700">·</span>
                <span>{packet.mac}</span>
                {packet.target && (
                  <>
                    <span className="text-slate-700">→</span>
                    <span className="text-slate-400">{packet.target}</span>
                  </>
                )}
              </p>
              <p className={`mt-1 break-words text-[9.5px] leading-relaxed ${sevText[packet.sev] ?? sevText.info}`}>
                {packet.payload}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-ink-800 bg-ink-900 px-3 py-2 font-mono text-[8.5px] uppercase tracking-[0.06em] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${paused ? 'bg-warn' : 'animate-pulse bg-safe'}`} />
          {paused ? t('log.paused') : t('log.streaming')}
        </span>
        <span>
          RX {frames.toLocaleString('en-IN')} · PDR 99.4% · AES-128
        </span>
      </div>
    </div>
  )
}
