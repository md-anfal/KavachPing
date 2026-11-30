import { BLIP, BLIP_TONE_HEX } from '../../lib/data'
import { Section, SectionHead } from './parts'

export default function Blip() {
  return (
    <Section id="why-edge-ai" className="py-10 sm:py-14">
      <SectionHead
        index="02"
        eyebrow="Why Edge AI · the BLIP framework"
        title="Intelligence where the dust is"
        description="A cloud model cannot help a village whose tower is under a landslide. KavachPing applies the BLIP test to every design decision: bandwidth, latency, internet independence and privacy."
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BLIP.map((item) => {
          const hex = BLIP_TONE_HEX[item.tone]
          return (
            <article key={item.title} className="relative overflow-hidden rounded-lg border border-slate-200 border-t-2 bg-white p-4" style={{ borderTopColor: hex }}>
              <span className="pointer-events-none absolute -right-1 top-1 font-display text-[64px] font-extrabold leading-none tracking-tighter text-slate-100" aria-hidden="true">
                {item.letter}
              </span>
              <div className="relative">
                <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em]" style={{ color: hex }}>
                  {item.title}
                </p>
                <p className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-tight text-ink-900">{item.metric}</p>
                <p className="mt-1 font-mono text-[8.5px] uppercase leading-snug tracking-[0.04em] text-ink-400">{item.caption}</p>
                <p className="mt-2.5 border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-ink-500">{item.body}</p>
              </div>
            </article>
          )
        })}
      </div>
    </Section>
  )
}
