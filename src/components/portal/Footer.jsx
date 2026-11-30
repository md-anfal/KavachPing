import { ArrowUpRight, RadioTower } from 'lucide-react'

export default function Footer({ onOpenCommand }) {
  return (
    <footer className="border-t border-slate-200 pb-4 pt-5">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white">
            <RadioTower className="h-4 w-4 text-critical" />
          </span>
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-ink-900">KavachPing</p>
            <p className="mt-0.5 max-w-xs font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.05em] text-ink-400">
              Zero-network edge-AI hazard &amp; victim-location mesh · Sector 04 Kairangala · research prototype
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">
          <a href="#pipeline" className="hover:text-ink-800">Architecture</a>
          <a href="#simulator" className="hover:text-ink-800">Simulator</a>
          <a href="#risk-map" className="hover:text-ink-800">Risk map</a>
          <a href="#bom" className="hover:text-ink-800">Bill of materials</a>
          <button type="button" onClick={onOpenCommand} className="inline-flex items-center gap-1 font-semibold text-ink-700 hover:text-ink-900">
            Command center <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      <p className="mt-4 border-t border-slate-100 pt-3 font-mono text-[8px] uppercase leading-relaxed tracking-[0.05em] text-ink-300">
        All telemetry, packet frames and risk indices shown here are simulated for demonstration. Gateway integration uses
        a real WebSocket client. Audio is synthesised locally; no recordings are stored or transmitted.
      </p>
    </footer>
  )
}
