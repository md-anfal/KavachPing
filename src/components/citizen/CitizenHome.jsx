import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  Bell,
  Check,
  CheckCircle2,
  Ear,
  Hospital,
  Lock,
  LogOut,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Tent,
  Truck,
  Wind,
} from 'lucide-react'
import { useSettings, useT } from '../../lib/settings'
import LanguagePill from '../LanguagePill'
import { api, subscribeStream } from '../../lib/api'
import { ensureAudio, playAcknowledge, playAlarm, playBroadcast } from '../../lib/audio'

export default function CitizenHome({ profile, onSwitch, onOpenSetup }) {
  const t = useT()
  const { settings } = useSettings()
  const houseId = profile.house_id || profile.node_id || 'NODE-01'

  const [houseState, setHouseState] = useState(profile)
  const [alerts, setAlerts] = useState([])
  const [sosPending, setSosPending] = useState(false)
  const [reminderDays, setReminderDays] = useState(profile.personal_reminder_days || 15)
  const [reminderPhone, setReminderPhone] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)
  const fetchSeqRef = useRef(0)
  const inFlightRef = useRef(false)

  const refreshHouseData = useCallback(async ({ force = false } = {}) => {
    if (!force && inFlightRef.current) return
    inFlightRef.current = true
    const reqSeq = ++fetchSeqRef.current
    try {
      const res = await api.getHouse(houseId)
      if (reqSeq !== fetchSeqRef.current) return
      if (res?.house) {
        const incomingMs = Date.parse(res.house.last_updated_at || res.house.created_at || '') || 0
        setHouseState((prev) => {
          const prevMs = Date.parse(prev.last_updated_at || prev.created_at || '') || 0
          if (prevMs > incomingMs) return prev
          return { ...prev, ...res.house }
        })
      }
      const alertRes = await api.getAlerts({
        house_id: houseId,
        dept_id: profile.assigned_fire_dept_id,
      })
      if (reqSeq !== fetchSeqRef.current) return
      if (alertRes?.alerts) setAlerts(alertRes.alerts)
    } catch {
      /* background sync resilient */
    } finally {
      if (reqSeq === fetchSeqRef.current) inFlightRef.current = false
    }
  }, [houseId, profile.assigned_fire_dept_id])

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {})
    }
    refreshHouseData()
    const notifyBrowser = (title, body) => {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body })
        } catch {
          /* ignore */
        }
      }
    }
    const unsub = subscribeStream(profile.assigned_fire_dept_id, {
      landslide_alert: (evt) => {
        fetchSeqRef.current += 1
        const evtMs = (evt.received_at ? Date.parse(evt.received_at) : NaN) || Date.now()
        setHouseState((prev) => {
          const prevMs = Date.parse(prev.last_updated_at || prev.created_at || '') || 0
          if (prevMs > evtMs) return prev
          return { ...prev, sensor_status: 'LANDSLIDE_ALERT', last_updated_at: evt.received_at || new Date(evtMs).toISOString() }
        })
        ensureAudio()
        playAlarm('collapse')
        notifyBrowser('KavachPing Landslide Alert', evt.message_en || 'Evacuate immediately to nearest shelter.')
        refreshHouseData({ force: true })
      },
      house_status: (evt) => {
        if (evt.house_id === houseId || evt.node_id === profile.node_id) {
          fetchSeqRef.current += 1
          const evtMs = (evt.updated_at ? Date.parse(evt.updated_at) : NaN) || Date.now()
          setHouseState((prev) => {
            const prevMs = Date.parse(prev.last_updated_at || prev.created_at || '') || 0
            if (prevMs > evtMs) return prev
            return { ...prev, sensor_status: evt.status || prev.sensor_status, last_updated_at: evt.updated_at || new Date(evtMs).toISOString() }
          })
        }
        refreshHouseData({ force: true })
      },
      alert_broadcast: (evt) => {
        ensureAudio()
        playBroadcast()
        notifyBrowser('KavachPing Advisory', evt.message_en || 'New emergency advisory received.')
        refreshHouseData({ force: true })
      },
      esp32_telemetry: (evt) => {
        if (evt.node_id === profile.node_id || evt.node_id === houseId) {
          fetchSeqRef.current += 1
          const evtMs = (evt.received_at ? Date.parse(evt.received_at) : NaN) || Date.now()
          setHouseState((prev) => {
            const prevMs = Date.parse(prev.last_updated_at || prev.created_at || '') || 0
            if (prevMs > evtMs) return prev
            return {
              ...prev,
              sensor_status: evt.status || prev.sensor_status,
              telemetry: evt.telemetry ? { ...prev.telemetry, ...evt.telemetry } : prev.telemetry,
              last_updated_at: evt.received_at || new Date(evtMs).toISOString(),
            }
          })
        }
        refreshHouseData({ force: true })
      },
    })
    const interval = setInterval(() => refreshHouseData(), 1500)
    return () => {
      unsub()
      clearInterval(interval)
    }
  }, [refreshHouseData, profile.assigned_fire_dept_id])

  const triggerSos = async () => {
    setSosPending(true)
    ensureAudio()
    playAlarm('collapse')
    try {
      await api.updateHouseStatus(houseId, {
        status: 'CITIZEN_SOS',
        actor_id: houseId,
        actor_role: 'citizen',
      })
      await refreshHouseData()
    } finally {
      setSosPending(false)
    }
  }

  const cancelSos = async () => {
    await api.updateHouseStatus(houseId, { status: 'SAFE', actor_id: houseId, actor_role: 'citizen' })
    refreshHouseData()
  }

  const handleAcknowledge = async (alertId) => {
    ensureAudio()
    playAcknowledge()
    await api.acknowledgeAlert(alertId, {
      house_id: houseId,
      citizen_name: houseState.head_of_household || profile.name,
    })
    refreshHouseData()
  }

  const handleSaveReminder = async (e) => {
    e.preventDefault()
    await api.updateReminderSettings(houseId, {
      days: reminderDays,
      phone: reminderPhone.trim() || undefined,
    })
    setReminderPhone('')
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 3000)
    refreshHouseData()
  }

  const status = houseState.sensor_status || 'SAFE'
  const isLandslide = status === 'LANDSLIDE_ALERT'
  const isSos = status === 'CITIZEN_SOS' || status === 'COLLAPSE_ALERT'
  const isRescue = status === 'RESCUE_DISPATCHED'
  const isGas = status === 'GAS_ALERT'
  const isCritical = isLandslide || isSos

  const pickLocalizedMessage = (alert) => {
    if (!alert) return ''
    if (settings.language === 'kn') return alert.message_kn || alert.message_en
    if (settings.language === 'hi') return alert.message_hi || alert.message_en
    if (settings.language === 'tcy') return alert.message_tcy || alert.message_kn || alert.message_en
    return alert.message_en
  }

  const latestAlert = alerts[0]
  const latestAcked =
    latestAlert &&
    Array.isArray(latestAlert.acknowledged_by_houses) &&
    latestAlert.acknowledged_by_houses.some((a) => a.house_id === houseId || a.house_id === profile.node_id)

  const heroTitle = isLandslide
    ? t('citizen.heroLandslideTitle')
    : isSos
    ? t('citizen.heroSosTitle')
    : isGas
    ? t('citizen.heroGasTitle')
    : isRescue
    ? t('citizen.heroRescueTitle')
    : t('citizen.heroTitle')

  const heroSub = isLandslide
    ? t('citizen.heroLandslideSub')
    : isSos
    ? t('citizen.heroSosSub')
    : isGas
    ? t('citizen.heroGasSub')
    : isRescue
    ? t('citizen.heroRescueSub')
    : t('citizen.heroSub')

  const tel = houseState.telemetry || {}
  const gasPpm = Math.round(tel.gas || 110)

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface">
      <div className="max-w-3xl mx-auto px-4 py-5 flex flex-col gap-4">
        {/* Elder-Friendly Top Header */}
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold border border-safe-emerald"
            >
              <span className="w-2 h-2 rounded-full bg-safe-emerald" aria-hidden="true" />
              <span>{t('citizen.connected')}</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <LanguagePill />
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold shadow-sm hover:bg-light-surface-container-low"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-light-primary" />
                <span>{t('nav.settings')}</span>
              </button>
              <button
                type="button"
                onClick={onSwitch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface text-xs font-semibold shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('citizen.signOut')}</span>
              </button>
            </div>
          </div>

          <div>
            <h1 className="font-headline text-[26px] sm:text-[30px] font-bold leading-tight text-light-on-surface">
              {t('citizen.greeting', { name: houseState.head_of_household || profile.name })}
            </h1>
            <p className="text-sm text-light-on-surface-variant mt-0.5">
              {houseState.address_landmark || profile.address_landmark} ·{' '}
              <span className="font-mono text-xs font-semibold text-light-on-surface tabular-nums">
                {houseState.node_id || profile.node_id}
              </span>
            </p>
          </div>
        </header>

        {/* Hero Status Card */}
        <section
          className={`rounded-2xl border p-5 sm:p-6 flex flex-col gap-4 shadow-panel ${
            isCritical
              ? 'bg-critical-tint border-critical-red'
              : isGas
              ? 'bg-caution-tint border-caution-amber'
              : 'bg-safe-tint border-safe-emerald'
          }`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center shadow-sm text-white ${
                isCritical ? 'bg-critical-red animate-pulse' : isGas ? 'bg-caution-amber' : 'bg-safe-emerald'
              }`}
            >
              {isCritical ? <ShieldAlert className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
            </div>
            <div className="flex flex-col gap-0.5">
              <h2
                className={`font-headline text-xl sm:text-[22px] font-bold leading-snug ${
                  isCritical ? 'text-on-critical-tint' : isGas ? 'text-on-caution-tint' : 'text-on-safe-tint'
                }`}
              >
                {heroTitle}
              </h2>
              <p
                className={`text-sm ${
                  isCritical ? 'text-on-critical-tint' : isGas ? 'text-on-caution-tint' : 'text-on-safe-tint'
                }`}
              >
                {heroSub}
              </p>
            </div>
          </div>

          {/* 3 Icon-Driven Health Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-light-surface-container-lowest p-3.5 flex items-center justify-between gap-2 border border-light-outline-variant">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-safe-tint text-on-safe-tint flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-light-on-surface">{t('citizen.wall')}</span>
                  <span className="font-mono text-xs text-light-on-surface-variant">MPU6050</span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isCritical ? 'bg-critical-tint text-on-critical-tint' : 'bg-safe-tint text-on-safe-tint'
                }`}
              >
                {isCritical ? t('citizen.wallAlert') : t('citizen.wallState')}
              </span>
            </div>

            <div className="rounded-xl bg-light-surface-container-lowest p-3.5 flex items-center justify-between gap-2 border border-light-outline-variant">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-safe-tint text-on-safe-tint flex items-center justify-center shrink-0">
                  <Wind className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-light-on-surface">{t('citizen.gasTile')}</span>
                  <span className="font-mono text-xs text-light-on-surface-variant">MQ-2 · {gasPpm} ppm</span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  isGas ? 'bg-caution-tint text-on-caution-tint' : 'bg-safe-tint text-on-safe-tint'
                }`}
              >
                {isGas ? t('citizen.gasAlert') : t('citizen.gasState')}
              </span>
            </div>

            <div className="rounded-xl bg-light-surface-container-lowest p-3.5 flex items-center justify-between gap-2 border border-light-outline-variant">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-safe-tint text-on-safe-tint flex items-center justify-center shrink-0">
                  <Ear className="w-5 h-5" />
                </span>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-light-on-surface">{t('citizen.audio')}</span>
                  <span className="font-mono text-xs text-light-on-surface-variant">{t('citizen.audioSub')}</span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold">
                {t('citizen.audioState')}
              </span>
            </div>
          </div>
        </section>

        {/* Prominent SOS Action & Live Rescue Tracker */}
        <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 sm:p-6 shadow-panel flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-lg font-bold text-light-on-surface">{t('citizen.urgentTitle')}</h2>
            <p className="text-sm text-light-on-surface-variant mt-0.5">{t('citizen.urgentSub')}</p>
          </div>

          <button
            type="button"
            disabled={isSos || sosPending}
            onClick={triggerSos}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-4 min-h-[56px] rounded-xl bg-light-error text-light-on-error text-sm sm:text-base font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-70"
          >
            <Siren className="w-5 h-5 shrink-0" />
            <span>{isSos ? t('citizen.sosSent') : t('citizen.sos')}</span>
          </button>

          {isSos && (
            <button
              type="button"
              onClick={cancelSos}
              className="self-center text-xs font-semibold text-light-on-surface-variant hover:text-light-on-surface underline"
            >
              {t('citizen.sosCancel')}
            </button>
          )}

          <div
            className={`rounded-xl border p-4 flex items-center gap-3 ${
              isRescue
                ? 'bg-safe-tint border-safe-emerald text-on-safe-tint'
                : isSos
                ? 'bg-critical-tint border-critical-red text-on-critical-tint'
                : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-white ${
                isRescue ? 'bg-safe-emerald' : isSos ? 'bg-critical-red' : 'bg-light-primary'
              }`}
            >
              <Truck className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold opacity-80">{t('citizen.rescue')}</span>
              <span className="font-headline text-base font-bold">
                {isRescue ? t('citizen.rescueActive') : isSos ? t('citizen.rescueSos') : t('citizen.rescueIdle')}
              </span>
            </div>
          </div>
        </section>

        {/* Community Alert / Locality Landslide Banner */}
        <section className="rounded-2xl bg-caution-tint border border-caution-amber p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <Megaphone className="w-5 h-5 text-on-caution-tint shrink-0 mt-0.5" />
            <div className="flex-1 flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wide text-on-caution-tint">
                {t('citizen.advisory')}
              </span>
              {latestAlert ? (
                <>
                  <p className="text-sm font-medium text-on-caution-tint leading-relaxed">
                    {pickLocalizedMessage(latestAlert)}
                  </p>
                  {settings.language === 'en' && latestAlert.message_kn && (
                    <p className="text-sm text-on-caution-tint/90 font-kn">{latestAlert.message_kn}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-on-caution-tint">{t('citizen.advisoryNone')}</p>
              )}
            </div>
          </div>

          {latestAlert && (
            <div className="flex justify-end">
              {latestAcked ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold border border-safe-emerald">
                  <CheckCircle2 className="w-4 h-4" /> {t('citizen.ackedBadge')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleAcknowledge(latestAlert.alert_id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-secondary text-light-on-secondary text-xs font-semibold shadow-sm hover:opacity-95"
                >
                  <Check className="w-4 h-4" /> {t('citizen.ackBtn')}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Encrypted Phone & Personal Reminder Preferences */}
        <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-light-primary" />
              <h3 className="font-headline text-base font-bold text-light-on-surface">{t('citizen.phonePrefs')}</h3>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-mono text-on-safe-tint bg-safe-tint px-2.5 py-0.5 rounded-full">
              <Lock className="w-3 h-3" /> AES-256-GCM
            </span>
          </div>
          <p className="text-xs text-light-on-surface-variant font-mono">
            {t('citizen.phoneMaskedNote', { masked: houseState.personal_reminder_phone || houseState.phone_masked || '—' })}
          </p>
          <form onSubmit={handleSaveReminder} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={reminderDays}
              onChange={(e) => setReminderDays(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-sm"
            >
              <option value="7">7 Days</option>
              <option value="15">15 Days</option>
              <option value="30">30 Days</option>
            </select>
            <input
              type="tel"
              value={reminderPhone}
              onChange={(e) => setReminderPhone(e.target.value)}
              placeholder="+91 XXXXXXXXXX"
              className="min-h-[42px] px-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-sm"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-light-primary text-light-on-primary text-xs font-semibold hover:opacity-95"
            >
              {t('citizen.savePrefs')}
            </button>
          </form>
          {savedNotice && <p className="text-xs font-semibold text-on-safe-tint">{t('citizen.savedToast')}</p>}
        </section>

        {/* Safe Shelters */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-6">
          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <Tent className="w-5 h-5" />
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-sm font-bold text-light-on-surface">{t('citizen.shelter')}</span>
                <span className="text-xs text-light-on-surface-variant">{t('citizen.shelterMeta')}</span>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-light-primary tabular-nums shrink-0">180m</span>
          </div>

          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-safe-tint text-on-safe-tint flex items-center justify-center shrink-0">
                <Hospital className="w-5 h-5" />
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-sm font-bold text-light-on-surface">{t('citizen.phc')}</span>
                <span className="text-xs text-light-on-surface-variant">{t('citizen.phcMeta')}</span>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-on-safe-tint tabular-nums shrink-0">340m</span>
          </div>
        </section>
      </div>
    </div>
  )
}
