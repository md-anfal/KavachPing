import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Building2,
  ChevronDown,
  Database,
  Flame,
  Loader2,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { SECTOR } from '../../lib/data'
import { fmtClock } from '../../lib/sim'
import { useT } from '../../lib/settings'

function DemoMenu({ onTriggerCollapse, onTriggerGas, onReset }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const run = (action) => () => {
    action()
    setOpen(false)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-ink-700 hover:border-slate-300"
      >
        <Activity className="h-3.5 w-3.5 text-critical" />
        <span>{t('header.demo')}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-[17rem] rounded-xl border border-slate-200 bg-white p-1 shadow-lift"
        >
          <button
            type="button"
            role="menuitem"
            onClick={run(onTriggerCollapse)}
            className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] leading-snug text-ink-700 transition-colors hover:bg-critical-soft hover:text-critical-deep"
          >
            <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-critical" />
            {t('header.triggerCollapse')}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={run(onTriggerGas)}
            className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] leading-snug text-ink-700 transition-colors hover:bg-warn-soft hover:text-warn-deep"
          >
            <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
            {t('header.triggerGas')}
          </button>
          <div className="my-1 h-px bg-slate-100" />
          <button
            type="button"
            role="menuitem"
            onClick={run(onReset)}
            className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] leading-snug text-ink-600 transition-colors hover:bg-canvas-sunken"
          >
            <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
            {t('header.resetSafe')}
          </button>
        </div>
      )}
    </div>
  )
}

function LinkState({ mode, onModeChange, linkState, onRetry }) {
  const t = useT()
  const copy = {
    sim: { text: t('link.sim'), tone: 'text-ink-500', dot: 'bg-safe' },
    connecting: { text: t('link.connecting'), tone: 'text-telemetry-deep', dot: 'bg-telemetry animate-pulse' },
    connected: { text: t('link.connected'), tone: 'text-safe-deep', dot: 'bg-safe animate-pulse' },
    offline: { text: t('link.offline'), tone: 'text-critical-deep', dot: 'bg-critical' },
    error: { text: t('link.error'), tone: 'text-critical-deep', dot: 'bg-critical' },
  }
  const meta = copy[linkState] ?? copy.sim

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-1">
      <div className="flex rounded-md bg-canvas-sunken p-0.5 text-[10px] font-mono">
        <button
          type="button"
          onClick={() => onModeChange('sim')}
          className={`rounded px-2 py-1 font-semibold transition-colors ${
            mode === 'sim' ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-800'
          }`}
        >
          {t('link.simMode')}
        </button>
        <button
          type="button"
          onClick={() => onModeChange('live')}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold transition-colors ${
            mode === 'live' ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-800'
          }`}
        >
          <Wifi className="h-2.5 w-2.5" />
          {t('link.liveEsp')}
        </button>
      </div>

      <div className="flex items-center gap-1.5 px-2 font-mono text-[10px]">
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
        <span className={`font-semibold uppercase tracking-wide ${meta.tone}`}>{meta.text}</span>
      </div>

      {mode === 'live' && (linkState === 'offline' || linkState === 'error') && (
        <button
          type="button"
          onClick={onRetry}
          title={t('link.retry')}
          className="btn btn-ghost h-6 w-6 p-0 text-ink-500 hover:text-ink-900"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      )}
    </div>
  )
}

export default function MissionHeader({
  nodes,
  mode,
  onModeChange,
  linkState,
  onRetryLink,
  onTriggerCollapse,
  onTriggerGas,
  onReset,
  onOpenSettings,
  onOpenDbInspector,
  session,
}) {
  const t = useT()
  const [clock, setClock] = useState(() => fmtClock())

  useEffect(() => {
    const id = setInterval(() => setClock(fmtClock()), 1000)
    return () => clearInterval(id)
  }, [])

  const online = nodes.filter((node) => node.battery > 10).length
  const total = nodes.length

  const deptName = session?.dept_name || 'Mangaluru / Kairangala Fire Station'
  const deptId = session?.dept_id || 'FD-SEC-04'
  const coverageZone = session?.coverage_zone || 'Sector 04 - Hillside & Coastal Ward'

  return (
    <div className="panel mb-3 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 shadow-sm text-critical">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-critical-soft px-2 py-0.5 font-mono text-[9px] font-bold text-critical-deep uppercase tracking-wider">
                {deptId}
              </span>
              <h1 className="font-display text-[16px] font-extrabold tracking-tight text-ink-900 sm:text-[18px]">
                {deptName}
              </h1>
            </div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-ink-400 mt-0.5">
              Coverage: <strong className="text-ink-700">{coverageZone}</strong> · Local Mesh Gateway
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenDbInspector && (
            <button
              type="button"
              onClick={onOpenDbInspector}
              className="inline-flex items-center gap-1.5 rounded-lg border border-telemetry bg-telemetry-soft px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-telemetry-deep shadow-xs hover:bg-blue-100 transition-colors"
            >
              <Database className="h-3.5 w-3.5" />
              Stored DB Records
            </button>
          )}

          <LinkState mode={mode} onModeChange={onModeChange} linkState={linkState} onRetry={onRetryLink} />

          <DemoMenu onTriggerCollapse={onTriggerCollapse} onTriggerGas={onTriggerGas} onReset={onReset} />

          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-canvas-sunken px-2.5 py-1.5 font-mono text-[10px] text-ink-600 sm:flex">
            <span>UTC+5:30</span>
            <span className="font-semibold text-ink-900 num">{clock}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2 text-[10px] font-mono text-ink-500 sm:px-5 border-t border-slate-100">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-safe animate-pulse" />
          <span>ESP-NOW 2.4GHz Zero-Network Mesh: <strong>{online}/{total} Covered Nodes Active</strong></span>
        </span>
        <span className="text-ink-400">
          Strict Station Isolation · Managing {total} Registered Citizens in {coverageZone.split('-')[0]}
        </span>
      </div>
    </div>
  )
}
