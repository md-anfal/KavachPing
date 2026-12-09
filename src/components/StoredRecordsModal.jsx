import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BellRing,
  Building2,
  CheckCircle2,
  Database,
  FileText,
  Home,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { api } from '../lib/api'

export default function StoredRecordsModal({ open, onClose, defaultTable = 'houses_citizens', deptId = null, role = 'officer' }) {
  const [activeTable, setActiveTable] = useState(defaultTable)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [authError, setAuthError] = useState('')
  const [viewMode, setViewMode] = useState('cards') // 'cards' | 'json'
  const [scopeDept, setScopeDept] = useState(deptId)

  const fetchData = async () => {
    setLoading(true)
    setAuthError('')
    try {
      const res = await api.lookupStoredRecords({
        table: activeTable,
        dept_id: scopeDept || undefined,
        search: search.trim() || undefined,
      })
      setData(res)
    } catch (err) {
      setAuthError(err.message || 'Authentication required to inspect encrypted records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) {
      fetchData()
    }
  }, [open, activeTable, scopeDept])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    fetchData()
  }

  if (!open) return null

  const records = data ? data[activeTable] || [] : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div className="fixed inset-0 bg-ink-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} aria-hidden="true" />

      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-900 text-telemetry shadow-sm">
              <Database className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-[16px] font-extrabold tracking-tight text-ink-900">
                  Stored Records &amp; Live Database Lookup
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full border border-safe-ring bg-safe-soft px-2 py-0.5 font-mono text-[9px] font-semibold text-safe-deep">
                  <CheckCircle2 className="h-3 w-3" /> kavachping.db (SQLite)
                </span>
              </div>
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400">
                {data?.persistence === 'ephemeral-vercel-tmp'
                  ? 'Vercel Temporary /tmp Mode · Connect Firebase RTDB or Vercel KV for cross-request persistence'
                  : data?.persistence === 'firebase-rtdb-sync'
                  ? 'Synced to Firebase Realtime Database · Survives serverless restarts'
                  : data?.persistence === 'vercel-kv-sync'
                  ? 'Synced to Vercel KV / Upstash Redis · Survives serverless restarts'
                  : 'Persistent On-Disk State · Survives page refreshes & restarts'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="btn btn-ghost px-2.5 py-1.5 text-[11px] text-ink-600 hover:text-ink-900"
              title="Refresh from Database"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-telemetry' : ''}`} />
              <span className="hidden sm:inline">Refresh DB</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-slate-200 hover:text-ink-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
          {/* Table Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'houses_citizens', label: 'Houses & Citizens', icon: Home },
              { id: 'phone_reminders_and_alerts', label: 'Phone Reminders & Broadcasts', icon: BellRing },
              { id: 'notification_dispatch_log', label: 'Phone Dispatch Log', icon: ShieldCheck },
              { id: 'fire_departments', label: 'Fire Departments', icon: Building2 },
              { id: 'audit_logs', label: 'Audit Trail Logs', icon: FileText },
            ].map((tab) => {
              const active = activeTable === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTable(tab.id)
                    setSearch('')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[10.5px] font-semibold transition-all ${
                    active
                      ? 'border border-telemetry bg-telemetry-soft text-telemetry-deep shadow-sm'
                      : 'border border-transparent text-ink-500 hover:border-slate-200 hover:bg-slate-50 hover:text-ink-900'
                  }`}
                >
                  <tab.icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Search & View Toggle */}
          <div className="flex flex-1 items-center justify-end gap-2 sm:max-w-xs">
            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search DB records..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1 pl-8 pr-2 text-[11px] text-ink-800 placeholder:text-ink-300 focus:border-telemetry focus:bg-white focus:outline-none"
              />
            </form>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`rounded px-2 py-0.5 font-mono ${viewMode === 'cards' ? 'bg-ink-900 font-bold text-white' : 'text-ink-500 hover:text-ink-900'}`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('json')}
                className={`rounded px-2 py-0.5 font-mono ${viewMode === 'json' ? 'bg-ink-900 font-bold text-white' : 'text-ink-500 hover:text-ink-900'}`}
              >
                Raw JSON
              </button>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {data?.persistence === 'ephemeral-vercel-tmp' && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-caution-amber bg-caution-tint px-4 py-3 text-xs text-on-caution-tint">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Cloud Database Not Connected on Vercel Yet</p>
                <p className="mt-0.5">
                  Vercel is currently using temporary <code className="font-mono">/tmp</code> storage, so newly registered citizens vanish across serverless instances/cold starts. Add <code className="font-mono">FIREBASE_DATABASE_URL</code> (Firebase Realtime DB) or connect <strong>Upstash Redis / Vercel KV</strong> in Vercel Environment Variables and redeploy.
                </p>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <RefreshCw className="h-8 w-8 animate-spin text-telemetry" />
              <p className="mt-2 font-mono text-[11px] text-ink-400">Querying persistent SQLite database...</p>
            </div>
          )}

          {!loading && authError && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ShieldCheck className="h-10 w-10 text-light-primary" />
              <p className="mt-2 font-display text-[14px] font-bold text-ink-800">Citizen Data Protected</p>
              <p className="mt-1 max-w-md text-xs text-ink-500">{authError}</p>
            </div>
          )}

          {!loading && !authError && records.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Database className="h-10 w-10 text-slate-300" />
              <p className="mt-2 font-display text-[14px] font-bold text-ink-700">No records found matching query</p>
              <p className="mt-1 font-mono text-[10px] text-ink-400">Try clearing filters or search terms.</p>
            </div>
          )}

          {!loading && records.length > 0 && viewMode === 'json' && (
            <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-[60vh]">
              <pre>{JSON.stringify(records, null, 2)}</pre>
            </div>
          )}

          {!loading && records.length > 0 && viewMode === 'cards' && (
            <div className="space-y-3">
              {activeTable === 'houses_citizens' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {records.map((house) => {
                    const statusTone =
                      house.sensor_status === 'SAFE'
                        ? 'bg-safe-soft text-safe-deep border-safe-ring'
                        : house.sensor_status === 'CITIZEN_SOS' || house.sensor_status === 'COLLAPSE_ALERT'
                        ? 'bg-critical-soft text-critical-deep border-critical-ring animate-pulse'
                        : house.sensor_status === 'RESCUE_DISPATCHED'
                        ? 'bg-telemetry-soft text-telemetry-deep border-telemetry-ring'
                        : 'bg-warn-soft text-warn-deep border-warn-ring'

                    return (
                      <div key={house.house_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-[9px] uppercase tracking-wider text-ink-400">
                              {house.house_id} · {house.node_id}
                            </span>
                            <h4 className="font-display text-[15px] font-extrabold text-ink-900">{house.head_of_household}</h4>
                          </div>
                          <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${statusTone}`}>
                            {house.sensor_status}
                          </span>
                        </div>

                        <p className="mt-1 text-[12px] text-ink-600">{house.address_landmark}</p>

                        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 font-mono text-[10px] text-ink-500">
                          <div>
                            <span className="text-ink-400">Phone: </span>
                            <span className="font-semibold text-ink-800">{house.phone_number}</span>
                          </div>
                          <div>
                            <span className="text-ink-400">Assigned Dept: </span>
                            <span className="font-semibold text-telemetry-deep">{house.assigned_fire_dept_id}</span>
                          </div>
                          <div>
                            <span className="text-ink-400">RSSI: </span>
                            <span className="font-semibold">{house.last_rssi_dbm} dBm</span>
                          </div>
                          <div>
                            <span className="text-ink-400">Distance: </span>
                            <span className="font-semibold">{house.distance_m} m</span>
                          </div>
                        </div>

                        {house.vulnerability_notes && (
                          <div className="mt-2 rounded-lg bg-amber-50/70 p-2 text-[10.5px] text-amber-900 border border-amber-200/60">
                            <span className="font-mono font-bold uppercase text-[8.5px] tracking-wider text-amber-700 block">Vulnerability Note</span>
                            {house.vulnerability_notes}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-ink-400 border-t border-slate-100 pt-1.5">
                          <span>Updated: {new Date(house.last_updated_at).toLocaleTimeString()}</span>
                          <span>Occupants: {house.occupants_count}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {activeTable === 'phone_reminders_and_alerts' && (
                <div className="space-y-3">
                  {records.map((alert) => (
                    <div key={alert.alert_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[9.5px] font-bold text-white">
                            {alert.alert_id}
                          </span>
                          <span className="rounded-full border border-telemetry-ring bg-telemetry-soft px-2 py-0.5 font-mono text-[9.5px] font-bold text-telemetry-deep">
                            {alert.alert_type}
                          </span>
                        </div>
                        <span className="font-mono text-[9px] text-ink-400">
                          {new Date(alert.created_at).toLocaleString()}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <p className="text-[13px] font-semibold text-ink-900">{alert.message_en}</p>
                        {alert.message_kn && (
                          <p className="mt-1 font-kn text-[12px] text-ink-600 border-t border-slate-100 pt-1">
                            {alert.message_kn}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] font-mono text-ink-500">
                        <div>
                          <span className="text-ink-400">Target Dept: </span>
                          <span className="font-semibold text-ink-800">{alert.target_fire_dept_id}</span>
                          <span className="ml-3 text-ink-400">Target Houses: </span>
                          <span className="font-semibold text-ink-800">{alert.target_house_ids}</span>
                        </div>
                        <div>
                          <span className="text-ink-400">Sender: </span>
                          <span className="font-semibold text-ink-700">{alert.sent_by_dept}</span>
                        </div>
                      </div>

                      {Array.isArray(alert.acknowledged_by_houses) && alert.acknowledged_by_houses.length > 0 && (
                        <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200/70 p-2 text-[10px] text-emerald-900">
                          <span className="font-mono font-bold uppercase text-[9px] text-emerald-700 block">
                            Acknowledged Safe by ({alert.acknowledged_by_houses.length} residents):
                          </span>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {alert.acknowledged_by_houses.map((ack, idx) => (
                              <span key={idx} className="rounded bg-white border border-emerald-300 px-1.5 py-0.5 font-mono text-[9px] text-emerald-800">
                                {ack.house_id} ({new Date(ack.acknowledged_at).toLocaleTimeString()})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeTable === 'fire_departments' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {records.map((dept) => (
                    <div key={dept.dept_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-critical-soft px-2 py-0.5 font-mono text-[9px] font-bold text-critical-deep">
                          {dept.dept_id}
                        </span>
                        <span className="rounded-full border border-safe-ring bg-safe-soft px-2 py-0.5 font-mono text-[9px] font-bold text-safe-deep">
                          Verified Station
                        </span>
                      </div>
                      <h4 className="mt-2 font-display text-[15px] font-extrabold text-ink-900">{dept.dept_name}</h4>
                      <p className="mt-1 font-mono text-[11px] text-ink-600">{dept.coverage_zone}</p>
                      <div className="mt-3 border-t border-slate-100 pt-2 font-mono text-[10px] text-ink-500">
                        <div>
                          <span className="text-ink-400">Badge Login ID: </span>
                          <span className="font-bold text-ink-800">{dept.login_id}</span>
                        </div>
                        <div className="mt-1">
                          <span className="text-ink-400">Station Hotlines: </span>
                          <span className="font-semibold text-ink-800">{dept.contact_number}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTable === 'notification_dispatch_log' && (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {records.map((d) => (
                    <div key={d.dispatch_id} className="flex flex-wrap items-start justify-between gap-2 p-3 text-[11px]">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                            {d.event_type}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-telemetry-deep">{d.recipient_masked}</span>
                          <span className="font-mono text-[9px] text-ink-400">{d.channel} · {d.provider}</span>
                        </div>
                        <p className="mt-1 text-ink-800">{d.message_preview}</p>
                      </div>
                      <span className="rounded-full bg-safe-soft px-2 py-0.5 font-mono text-[9px] font-bold text-safe-deep">
                        {d.delivery_status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTable === 'audit_logs' && (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {records.map((log) => (
                    <div key={log.log_id} className="flex flex-wrap items-start justify-between gap-2 p-3 text-[11px]">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-ink-700">
                            {log.event_type}
                          </span>
                          <span className="font-mono text-[9px] text-ink-400">Actor: {log.actor_id} ({log.actor_role})</span>
                        </div>
                        <p className="mt-1 text-ink-800">{log.details}</p>
                      </div>
                      <span className="font-mono text-[9px] text-ink-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[10px] font-mono text-ink-500 sm:px-6">
          <span>
            Database Engine: SQLite 3.x (Native `node:sqlite`) · Table: <strong className="text-ink-800">{activeTable}</strong> · Total: <strong className="text-ink-800">{records.length}</strong> records
          </span>
          <button type="button" onClick={onClose} className="btn btn-ghost px-3 py-1 text-[11px]">
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  )
}
