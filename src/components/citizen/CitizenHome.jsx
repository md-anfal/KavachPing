import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  Bell,
  BellRing,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  HeartPulse,
  Home,
  Info,
  MapPin,
  Phone,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Smartphone,
  Stethoscope,
  UserRound,
  Volume2,
  WifiOff,
  Wind,
} from 'lucide-react'
import { useT } from '../../lib/settings'
import LanguagePill from '../LanguagePill'
import StoredRecordsModal from '../StoredRecordsModal'
import { api } from '../../lib/api'
import { ensureAudio, playAcknowledge, playAlarm, playBroadcast } from '../../lib/audio'

const HOLD_MS = 2500

function Tile({ icon: Icon, title, value, note, tone = 'safe' }) {
  const tones = {
    safe: 'bg-safe-soft text-safe-deep ring-safe-ring',
    warn: 'bg-warn-soft text-warn-deep ring-warn-ring',
    critical: 'bg-critical-soft text-critical-deep ring-critical-ring',
    cobalt: 'bg-telemetry-soft text-telemetry-deep ring-telemetry-ring',
  }
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-xs">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${tones[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-400">{title}</p>
        <p className="mt-0.5 font-display text-[13.5px] font-extrabold leading-tight tracking-tight text-ink-900">{value}</p>
        <p className="mt-0.5 text-[10.5px] leading-snug text-ink-400">{note}</p>
      </div>
    </div>
  )
}

