import { Activity, AudioLines, Flame, Gauge, Mic2 } from 'lucide-react'
import { ACOUSTIC_NOISE, ACOUSTIC_VICTIM, GAS_CRITICAL, GAS_MAX, GAS_WARN, SEISMIC_CALM, SEISMIC_TAP } from '../../lib/data'
import { useT } from '../../lib/settings'
import { gasPercent, gasState, nodeStatus } from '../../lib/sim'

function CardShell({ icon: Icon, title, badge, tone = 'telemetry', children, footer }) {
  const toneIcon =
    tone === 'safe' ? 'text-safe' : tone === 'warn' ? 'text-warn' : tone === 'critical' ? 'text-critical' : 'text-telemetry'
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 ${toneIcon}`} />
          <p className="eyebrow !text-[9px] !tracking-[0.12em]">{title}</p>
        </div>
        {badge}
      </div>
      <div className="mt-2.5">{children}</div>
      <div className="mt-2.5 border-t border-slate-100 pt-1.5 font-mono text-[9px] uppercase tracking-[0.05em] text-ink-400">{footer}</div>
    </div>
  )
}

export default function TelemetryStrip({ node, tick }) {
  const t = useT()
  if (!node || !node.telemetry) return null
  const status = nodeStatus(node)
  const telemetry = node.telemetry
  const victim = telemetry.acoustic.victim
  const noise = telemetry.acoustic.noise
  const acousticDb = telemetry.acoustic.db + Math.round(Math.sin(tick / 2.7) * 1.6)
  const gas = Math.round(telemetry.gas)
  const gasMeta = gasState(gas)
  const gasPct = gasPercent(gas)
  const tilt = telemetry.seismic.tilt
  const tap = telemetry.seismic.tap

  return (
    <div className="panel overflow-hidden">
      <div className="panel-head !py-2.5">
        <div className="flex items-center gap-2">
          <p className="eyebrow">{t('telemetry.eyebrow')}</p>
          <span className="hidden font-mono text-[9px] uppercase tracking-[0.1em] text-ink-300 sm:inline">EDGE IMPULSE TINYML · ON-DEVICE</span>
        </div>
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wide text-ink-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-telemetry" />
          {node.id} · {(30 + (tick % 4)).toString().padStart(2, '0')} Hz
        </span>
      </div>

      <div className="grid gap-2 p-2.5 md:grid-cols-3">
        <CardShell
          icon={AudioLines}
          title={t('telemetry.acoustic')}
          tone={victim > 0.5 ? 'critical' : 'telemetry'}
          badge={<span className="rounded border border-slate-200 bg-canvas-sunken px-1.5 py-0.5 font-mono text-[8px] tracking-wide text-ink-400">INT8 · 24 KB</span>}
          footer={`INMP441 · 16 kHz · peak ${acousticDb} dB`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-[11px] font-semibold leading-tight ${victim > 0.5 ? 'text-critical-deep' : 'text-ink-700'}`}>{ACOUSTIC_VICTIM}</p>
            <span className="shrink-0 font-mono text-lg font-semibold leading-none text-ink-900 num">{Math.round(victim * 100)}%</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${victim > 0.5 ? 'bg-critical' : 'bg-telemetry'}`}
              style={{ width: `${victim * 100}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-ink-400">{ACOUSTIC_NOISE}</span>
            <span className="font-mono text-[10px] text-ink-500 num">{Math.round(noise * 100)}%</span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-slate-400 transition-[width] duration-500" style={{ width: `${noise * 100}%` }} />
          </div>
        </CardShell>

        <CardShell
          icon={Activity}
          title={t('telemetry.seismic')}
          tone={tap || tilt > 28 ? 'critical' : 'telemetry'}
          badge={
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[8px] tracking-wide ${
                tap ? 'border-critical-ring bg-critical-soft text-critical-deep' : 'border-slate-200 bg-canvas-sunken text-ink-400'
              }`}
            >
              {tap ? t('telemetry.tap') : t('telemetry.stable')}
            </span>
          }
          footer={`MPU6050 · AXIS Δ ${(0.02 + tilt / 900).toFixed(3)} g · 200 Hz`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl font-semibold leading-none text-ink-900 num">
              {tilt.toFixed(1)}
              <span className="ml-0.5 text-xs font-normal text-ink-400">°</span>
            </p>
            <span className={`max-w-[120px] text-right text-[10px] font-medium leading-tight ${tap ? 'text-critical-deep' : 'text-ink-500'}`}>
              {tap || tilt > 28 ? SEISMIC_TAP : SEISMIC_CALM}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${tilt > 28 ? 'bg-critical' : 'bg-telemetry'}`}
              style={{ width: `${Math.min(100, (tilt / 45) * 100)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-wide text-ink-400">
            <span>{t('telemetry.tilt')}</span>
            <span className={tilt > 28 ? 'text-critical-deep' : ''}>CONF {Math.round((telemetry.seismic.conf + 0.02 * Math.sin(tick)) * 100)}%</span>
          </div>
        </CardShell>

        <CardShell
          icon={Flame}
          title={t('telemetry.gas')}
          tone={gasMeta.tone}
          badge={
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[8px] tracking-wide ${
                gasMeta.tone === 'critical'
                  ? 'border-critical-ring bg-critical-soft text-critical-deep'
                  : gasMeta.tone === 'warn'
                    ? 'border-warn-ring bg-warn-soft text-warn-deep'
                    : 'border-safe-ring bg-safe-soft text-safe-deep'
              }`}
            >
              {gasMeta.label}
            </span>
          }
          footer="MQ-2 · Rs ≈ 6.5 kΩ · 24 h warm-up"
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl font-semibold leading-none text-ink-900 num">
              {gas}
              <span className="ml-1 text-[10px] font-normal uppercase text-ink-400">ppm</span>
            </p>
            <span className={`flex items-center gap-1 font-mono text-[10px] ${gasMeta.tone === 'critical' ? 'text-critical-deep' : gasMeta.tone === 'warn' ? 'text-warn-deep' : 'text-safe-deep'}`}>
              <Gauge className="h-3 w-3" />
              {gasPct.toFixed(0)}%
            </span>
          </div>
          <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${gasMeta.tone === 'critical' ? 'bg-critical' : gasMeta.tone === 'warn' ? 'bg-warn' : 'bg-safe'}`}
              style={{ width: `${Math.max(3, gasPct)}%` }}
            />
            <span className="absolute inset-y-0 w-px bg-white/80" style={{ left: `${(GAS_WARN / GAS_MAX) * 100}%` }} />
            <span className="absolute inset-y-0 w-px bg-white/80" style={{ left: `${(GAS_CRITICAL / GAS_MAX) * 100}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-wide text-ink-400">
            <span>{t('telemetry.warn')} {GAS_WARN} ppm</span>
            <span>{t('telemetry.crit')} {GAS_CRITICAL} ppm</span>
          </div>
        </CardShell>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-canvas-sunken px-3 py-1.5">
        <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">
          <Mic2 className="h-3 w-3" />
          {t('telemetry.discarded', { status: status.full })}
        </p>
        <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">{t('telemetry.window')}</p>
      </div>
    </div>
  )
}
