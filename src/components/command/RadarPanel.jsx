import { Crosshair, Footprints, RadioTower, Volume2, VolumeX } from 'lucide-react'
import { SECTOR } from '../../lib/data'
import { useT } from '../../lib/settings'
import { clamp, nodeStatus, pingInterval, signalPercent, signalQuality } from '../../lib/sim'

const C = 200
const RADIUS = 166
const MAX_RANGE = 300

function polar(node) {
  if (!node) return { x: C, y: C, r: 0 }
  const rad = ((node.angle ?? 0) * Math.PI) / 180
  const r = Math.min(RADIUS - 10, Math.max(12, ((node.distance ?? 0) / MAX_RANGE) * RADIUS))
  return { x: C + r * Math.sin(rad), y: C - r * Math.cos(rad), r }
}

function Bracket({ x, y, color }) {
  const s = 15
  const l = 5
  return (
    <g stroke={color} strokeWidth="1.4" fill="none" opacity="0.9">
      <path d={`M${x - s} ${y - s + l} V${y - s} H${x - s + l}`} />
      <path d={`M${x + s - l} ${y - s} H${x + s} V${y - s + l}`} />
      <path d={`M${x + s} ${y + s - l} V${y + s} H${x + s - l}`} />
      <path d={`M${x - s + l} ${y + s} H${x - s} V${y + s - l}`} />
    </g>
  )
}