export default function CitizenHome({ profile, onSwitch, onOpenSetup }) {
  const t = useT()
  const houseId = profile.house_id || profile.nodeId || 'NODE-01'

  const [houseState, setHouseState] = useState(profile)
  const [alerts, setAlerts] = useState([])
  const [holding, setHolding] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dbModalOpen, setDbModalOpen] = useState(false)
  const [reminderDays, setReminderDays] = useState(profile.personal_reminder_days || 15)
  const [reminderPhone, setReminderPhone] = useState(profile.phone_number || profile.personal_reminder_phone || '+91 98451 23414')
  const [reminderSaved, setReminderSaved] = useState(false)
  const [simulatedPush, setSimulatedPush] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  // Fetch house profile & live status from backend
  const refreshHouseData = useCallback(async () => {
    try {
      setRefreshing(true)
      const res = await api.getHouse(houseId)
      if (res && res.house) {
        setHouseState((prev) => ({ ...prev, ...res.house }))
      }
      const alertRes = await api.getAlerts({
        house_id: houseId,
        dept_id: profile.assigned_fire_dept_id,
      })
      if (alertRes && alertRes.alerts) {
        setAlerts(alertRes.alerts)
      }
    } catch (err) {
      console.log('Background sync:', err.message)
    } finally {
      setRefreshing(false)
    }
  }, [houseId, profile.assigned_fire_dept_id])

  useEffect(() => {
    refreshHouseData()
    const interval = setInterval(refreshHouseData, 4000)
    return () => clearInterval(interval)
  }, [refreshHouseData])

  // Request browser notification permission once
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {})
    }
  }, [])

  // Check for newly arrived unacknowledged critical alerts to display notification
  useEffect(() => {
    if (alerts.length > 0) {
      const latest = alerts[0]
      const alreadyAcked = Array.isArray(latest.acknowledged_by_houses) &&
        latest.acknowledged_by_houses.some((a) => a.house_id === houseId || a.house_id === profile.node_id)

      if (!alreadyAcked && Date.now() - new Date(latest.created_at).getTime() < 120000) {
        // Trigger simulated browser push banner
        setSimulatedPush({
          id: latest.alert_id,
          title: latest.alert_type === 'EVACUATION_WARNING' ? 'EMERGENCY EVACUATION ORDER' : 'FIRE DEPT PHONE REMINDER',
          body: latest.message_en,
          time: new Date(latest.created_at).toLocaleTimeString(),
          type: latest.alert_type,
        })
      }
    }
  }, [alerts, houseId, profile.node_id])

  // SOS Hold-to-activate logic
  useEffect(() => {
    if (!holding) {
      setProgress(0)
      return undefined
    }
    const started = Date.now()
    const id = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / HOLD_MS) * 100)
      setProgress(pct)
      if (pct >= 100) {
        clearInterval(id)
        setHolding(false)
        triggerSos()
      }
    }, 50)
    return () => clearInterval(id)
  }, [holding])

  const triggerSos = async () => {
    ensureAudio()
    playAlarm('collapse')
    try {
      await api.updateHouseStatus(houseId, {
        status: 'CITIZEN_SOS',
        actor_id: houseId,
        actor_role: 'citizen',
      })
      refreshHouseData()
    } catch (err) {
      console.error('Failed to trigger SOS:', err)
    }
  }

  const handleAcknowledge = async (alertId) => {
    ensureAudio()
    playAcknowledge()
    try {
      await api.acknowledgeAlert(alertId, {
        house_id: houseId,
        citizen_name: houseState.head_of_household || profile.name,
      })
      setSimulatedPush(null)
      refreshHouseData()
    } catch (err) {
      console.error('Failed to acknowledge alert:', err)
    }
  }

  const handleSaveReminderSettings = async (e) => {
    e.preventDefault()
    try {
      await api.updateReminderSettings(houseId, {
        days: reminderDays,
        phone: reminderPhone,
      })
      setReminderSaved(true)
      setTimeout(() => setReminderSaved(false), 3000)
      refreshHouseData()
    } catch (err) {
      console.error('Failed to save reminder settings:', err)
    }
  }

  const handleTestSimulatedReminder = () => {
    ensureAudio()
    playBroadcast()
    setSimulatedPush({
      id: `TEST-${Date.now()}`,
      title: 'TEST PHONE REMINDER DELIVERED (SMS + PUSH)',
      body: `Reminder sent to ${reminderPhone}: Please inspect LPG regulator & ensure your KavachPing Sentinel Reassurance LED is pulsing green.`,
      time: new Date().toLocaleTimeString(),
      type: 'TEST_REMINDER',
    })
  }

  const isSos = houseState.sensor_status === 'CITIZEN_SOS' || houseState.sensor_status === 'COLLAPSE_ALERT'
  const isRescue = houseState.sensor_status === 'RESCUE_DISPATCHED'
  const isGas = houseState.sensor_status === 'GAS_ALERT'

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6FAFF] via-canvas to-[#F4FAF7]">
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6">
        {/* Navigation Bar */}
        <header className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-900 shadow-xs">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path d="M12 3.2l6.5 2.6v5.4c0 4.2-2.7 7.3-6.5 8.6-3.8-1.3-6.5-4.4-6.5-8.6V5.8L12 3.2z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
                <path d="M9 12h1.9l1-2.2 1.4 4.3 1-2.1H16" fill="none" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <p className="font-display text-[15px] font-extrabold leading-none tracking-tight text-ink-900">KavachPing</p>
              <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-ink-400">Citizen &amp; House Portal</p>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDbModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-telemetry bg-telemetry-soft px-3 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-telemetry-deep shadow-xs hover:bg-blue-100 transition-colors"
            >
              <Database className="h-3 w-3" />
              My Stored DB Record
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-safe-ring bg-safe-soft px-2.5 py-1.5 text-[10px] font-semibold text-safe-deep">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-safe opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-safe" />
              </span>
              Sentinel Mesh Active
            </span>
            <LanguagePill className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={onOpenSetup}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-ink-600 shadow-xs hover:text-ink-900"
            >
              <Siren className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Settings</span>
            </button>
            <button
              type="button"
              onClick={onSwitch}
              title="Sign Out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-400 shadow-xs hover:text-ink-900"
            >
              <UserRound className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Greeting & Station Connection Banner */}
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-ink-900 sm:text-[30px]">
              Namaskara, {houseState.head_of_household || profile.name}
            </h1>
            <p className="mt-1 text-[13px] text-ink-500">
              House ID: <strong className="font-mono text-ink-800">{houseId}</strong> · Node: <strong className="font-mono text-ink-800">{houseState.node_id || profile.node_id}</strong> · {houseState.address_landmark || profile.address_landmark}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
            <span className="font-mono text-[8.5px] uppercase tracking-wider text-ink-400 block">Covering Fire Station</span>
            <div className="mt-0.5 flex items-center gap-1.5 font-display text-[13px] font-bold text-ink-900">
              <Building2 className="h-3.5 w-3.5 text-critical" />
              {houseState.dept_name || profile.dept_name || 'Mangaluru / Kairangala Fire Station'}
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-ink-500">
              <span>Hotline: <strong className="text-ink-800">{houseState.dept_contact || profile.dept_contact || '101'}</strong></span>
              <span>· Zone: {houseState.coverage_zone || profile.ward || 'Sector 04'}</span>
            </div>
          </div>
        </div>

        {/* Live Notification / Phone Reminder Simulated Banner */}
        {simulatedPush && (
          <div className="mt-4 overflow-hidden rounded-2xl border-2 border-telemetry bg-gradient-to-r from-blue-50 via-white to-blue-50/70 p-4 shadow-md animate-bounce-subtle">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-telemetry text-white shadow-sm">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-telemetry-soft px-2 py-0.5 font-mono text-[9px] font-bold text-telemetry-deep uppercase">
                      Phone Reminder Delivered via SMS &amp; Web Push
                    </span>
                    <span className="font-mono text-[9px] text-ink-400">{simulatedPush.time}</span>
                  </div>
                  <h3 className="mt-1 font-display text-[15px] font-extrabold text-ink-900">{simulatedPush.title}</h3>
                  <p className="mt-1 text-[13px] font-medium leading-relaxed text-ink-800">{simulatedPush.body}</p>
                  <p className="mt-1 font-mono text-[9px] text-ink-500">
                    Dispatched to registered phone: <strong>{houseState.phone_number || reminderPhone}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleAcknowledge(simulatedPush.id)}
                  className="btn btn-emerald px-4 py-2 text-[12px] shadow-sm"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Acknowledge / I Am Safe
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Rescue Team Active Reassurance Card (When status is RESCUE_DISPATCHED) */}
        {isRescue && (
          <div className="mt-4 overflow-hidden rounded-2xl border-2 border-safe bg-gradient-to-r from-emerald-50 via-white to-emerald-50 p-4 shadow-panel">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-safe text-white shadow-md animate-pulse">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <span className="rounded-full bg-safe-soft px-2.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-safe-deep">
                  We Found You — Rescue Team En Route
                </span>
                <h2 className="mt-1 font-display text-[20px] font-black text-safe-deep">
                  Fire &amp; Rescue Team Dispatched to Your Location
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-700 leading-relaxed">
                  The Fire Safety Department has locked onto your ESP-NOW node coordinates. Stay calm, keep away from loose exterior masonry, and listen for the sonar locator horn. Your reassurance LED is pulsing green.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-safe-ring bg-white px-3 py-1 font-mono text-[10px] font-bold text-safe-deep">
                    <Radio className="h-3.5 w-3.5 animate-spin" /> Sonar Proximity Ping: ACTIVE
                  </span>
                  <button
                    type="button"
                    onClick={() => api.updateHouseStatus(houseId, { status: 'SAFE' }).then(refreshHouseData)}
                    className="btn btn-ghost px-3 py-1 text-[11px]"
                  >
                    Confirm Rescued / Reset to Safe
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 1. Home Safety & Sentinel Card */}
        <section className={`mt-4 overflow-hidden rounded-2xl border shadow-panel transition-all ${
          isSos ? 'border-critical-ring bg-critical-soft/40' : isGas ? 'border-warn-ring bg-warn-soft/40' : 'border-safe-ring bg-safe-soft/50'
        }`}>
          <div className="px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ${
                  isSos ? 'text-critical ring-critical-ring' : isGas ? 'text-warn-deep ring-warn-ring' : 'text-safe ring-safe-ring'
                }`}>
                  {isSos ? <Siren className="h-6 w-6 animate-pulse" /> : isGas ? <Wind className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
                </span>
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-500">
                    Edge Sentinel Node Status · ESP32-S3 Microcontroller
                  </p>
                  <h2 className={`mt-0.5 font-display text-[21px] font-extrabold leading-tight tracking-tight ${
                    isSos ? 'text-critical-deep' : isGas ? 'text-warn-deep' : 'text-safe-deep'
                  }`}>
                    {isSos ? 'EMERGENCY SOS BROADCAST ACTIVE' : isGas ? 'MQ-2 COMBUSTIBLE GAS DETECTED' : 'Home Structure Protected & Secure'}
                  </h2>
                  <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-ink-600">
                    MPU6050 6-axis IMU seismic tilt guard, INMP441 RAM-only Edge-AI acoustic knock detector, and MQ-2 sensor running offline over ESP-NOW mesh.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <span className={`inline-flex items-center gap-1 rounded-full border bg-white px-3 py-1 font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                  isSos ? 'border-critical text-critical' : isGas ? 'border-warn text-warn-deep' : 'border-safe text-safe-deep'
                }`}>
                  <Check className="h-3 w-3" /> State: {houseState.sensor_status || 'SAFE'}
                </span>
                <span className="font-mono text-[8.5px] text-ink-400">
                  Last Updated: {new Date(houseState.last_updated_at || Date.now()).toLocaleTimeString()}
                </span>
              </div>
            </div>

            {/* Sensor Telemetry Grid */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
              <Tile
                icon={Home}
                title="MPU6050 Structural Tilt"
                value="1.8° · STABLE"
                note="Threshold 28° for collapse trigger"
                tone="safe"
              />
              <Tile
                icon={Volume2}
                title="INMP441 Edge-AI Acoustic"
                value="ARMED (RAM ONLY)"
                note="Distress cry & knock TinyML inference"
                tone="cobalt"
              />
              <Tile
                icon={Wind}
                title="MQ-2 LPG & Smoke"
                value="118 PPM (NORMAL)"
                note="Alert threshold: > 450 PPM"
                tone="safe"
              />
              <Tile
                icon={BatteryCharging}
                title="Sentinel Battery & Mesh"
                value="94% · ESP-NOW"
                note="Zero-network radio link to station"
                tone="safe"
              />
            </div>
          </div>
        </section>

        {/* 2-Column Section: SOS Trigger & Rescue Tracker */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* Rescue Status Tracker */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-panel sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-telemetry-soft text-telemetry-deep">
                  <HeartPulse className="h-4 w-4" />
                </span>
                <h3 className="font-display text-[15px] font-extrabold text-ink-900">Rescue Tracker &amp; Mesh Link</h3>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-ink-400">
                RSSI: {houseState.last_rssi_dbm || -61} dBm
              </span>
            </div>

            <div className="mt-3">
              {isRescue ? (
                <div>
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 border border-emerald-200">
                    <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-display text-[13.5px] font-bold text-emerald-900">
                        Rescue Unit #04 Dispatched
                      </p>
                      <p className="text-[11px] text-emerald-700">Estimated station response ETA ~ 4 mins</p>
                    </div>
                  </div>
                  <ol className="mt-3 space-y-2 font-mono text-[11px] text-ink-700">
                    <li className="flex items-center gap-2 text-emerald-700 font-semibold">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[10px]">✓</span>
                      Signal Received via ESP-NOW Mesh Gateway
                    </li>
                    <li className="flex items-center gap-2 text-emerald-700 font-semibold">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[10px]">✓</span>
                      Rescuer Radar Triangulation Locked (~128m)
                    </li>
                    <li className="flex items-center gap-2 text-telemetry-deep font-bold animate-pulse">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-telemetry text-white text-[10px]">→</span>
                      Search Team In-Transit with Acoustic Wand
                    </li>
                  </ol>
                </div>
              ) : isSos ? (
                <div>
                  <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 border border-red-200">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 animate-bounce" />
                    <div>
                      <p className="font-display text-[13.5px] font-bold text-red-900">
                        Citizen SOS Broadcasted
                      </p>
                      <p className="text-[11px] text-red-700">Routing packet to Fire Station Command console...</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11.5px] text-ink-500">
                    Your distress signal has been persisted in the database and dispatched across local nodes.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-display text-[13.5px] font-bold text-ink-900">Standby / Continuous Guard</p>
                  <p className="mt-1 text-[11.5px] text-ink-500">
                    No active distress signals. Sentinel node is broadcasting hourly heartbeat packets to {houseState.dept_name || 'Fire Station'}.
                  </p>
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 font-mono text-[10px] text-ink-500 border border-slate-100">
                    <Radio className="h-3.5 w-3.5 text-safe" />
                    <span>Station Gateway: ws://192.168.4.1/ws (ESP-NOW Bridge)</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* One-Tap / Hold SOS Button */}
          <section className="rounded-2xl border border-critical-ring/80 bg-white p-4 shadow-panel sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="font-mono text-[9px] uppercase tracking-wider text-critical font-bold">
                <Flame className="inline h-3.5 w-3.5 mr-1" />
                Emergency Citizen SOS Button
              </span>
              <span className="font-mono text-[8.5px] text-ink-400">Zero-Network · No SIM Needed</span>
            </div>

            <div className="mt-3">
              <button
                type="button"
                onPointerDown={() => !isSos && setHolding(true)}
                onPointerUp={() => setHolding(false)}
                onPointerLeave={() => setHolding(false)}
                disabled={isSos}
                className={`relative w-full overflow-hidden rounded-xl p-5 text-center transition-all ${
                  isSos
                    ? 'bg-critical-soft text-critical-deep ring-2 ring-critical'
                    : 'bg-critical text-white shadow-lg active:scale-[0.98]'
                }`}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full ${isSos ? 'bg-white' : 'bg-white/20'}`}>
                    {isSos ? <ShieldCheck className="h-6 w-6 text-critical" /> : <Siren className={`h-6 w-6 ${holding ? 'animate-spin' : ''}`} />}
                  </span>
                  <span className="font-display text-[16px] font-extrabold tracking-tight">
                    {isSos ? 'SOS DISTRESS SIGNAL BROADCASTED' : holding ? `HOLD FOR SOS (${Math.ceil((HOLD_MS - (progress / 100) * HOLD_MS) / 1000)}s)` : 'HOLD 2.5s FOR EMERGENCY SOS'}
                  </span>
                  <span className="text-[11px] opacity-90">
                    {isSos ? 'Station notified. Help is on the way.' : 'Dispatches immediate alert to Fire Department Command'}
                  </span>
                </div>

                {!isSos && (
                  <span className="absolute inset-x-0 bottom-0 h-2 bg-white/25">
                    <span className="block h-full bg-white transition-[width] duration-75" style={{ width: `${progress}%` }} />
                  </span>
                )}
              </button>

              {isSos && (
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => api.updateHouseStatus(houseId, { status: 'SAFE' }).then(refreshHouseData)}
                    className="btn btn-ghost px-3 py-1.5 text-[11px] text-ink-600 hover:text-ink-900"
                  >
                    Cancel False Alarm / Reset to Safe
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* 2. Personal Home Safety & Gas/Battery Check Reminder Setting */}
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-panel sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-telemetry-soft text-telemetry-deep">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-[15px] font-extrabold text-ink-900">
                  Personal Home Safety &amp; Gas/Battery Check Reminder
                </h3>
                <p className="font-mono text-[8.5px] uppercase tracking-wider text-ink-400">
                  Automated Phone Reminder Scheduled via Persistent Database
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestSimulatedReminder}
              className="btn btn-cobalt px-3 py-1.5 text-[11px]"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Test Phone Reminder Simulation
            </button>
          </div>

          <form onSubmit={handleSaveReminderSettings} className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-mono text-[9px] uppercase tracking-wider text-ink-500">
                Reminder Interval
              </label>
              <select
                value={reminderDays}
                onChange={(e) => setReminderDays(e.target.value)}
                className="field mt-1"
              >
                <option value="7">Every 7 Days (High Risk Season)</option>
                <option value="15">Every 15 Days (Recommended)</option>
                <option value="30">Every 30 Days (Monthly Check)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[9px] uppercase tracking-wider text-ink-500">
                Phone Number for SMS / Phone Reminders
              </label>
              <input
                type="tel"
                value={reminderPhone}
                onChange={(e) => setReminderPhone(e.target.value)}
                placeholder="+91 98451 23414"
                className="field mt-1"
                required
              />
            </div>

            <div className="flex items-end">
              <button type="submit" className="btn btn-emerald w-full py-2.5">
                <Check className="h-3.5 w-3.5" />
                Save Reminder Preferences
              </button>
            </div>
          </form>

          {reminderSaved && (
            <p className="mt-2 text-[11px] font-semibold text-safe-deep">
              ✓ Preferences saved to persistent SQLite database! You will receive scheduled phone reminders.
            </p>
          )}
        </section>

        {/* 3. Phone Reminders & Emergency Alerts Inbox */}
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-panel sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <BellRing className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-[15px] font-extrabold text-ink-900">
                  Station Emergency Alerts &amp; Phone Reminders Inbox
                </h3>
                <p className="font-mono text-[8.5px] uppercase tracking-wider text-ink-400">
                  Dispatched by {houseState.dept_name || 'Covering Fire Station'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refreshHouseData}
              className="btn btn-ghost px-2.5 py-1 text-[10.5px]"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
              Check Live
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {alerts.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-ink-400 font-mono">
                No active evacuation orders or reminders for your household.
              </p>
            ) : (
              alerts.map((alert) => {
                const acked = Array.isArray(alert.acknowledged_by_houses) &&
                  alert.acknowledged_by_houses.some((a) => a.house_id === houseId || a.house_id === profile.node_id)

                return (
                  <div
                    key={alert.alert_id}
                    className={`rounded-xl border p-4 transition-all ${
                      alert.alert_type === 'EVACUATION_WARNING'
                        ? 'border-critical-ring/80 bg-critical-soft/30'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-bold ${
                          alert.alert_type === 'EVACUATION_WARNING' ? 'bg-critical text-white' : 'bg-slate-900 text-white'
                        }`}>
                          {alert.alert_type}
                        </span>
                        <span className="font-mono text-[9px] text-ink-400">
                          {new Date(alert.created_at).toLocaleString()}
                        </span>
                      </div>

                      {acked ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-safe-ring bg-safe-soft px-2.5 py-0.5 font-mono text-[9px] font-bold text-safe-deep">
                          <Check className="h-3 w-3" /> Acknowledged Safe
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAcknowledge(alert.alert_id)}
                          className="btn btn-emerald px-3 py-1 text-[11px]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Acknowledge / I Am Safe
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-[13px] font-semibold text-ink-900 leading-snug">
                      {alert.message_en}
                    </p>
                    {alert.message_kn && (
                      <p className="mt-1 font-kn text-[12.5px] text-ink-700 border-t border-slate-200/60 pt-1">
                        {alert.message_kn}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2 text-[10px] font-mono text-ink-500">
                      <span>Channels: SMS, Web Push, In-App Alert</span>
                      <span>Dispatched by: {alert.sent_by_dept}</span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </section>

        {/* Local Emergency Services Contacts */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-panel">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe-deep">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h4 className="font-display text-[13px] font-extrabold text-ink-900">Designated Relief Shelter</h4>
              <p className="text-[11px] text-ink-500">Kairangala Community Hall (260m) · Backup generator &amp; beds</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-panel">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-telemetry-soft text-telemetry-deep">
              <Stethoscope className="h-5 w-5" />
            </span>
            <div>
              <h4 className="font-display text-[13px] font-extrabold text-ink-900">Primary Health Centre (PHC)</h4>
              <p className="text-[11px] text-ink-500">Kairangala Junction PHC · Ambulance hotline: +91 824 2284108</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <span className="font-mono text-[9px] uppercase tracking-wider text-ink-400">
            {houseId} · {houseState.dept_name || 'Fire Station Sector 04'} · Local SQLite Persistence
          </span>
          <button
            type="button"
            onClick={onSwitch}
            className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500 hover:text-ink-900"
          >
            Switch Account / Sign Out <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      <StoredRecordsModal
        open={dbModalOpen}
        onClose={() => setDbModalOpen(false)}
        defaultTable="houses_citizens"
        deptId={profile.assigned_fire_dept_id}
        role="citizen"
      />
    </div>
  )
}
