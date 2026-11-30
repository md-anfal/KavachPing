import { ArrowRight, CloudOff, Cpu, RadioTower, ShieldCheck, Waves } from 'lucide-react'
import { SECTOR } from '../../lib/data'

const HERO_NODES = [
  { id: 'N-01', name: 'House #14 · Hillside', status: 'CRITICAL', color: '#DC2626', chip: 'border-critical-ring bg-critical-soft text-critical-deep', rssi: '-48 dBm' },
  { id: 'N-03', name: 'House #08 · Lower Valley', status: 'GAS', color: '#D97706', chip: 'border-warn-ring bg-warn-soft text-warn-deep', rssi: '-57 dBm' },
  { id: 'N-04', name: 'Community Hall', status: 'SAFE', color: '#059669', chip: 'border-safe-ring bg-safe-soft text-safe-deep', rssi: '-84 dBm' },
]

function MiniRadar() {
  return (
    <svg viewBox="0 0 240 240" className="h-auto w-full" aria-hidden="true">
      <defs>
        <radialGradient id="hero-radar-bg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EFF5FD" />
        </radialGradient>
        <linearGradient id="hero-sweep" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.3" />
        </linearGradient>
        <clipPath id="hero-clip">
          <circle cx="120" cy="120" r="102" />
        </clipPath>
      </defs>
      <rect x="0" y="0" width="240" height="240" fill="url(#hero-radar-bg)" />
      <circle cx="120" cy="120" r="102" fill="none" stroke="#CBD5E1" strokeWidth="1" />
      {[34, 68, 102].map((r) => (
        <circle key={r} cx="120" cy="120" r={r} fill="none" stroke="#D8E1EC" strokeWidth="0.8" strokeDasharray="2 4" />
      ))}
      <line x1="18" y1="120" x2="222" y2="120" stroke="#E2E8F0" strokeWidth="0.8" />
      <line x1="120" y1="18" x2="120" y2="222" stroke="#E2E8F0" strokeWidth="0.8" />
      <g clipPath="url(#hero-clip)">
        <g className="animate-sweep" style={{ transformOrigin: '120px 120px' }}>
          <path d="M120 120 L120 18 A102 102 0 0 1 171 30 Z" fill="url(#hero-sweep)" />
          <line x1="120" y1="120" x2="120" y2="18" stroke="#2563EB" strokeWidth="1.2" opacity="0.7" />
        </g>
      </g>
      {[
        { x: 84, y: 82, color: '#DC2626' },
        { x: 154, y: 70, color: '#D97706' },
        { x: 176, y: 142, color: '#059669' },
        { x: 76, y: 158, color: '#059669' },
        { x: 132, y: 176, color: '#059669' },
      ].map((dot) => (
        <g key={`${dot.x}-${dot.y}`}>
          <circle cx={dot.x} cy={dot.y} r="6" fill="none" stroke={dot.color} strokeWidth="1.2" className="pulse-ring" />
          <circle cx={dot.x} cy={dot.y} r="3.6" fill="#FFFFFF" stroke={dot.color} strokeWidth="1.8" />
        </g>
      ))}
      <circle cx="120" cy="120" r="8" fill="#0B0F14" />
      <circle cx="120" cy="120" r="2.4" fill="#FFFFFF" />
      <text x="120" y="234" textAnchor="middle" fontFamily="JetBrains Mono Variable, monospace" fontSize="6.5" fill="#94A3B8" letterSpacing="0.1em">
        FIRE STATION RX
      </text>
    </svg>
  )
}

