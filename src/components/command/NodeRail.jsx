import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BatteryMedium,
  CheckCircle2,
  Filter,
  Flame,
  Lock,
  Megaphone,
  Radio,
  Search,
  ShieldAlert,
} from 'lucide-react'
import { useT } from '../../lib/settings'
import { imuState, micState, nodeStatus } from '../../lib/sim'

export default function NodeRail({ nodes, selectedId, onSelect, rssiFor, deptId }) {
  const t = useT()
  const [filter, setFilter] = useState('ALL') // 'ALL' | 'CRITICAL' | 'GAS' | 'SAFE'
  const [search, setSearch] = useState('')

  const online = nodes.filter((node) => node.battery > 10).length
  const alerted = nodes.reduce((sum, node) => sum + (node.alerted ? 1 : 0), 0)

  const filteredNodes = useMemo(() => {
    return nodes.filter((node) => {
      // Status filter
      if (filter === 'CRITICAL') {
        const isCrit = node.hazard === 'collapse' || node.sensor_status === 'COLLAPSE_ALERT' || node.sensor_status === 'CITIZEN_SOS'
        if (!isCrit) return false
      } else if (filter === 'GAS') {
        const isGas = node.hazard === 'gas' || node.sensor_status === 'GAS_ALERT'
        if (!isGas) return false
      } else if (filter === 'SAFE') {
        const isSafe = (node.hazard === 'none' || !node.hazard) && (!node.sensor_status || node.sensor_status === 'SAFE')
        if (!isSafe) return false
      }

      // Search filter
      if (search.trim()) {
        const s = search.toLowerCase()
        const matchId = (node.id || '').toLowerCase().includes(s)
        const matchHouseId = (node.house_id || '').toLowerCase().includes(s)
        const matchName = (node.name || node.head_of_household || '').toLowerCase().includes(s)
        const matchLandmark = (node.landmark || node.address_landmark || '').toLowerCase().includes(s)
        const matchPhone = (node.phone_number || '').toLowerCase().includes(s)
        if (!matchId && !matchHouseId && !matchName && !matchLandmark && !matchPhone) return false
      }

      return true
    })
  }, [nodes, filter, search])

  return (
    <div className="panel overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-4 pb-2.5 pt-3.5 border-b border-slate-100">
        <div>
          <p className="eyebrow">{deptId ? `STATION SCOPE: ${deptId}` : t('rail.eyebrow')}</p>
          <h2 className="mt-0.5 font-display text-sm font-bold tracking-tight text-ink-900">
            Covered Houses &amp; Nodes ({nodes.length})
          </h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-safe-ring bg-safe-soft px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wide text-safe-deep">
          <span className="h-1.5 w-1.5 rounded-full bg-safe" />
          {t('rail.online', { online, total: nodes.length })}
        </span>
      </div>

      {/* Filter Tabs & Search Box */}
      <div className="p-3 border-b border-slate-100 bg-slate-50/70 space-y-2">
        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-300" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search covered houses..."
            className="w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-2 text-[11px] text-ink-800 placeholder:text-ink-400 focus:border-telemetry focus:outline-none"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1 text-[10px] font-mono">
          {[
            { id: 'ALL', label: `All (${nodes.length})` },
            { id: 'CRITICAL', label: 'Critical/SOS', tone: 'text-critical-deep' },
            { id: 'GAS', label: 'Gas Warning', tone: 'text-warn-deep' },
            { id: 'SAFE', label: 'Safe', tone: 'text-safe-deep' },
          ].map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                  active
                    ? 'bg-ink-900 text-white'
                    : 'bg-white border border-slate-200 text-ink-600 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Node Cards List */}
      <div className="scroll-thin grid gap-2 overflow-y-auto px-3 py-3 sm:grid-cols-2 xl:max-h-[calc(100vh-19rem)] xl:grid-cols-1">
        {filteredNodes.length === 0 ? (
          <p className="py-6 text-center text-[11px] font-mono text-ink-400">
            No houses matching current filter.
          </p>
        ) : (
          filteredNodes.map((node) => {
            const status = nodeStatus(node)
            const selected = node.id === selectedId
            const critical = status.key === 'collapse' || node.sensor_status === 'CITIZEN_SOS'

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onSelect(node.id)}
                aria-pressed={selected}
                className={`w-full rounded-xl border p-2.5 text-left transition-all duration-150 ${
                  selected
                    ? 'border-telemetry bg-white shadow-lift ring-1 ring-telemetry/25'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-soft'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-tight text-ink-500">
                    {node.id}
                    {node.house_id && <span className="text-[9px] text-ink-400">({node.house_id})</span>}
                    {node.alerted && <Megaphone className="h-3 w-3 text-warn" aria-label="Alert broadcast received" />}
                    {node.locked && <Lock className="h-3 w-3 text-safe" aria-label="Rescue LED active" />}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wide ${status.badge}`}
                  >
                    <span
                      className={`h-1 w-1 rounded-full ${critical ? 'animate-pulse' : ''}`}
                      style={{ backgroundColor: status.hex }}
                    />
                    {node.sensor_status || status.label}
                  </span>
                </div>

                <p className="mt-1 truncate text-[12.5px] font-semibold leading-snug text-ink-900">
                  {node.name || node.head_of_household}
                </p>

                {node.vulnerability && (
                  <p className="mt-0.5 truncate text-[10.5px] text-amber-800">
                    {node.vulnerability}
                  </p>
                )}

                <div className="mt-1.5 flex items-center gap-2.5 font-mono text-[9.5px] text-ink-400">
                  <span className="flex items-center gap-1">
                    <Radio className="h-3 w-3 text-ink-300" />
                    {rssiFor(node)} dBm
                  </span>
                  <span className="flex items-center gap-1">
                    <BatteryMedium className="h-3 w-3 text-ink-300" />
                    {node.battery}%
                  </span>
                  <span className="ml-auto">{node.distance} m</span>
                </div>

                <p className="mt-1 truncate font-mono text-[8.5px] uppercase tracking-[0.02em] text-ink-300">
                  {imuState(node.telemetry)} · {micState(node.telemetry)}
                </p>
              </button>
            )
          })
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-canvas-sunken px-3 py-2 font-mono text-[9px] uppercase tracking-[0.06em] text-ink-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-safe" />
          Scoped to Station Coverage
        </span>
        <span>{t('rail.alerted', { count: alerted })}</span>
      </div>
    </div>
  )
}
