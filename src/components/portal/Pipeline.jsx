import { useState } from 'react'
import { Cpu, Monitor, RadioTower, ArrowRight } from 'lucide-react'
import { PIPELINE } from '../../lib/data'
import { Section, SectionHead, SpecRow } from './parts'

const ICONS = [Cpu, RadioTower, Monitor]

export default function Pipeline() {
  const [selectedId, setSelectedId] = useState(PIPELINE[0].id)
  const selected = PIPELINE.find((stage) => stage.id === selectedId) ?? PIPELINE[0]

  return (
    <Section id="pipeline" className="py-10 sm:py-14">
      <SectionHead
        index="01"
        eyebrow="How it works"
        title="Three stages, zero infrastructure"
        description="Sensing and inference stay in the home. Only a compact verdict crosses the air. The fire station turns that verdict into a location, an evacuation order and a reassurance pulse."
        action={
          <span className="hidden items-center gap-1.5 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400 sm:inline-flex">
            SENSE <ArrowRight className="h-3 w-3" /> MESH <ArrowRight className="h-3 w-3" /> DISPATCH
          </span>
        }
      />

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {PIPELINE.map((stage, index) => {
          const Icon = ICONS[index]
          const active = stage.id === selectedId
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedId(stage.id)}
              aria-pressed={active}
              className={`relative flex flex-col rounded-lg border p-4 text-left transition-all ${
                active ? 'border-ink-900 bg-white shadow-lift' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-mono text-[10px] font-semibold tracking-[0.14em] ${active ? 'text-critical' : 'text-ink-300'}`}>
                  STAGE {stage.index}
                </span>
                <span className={`flex h-7 w-7 items-center justify-center rounded border ${active ? 'border-ink-900 bg-ink-900 text-white' : 'border-slate-200 bg-canvas-sunken text-ink-400'}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <h3 className="mt-2.5 font-display text-base font-bold tracking-tight text-ink-900">{stage.title}</h3>
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400">{stage.kicker}</p>
              <p className="mt-2 flex-1 text-[11.5px] leading-relaxed text-ink-500">{stage.description}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {stage.hardware.slice(0, 3).map((item) => (
                  <span key={item} className="rounded border border-slate-200 bg-canvas-sunken px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wide text-ink-500">
                    {item}
                  </span>
                ))}
                <span className="rounded border border-slate-200 bg-canvas-sunken px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wide text-ink-400">
                  +{Math.max(0, stage.hardware.length - 3)}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid gap-4 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <p className="eyebrow">Selected stage · {selected.index}</p>
          <h3 className="mt-1 font-display text-sm font-bold text-ink-900">{selected.title}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-500">{selected.description}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            {selected.hardware.map((item) => (
              <span key={item} className="chip !normal-case !tracking-normal">
                {item}
              </span>
            ))}
          </div>
          <p className="mt-3 border-t border-slate-100 pt-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.05em] text-ink-400">
            {selected.id === 'stage-1'
              ? 'Design rule: classify where the sensor is. Raw audio never crosses the radio.'
              : selected.id === 'stage-2'
                ? 'Design rule: every node is a relay. The sector stays reachable even when one link drops.'
                : 'Design rule: the receiver is also the public address system. Command and citizen portal share one box.'}
          </p>
        </div>
        <dl className="divide-y divide-slate-100 self-start rounded border border-slate-200 bg-canvas-sunken px-3 py-1">
          {selected.specs.map(([label, value]) => (
            <SpecRow key={label} label={label} value={value} />
          ))}
        </dl>
      </div>
    </Section>
  )
}
