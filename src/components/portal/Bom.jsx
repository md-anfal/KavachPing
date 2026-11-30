import { useState } from 'react'
import { IndianRupee, Recycle, ShieldCheck, Home } from 'lucide-react'
import { BOM, BOM_TOTAL, SENTINEL_COST } from '../../lib/data'
import { formatINR } from '../../lib/sim'
import { Section, SectionHead } from './parts'

export default function Bom() {
  const [homes, setHomes] = useState(6)
  const scaledTotal = BOM_TOTAL + Math.max(0, homes - 2) * SENTINEL_COST
  const perHome = scaledTotal / homes

  return (
    <Section id="bom" className="py-10 sm:py-14">
      <SectionHead
        index="05"
        eyebrow="Frugal engineering"
        title="A rescue network for the price of a smartphone"
        description="Every part is a commodity module available in any Indian electronics market. The two-node reference build — one home sentinel plus one fire-station receiver — lands at roughly ₹1,400."
        action={
          <span className="inline-flex items-center gap-1.5 rounded border border-safe-ring bg-safe-soft px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-safe-deep">
            <ShieldCheck className="h-3 w-3" /> UN SDG 11 aligned
          </span>
        }
      />

      <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-panel">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5">
            <p className="eyebrow">Bill of materials · two-node pilot</p>
            <span className="font-mono text-[9px] uppercase tracking-wide text-ink-400">NOV 2026 · BENGALURU RETAIL</span>
          </div>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-canvas-sunken">
                  <th className="px-3.5 py-2 font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">Component</th>
                  <th className="px-2 py-2 text-right font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">Qty</th>
                  <th className="px-2 py-2 text-right font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">Unit</th>
                  <th className="px-2 py-2 text-right font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">Subtotal</th>
                  <th className="px-3.5 py-2 font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-ink-400">Role</th>
                </tr>
              </thead>
              <tbody>
                {BOM.map((row) => (
                  <tr key={row.item} className="border-b border-slate-100 last:border-0">
                    <td className="px-3.5 py-2 text-[11px] font-medium text-ink-800">{row.item}</td>
                    <td className="px-2 py-2 text-right font-mono text-[10.5px] text-ink-500 num">{row.qty}</td>
                    <td className="px-2 py-2 text-right font-mono text-[10.5px] text-ink-500 num">₹{row.unit}</td>
                    <td className="px-2 py-2 text-right font-mono text-[10.5px] font-semibold text-ink-800 num">₹{row.qty * row.unit}</td>
                    <td className="px-3.5 py-2 text-[10px] leading-snug text-ink-400">{row.purpose}</td>
                  </tr>
                ))}
                <tr className="border-t border-slate-300 bg-canvas-sunken">
                  <td className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wide text-ink-900" colSpan={3}>
                    Complete two-node system
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-sm font-bold text-ink-900 num">₹{BOM_TOTAL.toLocaleString('en-IN')}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[9px] text-ink-400">≈ ₹1,400</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 px-3.5 py-2 font-mono text-[8.5px] uppercase tracking-[0.05em] text-ink-400">
            <span className="flex items-center gap-1"><Recycle className="h-3 w-3 text-safe" /> Upcycled enclosures</span>
            <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> Soldered by hand, no PCB fab</span>
            <span className="ml-auto">Excludes labour &amp; mounting</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-panel">
          <p className="eyebrow">Gram Panchayat scale</p>
          <h3 className="mt-0.5 font-display text-sm font-bold text-ink-900">Estimate a sector roll-out</h3>

          <div className="mt-3 rounded-md border border-slate-200 bg-canvas-sunken px-3 py-2.5">
            <p className="stat-label">Estimated hardware cost</p>
            <p className="mt-1 font-display text-3xl font-extrabold leading-none tracking-tight text-ink-900 num">{formatINR(scaledTotal)}</p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.05em] text-ink-400">
              {formatINR(perHome)} per household · {homes} homes
            </p>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between">
              <label htmlFor="homes" className="stat-label flex items-center gap-1">
                <Home className="h-2.5 w-2.5" /> Households
              </label>
              <span className="font-mono text-[11px] font-semibold text-ink-800">{homes}</span>
            </div>
            <input
              id="homes"
              type="range"
              min="2"
              max="60"
              step="1"
              value={homes}
              onChange={(event) => setHomes(Number(event.target.value))}
              className="mt-1.5 h-5 w-full cursor-pointer accent-telemetry"
            />
            <div className="flex justify-between font-mono text-[8px] uppercase tracking-wide text-ink-400">
              <span>2 · reference</span>
              <span>60</span>
            </div>
          </div>

          <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 font-mono text-[9px] uppercase tracking-[0.04em] text-ink-400">
            <div className="flex justify-between gap-2">
              <dt>Receiver + 2 nodes</dt>
              <dd className="text-ink-700">{formatINR(BOM_TOTAL)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Extra sentinels × {Math.max(0, homes - 2)}</dt>
              <dd className="text-ink-700">{formatINR(Math.max(0, homes - 2) * SENTINEL_COST)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Cost per sentinel</dt>
              <dd className="text-ink-700">{formatINR(SENTINEL_COST)}</dd>
            </div>
          </dl>

          <p className="mt-3 border-t border-slate-100 pt-2 text-[10px] leading-relaxed text-ink-400">
            Assumes one shared receiver per sector. Excludes installation, mounting hardware and volunteer training.
            A ₹1,500 module is deliberately repairable by a local electronics shop.
          </p>
        </div>
      </div>
    </Section>
  )
}