export default function RadarPanel({
  nodes,
  selectedId,
  onSelect,
  activeNode,
  rescuerDistance,
  onRescuerDistance,
  liveRssi,
  incidentActive,
  audioOn,
  onToggleAudio,
}) {
  const t = useT()
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes[0] ?? null
  const target = activeNode ?? selected
  const targetPos = polar(target)
  const quality = signalQuality(liveRssi)
  const pct = signalPercent(liveRssi)
  const targetDist = target?.distance ?? 100
  const rangeFactor = incidentActive && target ? clamp((targetDist - rescuerDistance) / Math.max(targetDist, 1), 0, 1) : 1
  const rescuer = {
    x: C + (targetPos.x - C) * rangeFactor,
    y: C + (targetPos.y - C) * rangeFactor,
  }
  const showRescuer = incidentActive && rangeFactor > 0.03

  return (
    <div className="panel overflow-hidden">
      <div className="panel-head">
        <div>
          <p className="eyebrow">{t('radar.eyebrow')}</p>
          <h2 className="mt-0.5 font-display text-sm font-bold tracking-tight text-ink-900">{t('radar.title')}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="hidden items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-ink-500 sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-critical" /> {t('radar.live')}
          </span>
          <span className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[9px] uppercase tracking-wide text-ink-500">
            2.4 GHz · CH 6
          </span>
        </div>
      </div>

      <div className="relative bg-[#FBFCFE] p-2 sm:p-3">
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.1em] text-ink-400">
          <div>
            <p className="text-ink-500">{t('radar.sector')}</p>
            <p>{t('radar.origin')}</p>
            <p>{t('radar.range')}</p>
          </div>
          <div className="text-right">
            <p className="text-ink-500">{t('radar.scan')}</p>
            <p>{t('radar.peers')}</p>
            <p className={incidentActive ? 'text-critical-deep' : 'text-safe-deep'}>
              {incidentActive ? t('radar.incident', { id: target.id }) : t('radar.noIncident')}
            </p>
          </div>
        </div>

        <svg viewBox="0 0 400 400" className="mx-auto block h-auto w-full max-w-[520px]" role="img" aria-label="Sector radar with six sentinel nodes and the rescue receiver">
          <defs>
            <radialGradient id="radar-bg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="72%" stopColor="#F4F8FF" />
              <stop offset="100%" stopColor="#EEF3FA" />
            </radialGradient>
            <linearGradient id="radar-sweep" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.22" />
            </linearGradient>
            <pattern id="radar-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.7" fill="#CBD5E1" opacity="0.55" />
            </pattern>
            <clipPath id="radar-clip">
              <circle cx={C} cy={C} r={RADIUS} />
            </clipPath>
          </defs>

          <rect x="0" y="0" width="400" height="400" fill="url(#radar-bg)" />
          <rect x="0" y="0" width="400" height="400" fill="url(#radar-dots)" opacity="0.6" />

          <circle cx={C} cy={C} r={RADIUS} fill="none" stroke="#CBD5E1" strokeWidth="1.2" />

          {[50, 100, 150, 200, 250, 300].map((range) => {
            const r = (range / MAX_RANGE) * RADIUS
            const major = range === 50 || range === 150 || range === 300
            return (
              <circle
                key={range}
                cx={C}
                cy={C}
                r={r}
                fill="none"
                stroke={major ? '#94A3B8' : '#DDE5EF'}
                strokeWidth={major ? 1 : 0.8}
                strokeDasharray={major ? 'none' : '2 4'}
                opacity={major ? 0.8 : 0.9}
              />
            )
          })}

          {Array.from({ length: 24 }).map((_, index) => {
            const angle = (index * 15 * Math.PI) / 180
            const isMajor = index % 2 === 0
            const inner = RADIUS - (isMajor ? 9 : 5)
            const outer = RADIUS
            return (
              <line
                key={index}
                x1={C + inner * Math.sin(angle)}
                y1={C - inner * Math.cos(angle)}
                x2={C + outer * Math.sin(angle)}
                y2={C - outer * Math.cos(angle)}
                stroke="#94A3B8"
                strokeWidth={isMajor ? 1.2 : 0.8}
                opacity="0.65"
              />
            )
          })}

          {[0, 90, 180, 270].map((angle) => {
            const rad = (angle * Math.PI) / 180
            return (
              <line
                key={angle}
                x1={C}
                y1={C}
                x2={C + RADIUS * Math.sin(rad)}
                y2={C - RADIUS * Math.cos(rad)}
                stroke="#E2E8F0"
                strokeWidth="0.9"
                strokeDasharray="3 5"
              />
            )
          })}

          {[
            { range: 50, label: '50 m' },
            { range: 150, label: '150 m' },
            { range: 300, label: '300 m' },
          ].map(({ range, label }) => {
            const r = (range / MAX_RANGE) * RADIUS
            return (
              <g key={label}>
                <line x1={C + 2} y1={C - r} x2={C + (range === 300 ? 18 : 10)} y2={C - r} stroke="#0B0F14" strokeWidth="1" opacity="0.35" />
                <text x={C + 22} y={C - r + 2.5} fontFamily="JetBrains Mono Variable, monospace" fontSize="7" fill="#6B7280">
                  {label}
                </text>
              </g>
            )
          })}

          <g clipPath="url(#radar-clip)">
            <g className="animate-sweep" style={{ transformOrigin: `${C}px ${C}px` }}>
              <path d={`M${C} ${C} L${C} ${C - RADIUS} A${RADIUS} ${RADIUS} 0 0 1 ${C + RADIUS * Math.sin(Math.PI / 6)} ${C - RADIUS * Math.cos(Math.PI / 6)} Z`} fill="url(#radar-sweep)" />
              <line x1={C} y1={C} x2={C} y2={C - RADIUS} stroke="#2563EB" strokeWidth="1.4" opacity="0.7" />
              <circle cx={C} cy={C} r={RADIUS - 1} fill="none" stroke="#2563EB" strokeWidth="0.8" opacity="0.18" />
            </g>
          </g>

          {incidentActive && (
            <g>
              <line
                x1={rescuer.x}
                y1={rescuer.y}
                x2={targetPos.x}
                y2={targetPos.y}
                stroke={quality.tone === 'critical' ? '#DC2626' : quality.tone === 'warn' ? '#D97706' : '#2563EB'}
                strokeWidth="1.3"
                strokeDasharray="4 3"
                className="animate-dash"
                opacity="0.85"
              />
              <circle cx={(rescuer.x + targetPos.x) / 2} cy={(rescuer.y + targetPos.y) / 2} r="2.5" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1" />
            </g>
          )}

          {nodes.map((node) => {
            const status = nodeStatus(node)
            const { x, y } = polar(node)
            const isSelected = node.id === selectedId
            const pulsing = status.key !== 'safe'
            return (
              <g key={node.id}>
                {(pulsing || isSelected) && (
                  <circle
                    cx={x}
                    cy={y}
                    r={9}
                    fill="none"
                    stroke={status.hex}
                    strokeWidth="1.4"
                    className={status.key === 'collapse' ? 'pulse-ring-fast' : 'pulse-ring'}
                  />
                )}
                {isSelected && <Bracket x={x} y={y} color="#2563EB" />}
                <circle
                  cx={x}
                  cy={y}
                  r="15"
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() => onSelect(node.id)}
                  role="button"
                  tabIndex={-1}
                  aria-label={`Select ${node.name}`}
                />
                <circle cx={x} cy={y} r={isSelected ? 7 : 5.8} fill="#FFFFFF" stroke={status.hex} strokeWidth={isSelected ? 2.6 : 2} pointerEvents="none" />
                <circle cx={x} cy={y} r="2.4" fill={status.hex} pointerEvents="none" />
                <text
                  x={x + 10}
                  y={y - 7}
                  fontFamily="JetBrains Mono Variable, monospace"
                  fontSize="7.5"
                  fontWeight="600"
                  fill={isSelected ? '#1E40AF' : '#4B5563'}
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {node.id.replace('NODE-', 'N-')}
                </text>
                {isSelected && (
                  <text
                    x={x + 10}
                    y={y + 12}
                    fontFamily="JetBrains Mono Variable, monospace"
                    fontSize="7"
                    fill="#1E40AF"
                    stroke="#FFFFFF"
                    strokeWidth="2.4"
                    paintOrder="stroke"
                    pointerEvents="none"
                  >
                    {node.distance} m
                  </text>
                )}
              </g>
            )
          })}

          {showRescuer && (
            <g>
              <rect x={rescuer.x - 6} y={rescuer.y - 6} width="12" height="12" rx="2.5" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.6" />
              <path
                d={`M${rescuer.x - 2.5} ${rescuer.y - 2} h5 v2 h-5 z M${rescuer.x - 2.5} ${rescuer.y + 1.5} h3 v2 h-3 z`}
                fill="#2563EB"
              />
              <text
                x={rescuer.x + 10}
                y={rescuer.y + 10}
                fontFamily="JetBrains Mono Variable, monospace"
                fontSize="7"
                fontWeight="700"
                fill="#1E40AF"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                paintOrder="stroke"
              >
                {t('radar.rescuerTag')}
              </text>
            </g>
          )}

          <g pointerEvents="none">
            <circle cx={C} cy={C} r="13" fill="#FFFFFF" stroke="#0B0F14" strokeWidth="1" opacity="0.9" />
            <rect x={C - 5} y={C - 5} width="10" height="10" rx="2" fill="#0B0F14" />
            <circle cx={C} cy={C} r="2" fill="#FFFFFF" />
            <text
              x={C}
              y={C + 26}
              textAnchor="middle"
              fontFamily="JetBrains Mono Variable, monospace"
              fontSize="7"
              fill="#374151"
              letterSpacing="0.08em"
            >
              {t('radar.fireRx')}
            </text>
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-400">
          <span className="flex items-center gap-1.5">
            <Crosshair className="h-3 w-3 text-ink-300" />
            {t('radar.ranging')}
          </span>
          <span className="flex items-center gap-1.5">
            <RadioTower className="h-3 w-3 text-ink-300" />
            {SECTOR.gateway.replace('ws://', '')}
          </span>
        </div>
      </div>

      <div className="border-t border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <Footprints className="h-3 w-3" /> {t('radar.rescuer')}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-ink-400">
              {incidentActive
                ? t('radar.closing', { id: target.id, name: target.name.split(',')[0] })
                : t('radar.awaiting')}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleAudio}
            className={`btn px-2 py-1.5 text-[10px] ${audioOn ? 'border-safe bg-safe-soft text-safe-deep' : 'btn-ghost text-ink-500'}`}
            aria-pressed={audioOn}
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {audioOn ? t('radar.audioOn') : t('radar.audioOff')}
          </button>
        </div>

        <div className="mt-2.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-ink-900 num">
                {incidentActive ? rescuerDistance : '—'} <span className="text-[10px] font-normal text-ink-400">{t('radar.fromVictim')}</span>
              </span>
              <span className={`font-mono text-[10px] font-semibold ${quality.text}`}>
                {quality.label} · {Math.round(pct)}%
              </span>
            </div>
            <input
              type="range"
              min="2"
              max="200"
              step="1"
              value={rescuerDistance}
              disabled={!incidentActive}
              onChange={(event) => onRescuerDistance(Number(event.target.value))}
              className="mt-2 h-6 w-full cursor-pointer accent-telemetry disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Rescuer distance from victim in metres"
            />
            <div className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-ink-400">
              <span>{t('radar.noiseFloor')}</span>
              <span>{t('radar.contact')}</span>
            </div>
            <div className="mt-2 flex gap-[2px]">
              {Array.from({ length: 32 }).map((_, index) => (
                <span
                  key={index}
                  className={`h-2 flex-1 rounded-[1px] transition-colors duration-300 ${
                    (index + 1) / 32 <= pct / 100
                      ? quality.tone === 'safe'
                        ? 'bg-safe'
                        : quality.tone === 'warn'
                          ? 'bg-warn'
                          : quality.tone === 'critical'
                            ? 'bg-critical'
                            : 'bg-telemetry'
                      : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-canvas-sunken px-3 py-2 text-right">
            <p className="stat-label">{t('radar.liveRssi')}</p>
            <p className={`font-mono text-2xl font-semibold leading-none num ${quality.text}`}>{Math.round(liveRssi)}<span className="ml-0.5 text-xs font-normal text-ink-400">dBm</span></p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">
              {t('radar.beep')} {audioOn && incidentActive ? `${pingInterval(rescuerDistance)} ms` : t('radar.off')}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
