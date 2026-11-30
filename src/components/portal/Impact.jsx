import { ArrowRight, GraduationCap, MapPin, ShieldCheck, Users } from 'lucide-react'
import { IMPACT } from '../../lib/data'
import { Section } from './parts'

export default function Impact({ onOpenCommand }) {
  return (
    <Section id="impact" className="py-10 sm:py-14">
      <div className="overflow-hidden rounded-xl border border-ink-800 bg-ink-900 text-white shadow-lift">
        <div className="relative grid gap-8 p-5 sm:p-7 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:p-9">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
            aria-hidden="true"
          />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/5 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-300">
              <GraduationCap className="h-3 w-3 text-[#93C5FD]" />
              VTU · Societal Impact Showcase
            </span>
            <h2 className="mt-4 max-w-lg font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
              Built for the last mile,
              <br />
              evaluated at VTU.
            </h2>
            <p className="mt-3 max-w-md text-[13px] leading-relaxed text-slate-400">
              KavachPing is a Visvesvaraya Technological University societal-impact project from the coastal Karnataka
              belt: a research prototype aimed at Gram Panchayats, anganwadis and hillside households where a network
              outage is a life-safety event, not an inconvenience.
            </p>

            <ul className="mt-4 space-y-2">
              {[
                { icon: MapPin, text: 'Landslide-prone laterite slopes above Kairangala and the Konaje belt.' },
                { icon: Users, text: 'Elderly residents, children and single-exit homes with no mobile coverage indoors.' },
                { icon: ShieldCheck, text: 'Fire-station-first design: every alert ends in a dispatch decision, not a dashboard.' },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-300">
                  <item.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  {item.text}
                </li>
              ))}
            </ul>

            <button type="button" onClick={onOpenCommand} className="btn mt-5 border-white bg-white px-4 py-2.5 text-[11px] text-ink-900 hover:bg-slate-100">
              Open the live command center
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10">
              {IMPACT.map((item) => (
                <div key={item.label} className="bg-ink-900 p-3.5 sm:p-4">
                  <dd className="font-display text-2xl font-extrabold leading-none tracking-tight text-white sm:text-[28px]">{item.value}</dd>
                  <dt className="mt-1.5 font-mono text-[8.5px] uppercase leading-snug tracking-[0.07em] text-slate-400">{item.label}</dt>
                  <p className="mt-1 font-mono text-[8px] leading-snug text-slate-600">{item.note}</p>
                </div>
              ))}
            </dl>

            <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-3.5">
              <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-500">Alignment</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['SDG 11.5', 'SDG 9.c', 'SDG 3.d', 'NDMA community resilience'].map((tag) => (
                  <span key={tag} className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[8.5px] text-slate-300">
                    {tag}
                  </span>
                ))}
              </div>
              <p className="mt-2.5 font-mono text-[8px] uppercase leading-relaxed tracking-[0.04em] text-slate-500">
                Department of Computer Science &amp; Engineering · Societal Impact Cell · 2026
              </p>
            </div>

            <p className="mt-2.5 font-mono text-[8px] uppercase leading-relaxed tracking-[0.05em] text-slate-500">
              Figures above are Phase-1 pilot targets and design estimates, not measured field outcomes.
            </p>
          </div>
        </div>
      </div>
    </Section>
  )
}