export default function Hero({ onOpenCommand }) {
  return (
    <section className="relative overflow-hidden pt-10 sm:pt-14">
      <div className="pointer-events-none absolute inset-0 -z-10 grid-fade" aria-hidden="true" />
      <div className="grid items-center gap-10 pb-10 lg:grid-cols-[1.06fr_0.94fr] lg:gap-14 lg:pb-14">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded border border-ink-900 bg-ink-900 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-white">
              <ShieldCheck className="h-3 w-3 text-safe" />
              VTU Societal Impact Pilot
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-500">
              UN SDG 11 · Sustainable Communities
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-500">
              SECTOR 04 · KAIRANGALA
            </span>
          </div>

          <h1 className="mt-5 text-balance font-display text-[36px] font-extrabold leading-[1.03] tracking-[-0.03em] text-ink-900 sm:text-5xl lg:text-[56px]">
            When Networks Die,
            <br />
            KavachPing{' '}
            <span className="relative inline-block">
              Listens.
              <span className="absolute inset-x-0 -bottom-1 h-[5px] rounded-sm bg-critical" aria-hidden="true" />
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-ink-600 sm:text-[15px]">
            A sub-₹1,500, zero-network Edge-AI mesh for rural and coastal communities. It hears the knock under the
            rubble, feels the wall give way, smells the gas — then hands a fire team the exact house, the occupant’s
            condition and a live radio proximity fix. No tower, SIM or cloud required.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onOpenCommand} className="btn btn-cobalt px-4 py-2.5 text-[12px]">
              Open live command center
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <a href="#pipeline" className="btn btn-ghost px-4 py-2.5 text-[12px]">
              See how the mesh works
            </a>
            <span className="flex items-center gap-1.5 pl-1 font-mono text-[9px] uppercase tracking-wide text-ink-400">
              <CloudOff className="h-3 w-3 text-safe" /> 5 V · no subscription
            </span>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5 sm:grid-cols-4">
            {[
              ['₹1,390', 'two-node bill of materials'],
              ['0', 'cloud / SIM dependencies'],
              ['<10 ms', 'ESP-NOW frame latency'],
              ['300 m', 'RSSI proximity radius'],
            ].map(([value, label]) => (
              <div key={label}>
                <dd className="font-display text-xl font-extrabold tracking-tight text-ink-900">{value}</dd>
                <dt className="mt-0.5 font-mono text-[8.5px] uppercase leading-snug tracking-[0.07em] text-ink-400">{label}</dt>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <div className="absolute -inset-x-4 -top-8 bottom-4 -z-10 rounded-3xl bg-gradient-to-b from-slate-200/60 to-transparent blur-2xl" aria-hidden="true" />
          <div className="panel overflow-hidden shadow-lift">
            <div className="flex items-center justify-between gap-2 bg-ink-900 px-3.5 py-2">
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-300">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-critical opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-critical" />
                </span>
                Sector 04 · live mesh
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-slate-500">sim / demo</span>
            </div>

            <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-2.5 p-3 sm:grid-cols-[150px_minmax(0,1fr)]">
              <div className="relative rounded-md border border-slate-200 bg-[#FBFCFE] p-1">
                <MiniRadar />
                <span className="absolute bottom-1 left-1.5 font-mono text-[7px] uppercase tracking-wide text-ink-400">300 m</span>
              </div>
              <div className="min-w-0 space-y-1.5">
                {HERO_NODES.map((node) => (
                  <div key={node.id} className="rounded border border-slate-200 bg-white px-2 py-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[8.5px] font-semibold text-ink-500">{node.id}</span>
                      <span className={`rounded border px-1 py-px font-mono text-[7.5px] font-semibold tracking-wide ${node.chip}`}>{node.status}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] font-semibold leading-tight text-ink-800">{node.name}</p>
                    <p className="mt-0.5 font-mono text-[8px] text-ink-400">
                      {node.rssi} <span className="text-ink-300">|</span> INMP441 active
                    </p>
                  </div>
                ))}
                <div className="flex items-center justify-between rounded border border-dashed border-slate-200 px-2 py-1 font-mono text-[8px] text-ink-400">
                  <span>+ 3 more sentinel nodes</span>
                  <span className="text-safe-deep">6/6</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-slate-200 bg-canvas-sunken px-3 py-2">
              {[
                { icon: Waves, label: 'KNOCK', value: '94%', tone: 'text-critical' },
                { icon: Cpu, label: 'TILT', value: '31.4°', tone: 'text-warn' },
                { icon: RadioTower, label: 'GAS', value: '236 PPM', tone: 'text-telemetry' },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <p className="flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-ink-400">
                    <item.icon className={`h-2.5 w-2.5 ${item.tone}`} /> {item.label}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10.5px] font-semibold text-ink-900">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-3 py-2">
              <span className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-ink-400">
                Portal · {SECTOR.apSsid}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-critical-ring bg-critical-soft px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide text-critical-deep">
                1 critical
              </span>
            </div>
          </div>
          <p className="mt-2 text-center font-mono text-[8.5px] uppercase tracking-[0.12em] text-ink-400">
            Interactive demo · no hardware required
          </p>
        </div>
      </div>
    </section>
  )
}
