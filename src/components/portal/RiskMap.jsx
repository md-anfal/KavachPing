import { useState } from 'react'
import { Layers, MapPin } from 'lucide-react'
import { INITIAL_NODES, RISK_NODES } from '../../lib/data'
import { Section, SectionHead } from './parts'

const LAYERS = [
  { id: 'landslide', label: 'Landslide', color: '#DC2626' },
  { id: 'gas', label: 'Gas / fire', color: '#D97706' },
  { id: 'flood', label: 'Flash flood', color: '#2563EB' },
]

const scoreColor = (value) => (value >= 70 ? '#DC2626' : value >= 45 ? '#D97706' : '#059669')

function RiskBar({ label, value, active }) {
  const color = scoreColor(value)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`font-mono text-[9px] uppercase tracking-[0.06em] ${active ? 'font-semibold text-ink-800' : 'text-ink-400'}`}>
          {label}
        </span>
        <span className="font-mono text-[10px] font-semibold num" style={{ color }}>
          {value}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

export default function RiskMap() {
  const [layer, setLayer] = useState('landslide')
  const [selectedId, setSelectedId] = useState('NODE-01')
  const selectedRisk = RISK_NODES.find((node) => node.id === selectedId) ?? RISK_NODES[0]
  const selectedNode = INITIAL_NODES.find((node) => node.id === selectedId) ?? INITIAL_NODES[0]
  const composite = Math.max(selectedRisk.landslide, selectedRisk.gas, selectedRisk.flood)
  const activeLayer = LAYERS.find((item) => item.id === layer)

  return (
    <Section id="risk-map" className="py-10 sm:py-14">
      <SectionHead
        index="04"
        eyebrow="Community risk map"
        title="Where the sector is most exposed"
        description="Sector 04 is not one hazard. A hillside slide, a cooking-gas cylinder and a riverbank flood line overlap across six households. KavachPing nodes are placed where those exposures meet the most vulnerable occupants."
        action={<span className="chip"><Layers className="h-3 w-3" /> Kairangala · 300 m grid</span>}
      />

      <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-panel">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 px-3 py-2.5">
            <span className="eyebrow mr-1">Hazard layer</span>
            {LAYERS.map((item) => {
              const active = item.id === layer
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLayer(active ? 'none' : item.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                    active ? 'border-transparent text-white' : 'border-slate-200 bg-white text-ink-500 hover:border-slate-300'
                  }`}
                  style={active ? { backgroundColor: item.color } : undefined}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : ''}`} style={!active ? { backgroundColor: item.color } : undefined} />
                  {item.label}
                </button>
              )
            })}
            {layer === 'none' && <span className="font-mono text-[8px] uppercase tracking-wide text-ink-300">layer off</span>}
          </div>

          <div className="relative bg-[#FBFCFD] p-1">
            <svg viewBox="0 0 760 400" className="h-auto w-full" role="img" aria-label="Community hazard map of Kairangala sector 04">
              <defs>
                <pattern id="map-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M20 0H0V20" fill="none" stroke="#E8EDF4" strokeWidth="0.6" />
                </pattern>
                <filter id="map-soft" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="11" />
                </filter>
                <clipPath id="map-clip">
                  <rect x="0" y="0" width="760" height="400" rx="6" />
                </clipPath>
              </defs>

              <rect x="0" y="0" width="760" height="400" fill="#FBFCFD" />
              <rect x="0" y="0" width="760" height="400" fill="url(#map-grid)" opacity="0.55" />

              <g clipPath="url(#map-clip)">
                <path d="M0 0 H336 L326 58 L282 104 L230 146 L168 182 L104 214 L0 246 Z" fill="#EEF1E9" />
                <path d="M0 62 C72 72 118 104 152 142 C186 180 218 206 268 224" fill="none" stroke="#DCE3D2" strokeWidth="1.2" />
                <path d="M0 108 C58 116 96 142 124 174 C142 196 152 214 156 238" fill="none" stroke="#DCE3D2" strokeWidth="1" />
                <path d="M0 176 C40 184 70 202 88 226" fill="none" stroke="#DCE3D2" strokeWidth="1" />

                <path
                  d="M760 176 C672 196 632 238 610 282 C588 326 552 366 500 400"
                  fill="none"
                  stroke="#DBEAFE"
                  strokeWidth="34"
                />
                <path
                  d="M760 176 C672 196 632 238 610 282 C588 326 552 366 500 400"
                  fill="none"
                  stroke="#BFDBFE"
                  strokeWidth="2"
                  strokeDasharray="7 6"
                />

                <path d="M14 336 L182 292 L322 266 L470 254 L628 212 L760 190" fill="none" stroke="#E9EDF3" strokeWidth="17" />
                <path d="M14 336 L182 292 L322 266 L470 254 L628 212 L760 190" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeDasharray="8 8" />
                <path d="M286 266 L214 156" fill="none" stroke="#E9EDF3" strokeWidth="8" />
                <path d="M470 254 L520 204" fill="none" stroke="#E9EDF3" strokeWidth="6" />
                <path d="M322 266 L340 372" fill="none" stroke="#E9EDF3" strokeWidth="6" />

                <rect x="362" y="62" width="122" height="56" rx="5" fill="#F1F5F4" stroke="#E2E8F0" strokeDasharray="4 4" />
                <text x="423" y="94" textAnchor="middle" fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#94A3B8" letterSpacing="0.1em">
                  SCHOOL FIELD
                </text>

                <g filter="url(#map-soft)" style={{ opacity: layer === 'landslide' ? 1 : 0, transition: 'opacity 300ms' }} aria-hidden="true">
                  <ellipse cx="196" cy="152" rx="136" ry="104" fill="#DC2626" opacity="0.17" />
                  <ellipse cx="146" cy="302" rx="88" ry="66" fill="#DC2626" opacity="0.14" />
                  <path d="M0 0 H336 L326 58 L282 104 L230 146 L168 182 L104 214 L0 246 Z" fill="#DC2626" opacity="0.08" />
                </g>
                <g filter="url(#map-soft)" style={{ opacity: layer === 'gas' ? 1 : 0, transition: 'opacity 300ms' }} aria-hidden="true">
                  <ellipse cx="520" cy="208" rx="98" ry="84" fill="#D97706" opacity="0.2" />
                  <ellipse cx="612" cy="330" rx="56" ry="44" fill="#D97706" opacity="0.12" />
                </g>
                <g filter="url(#map-soft)" style={{ opacity: layer === 'flood' ? 1 : 0, transition: 'opacity 300ms' }} aria-hidden="true">
                  <path
                    d="M760 176 C672 196 632 238 610 282 C588 326 552 366 500 400"
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="58"
                    opacity="0.18"
                  />
                  <ellipse cx="612" cy="330" rx="104" ry="72" fill="#2563EB" opacity="0.12" />
                </g>

                <text x="96" y="52" fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#94A3B8" letterSpacing="0.12em">
                  HILLSIDE SLOPE
                </text>
                <text x="690" y="286" fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#94A3B8" letterSpacing="0.12em" textAnchor="end">
                  RIVERBANK RD
                </text>
                <text x="30" y="368" fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#94A3B8" letterSpacing="0.12em">
                  WEAVER COLONY
                </text>
                <text x="548" y="62" fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#94A3B8" letterSpacing="0.12em">
                  KAIRANGALA GP
                </text>

                {RISK_NODES.map((risk) => {
                  const node = INITIAL_NODES.find((item) => item.id === risk.id)
                  const ordinal = Number(risk.id.slice(-2))
                  const score = layer === 'none' ? null : risk[layer]
                  const color = score == null ? '#475569' : scoreColor(score)
                  const selected = risk.id === selectedId
                  return (
                    <g
                      key={risk.id}
                      onClick={() => setSelectedId(risk.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelectedId(risk.id)
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${node.id}, ${node.name}${score != null ? `, ${layer} risk ${score}` : ''}`}
                      className="cursor-pointer focus:outline-none"
                    >
                      {selected && (
                        <circle cx={risk.x} cy={risk.y} r="17" fill="none" stroke="#0B0F14" strokeWidth="1.2" strokeDasharray="2 3" />
                      )}
                      <circle cx={risk.x} cy={risk.y} r="10" fill="#FFFFFF" stroke={color} strokeWidth={selected ? 3 : 2.2} />
                      <text
                        x={risk.x}
                        y={risk.y + 2.6}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono Variable, monospace"
                        fontSize="7"
                        fontWeight="700"
                        fill={color}
                      >
                        {ordinal}
                      </text>
                      <text
                        x={risk.x}
                        y={risk.y + 21}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono Variable, monospace"
                        fontSize="6.5"
                        fill="#64748B"
                        stroke="#FBFCFD"
                        strokeWidth="2.4"
                        paintOrder="stroke"
                      >
                        {node.id}
                      </text>
                      {score != null && (
                        <text
                          x={risk.x + 14}
                          y={risk.y - 9}
                          fontFamily="JetBrains Mono Variable, monospace"
                          fontSize="7.5"
                          fontWeight="700"
                          fill={color}
                          stroke="#FBFCFD"
                          strokeWidth="2.4"
                          paintOrder="stroke"
                        >
                          {score}
                        </text>
                      )}
                    </g>
                  )
                })}
              </g>

              <rect x="0.5" y="0.5" width="759" height="399" rx="6" fill="none" stroke="#E2E8F0" />
              <text x="14" y="388" fontFamily="JetBrains Mono Variable, monospace" fontSize="6.5" fill="#94A3B8" letterSpacing="0.08em">
                ILLUSTRATIVE PILOT HAZARD INDEX · NOT A STATUTORY MAP
              </text>
            </svg>

            <div className="pointer-events-none absolute right-3 top-2 rounded border border-slate-200 bg-white/90 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink-400">
              {activeLayer ? activeLayer.label : 'no layer'} · {activeLayer ? 'exposure 0–100' : 'locate nodes'}
            </div>
          </div>

          <div className="flex flex-wrap gap-1 border-t border-slate-200 px-3 py-2">
            {RISK_NODES.map((risk) => {
              const node = INITIAL_NODES.find((item) => item.id === risk.id)
              return (
                <button
                  key={risk.id}
                  type="button"
                  onClick={() => setSelectedId(risk.id)}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                    risk.id === selectedId
                      ? 'border-ink-900 bg-ink-900 text-white'
                      : 'border-slate-200 bg-white text-ink-500 hover:border-slate-300'
                  }`}
                  title={node.name}
                >
                  {risk.id}
                </button>
              )
            })}
            <span className="ml-auto flex items-center gap-1 font-mono text-[8px] uppercase tracking-wide text-ink-300">
              <MapPin className="h-2.5 w-2.5" /> 6 nodes · 300 m
            </span>
          </div>
        </div>

        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-3.5 shadow-panel">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">Selected exposure</p>
            <span className="rounded border border-slate-200 bg-canvas-sunken px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wide text-ink-400">
              {layer === 'none' ? 'base' : activeLayer.label}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-[10px] font-semibold text-ink-400">{selectedRisk.id}</p>
          <h3 className="mt-0.5 font-display text-[15px] font-bold leading-snug text-ink-900">{selectedNode.name}</h3>

          <div className="mt-3 flex items-end gap-2">
            <p className="font-display text-4xl font-extrabold leading-none tracking-tight" style={{ color: scoreColor(composite) }}>
              {composite}
            </p>
            <div className="pb-1">
              <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-ink-400">Composite</p>
              <p className="font-mono text-[9px] text-ink-600">{composite >= 70 ? 'HIGH EXPOSURE' : composite >= 45 ? 'ELEVATED' : 'MANAGED'}</p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <RiskBar label="Landslide" value={selectedRisk.landslide} active={layer === 'landslide'} />
            <RiskBar label="Gas / fire" value={selectedRisk.gas} active={layer === 'gas'} />
            <RiskBar label="Flash flood" value={selectedRisk.flood} active={layer === 'flood'} />
          </div>

          <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-ink-500">{selectedRisk.note}</p>

          <div className="mt-2.5 space-y-1 rounded border border-slate-200 bg-canvas-sunken px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.04em] text-ink-400">
            <p className="flex items-center justify-between gap-2">
              <span>Occupants</span>
              <span className="text-right normal-case tracking-normal text-ink-700">{selectedNode.occupants}</span>
            </p>
            <p className="flex items-center justify-between gap-2">
              <span>Mesh RSSI</span>
              <span className="text-ink-700">{selectedNode.baseRssi} dBm</span>
            </p>
            <p className="flex items-center justify-between gap-2">
              <span>Evacuation role</span>
              <span className="text-ink-700">{selectedNode.id === 'NODE-04' ? 'SHELTER' : 'SENTINEL'}</span>
            </p>
          </div>

          <p className="mt-auto pt-3 font-mono text-[8px] uppercase leading-relaxed tracking-[0.05em] text-ink-300">
            Exposure indices are illustrative Phase-1 pilot estimates, not statutory hazard maps.
          </p>
        </div>
      </div>
    </Section>
  )
}
