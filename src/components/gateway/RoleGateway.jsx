import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BadgeCheck,
  Database,
  Flame,
  Home,
  Lock,
  MapPin,
  Radar,
  RadioTower,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Wifi,
} from 'lucide-react'
import { useT } from '../../lib/settings'
import LanguagePill from '../LanguagePill'
import StoredRecordsModal from '../StoredRecordsModal'
import HouseLocationPicker from '../HouseLocationPicker'
import { api } from '../../lib/api'

function ShowPasswordCheckbox({ checked, onChange, label }) {
  return (
    <label className="inline-flex items-center gap-2 self-start text-xs text-light-on-surface-variant cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
      />
      <span>{label}</span>
    </label>
  )
}

function HouseShieldIllustration() {
  return (
    <div className="w-16 h-16 shrink-0 rounded-2xl bg-safe-tint flex items-center justify-center text-on-safe-tint" aria-hidden="true">
      <svg className="w-10 h-10" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L6 10.5V19.5C6 28.1 12 35.6 20 38C28 35.6 34 28.1 34 19.5V10.5L20 4Z" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.2" />
        <path d="M13.5 20.5L20 15L26.5 20.5V27.5C26.5 28.1 26.1 28.5 25.5 28.5H14.5C13.9 28.5 13.5 28.1 13.5 27.5V20.5Z" fill="#10B981" fillOpacity="0.18" stroke="#005236" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18 28.5V23.5H22V28.5" stroke="#005236" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export default function RoleGateway({ onEnter, onOpenSetup, onOpenPortal }) {
  const t = useT()
  const [citizenMode, setCitizenMode] = useState('login') // 'login' | 'register'
  const [loadingRole, setLoadingRole] = useState(null) // 'citizen' | 'officer' | null
  const [citizenError, setCitizenError] = useState('')
  const [officerError, setOfficerError] = useState('')
  const [dbModalOpen, setDbModalOpen] = useState(false)

  const [fireDepts, setFireDepts] = useState([
    { dept_id: 'FD-SEC-04', dept_name: 'Sector 04 — Mangaluru Fire & Rescue', coverage_zone: 'Sector 04 - Hillside & Coastal Ward' },
    { dept_id: 'FD-SEC-07', dept_name: 'Bantwal / Panemangaluru Fire & Rescue', coverage_zone: 'Sector 07 - River Basin & Valley Ward' },
    { dept_id: 'FD-SEC-01', dept_name: 'Kadri Central Command & Rescue HQ', coverage_zone: 'Sector 01 - Urban Center & Port Line' },
  ])

  const [citizenLogin, setCitizenLogin] = useState({
    identifier: '',
    password: '',
  })
  const [showCitizenLoginPwd, setShowCitizenLoginPwd] = useState(false)

  const [citizenReg, setCitizenReg] = useState({
    name: '',
    phone: '',
    address: '',
    deptId: 'FD-SEC-04',
    notes: '',
    occupants: 2,
    password: '',
  })
  const [showCitizenRegPwd, setShowCitizenRegPwd] = useState(false)
  const [regLocation, setRegLocation] = useState(null)

  const [officerLogin, setOfficerLogin] = useState({
    loginId: '',
    password: '',
  })
  const [showOfficerPwd, setShowOfficerPwd] = useState(false)

  useEffect(() => {
    api
      .getFireDepts()
      .then((res) => {
        if (res?.depts?.length > 0) setFireDepts(res.depts)
      })
      .catch(() => {})
  }, [])

  const handleCitizenSubmit = async (e) => {
    e.preventDefault()
    setCitizenError('')

    if (citizenMode === 'login') {
      if (!citizenLogin.identifier.trim() || !citizenLogin.password) {
        setCitizenError(t('gateway.required'))
        return
      }
      setLoadingRole('citizen')
      try {
        const res = await api.loginCitizen(citizenLogin.identifier.trim(), citizenLogin.password)
        if (res?.session) onEnter(res.session)
      } catch (err) {
        setCitizenError(err.message)
      } finally {
        setLoadingRole(null)
      }
    } else {
      if (!citizenReg.name.trim() || !citizenReg.phone.trim() || !citizenReg.address.trim() || !citizenReg.password) {
        setCitizenError(t('gateway.required'))
        return
      }
      if (!regLocation?.lat || !regLocation?.lng) {
        setCitizenError(t('gateway.pinRequired'))
        return
      }
      setLoadingRole('citizen')
      try {
        const res = await api.registerCitizen({
          head_of_household: citizenReg.name.trim(),
          phone_number: citizenReg.phone.trim(),
          address_landmark: citizenReg.address.trim(),
          assigned_fire_dept_id: citizenReg.deptId,
          password: citizenReg.password,
          occupants_count: Number(citizenReg.occupants) || 2,
          vulnerability_notes: citizenReg.notes.trim() || undefined,
          lat: regLocation.lat,
          lng: regLocation.lng,
        })
        if (res?.session) onEnter(res.session)
      } catch (err) {
        setCitizenError(err.message)
      } finally {
        setLoadingRole(null)
      }
    }
  }

  const handleOfficerSubmit = async (e) => {
    e.preventDefault()
    setOfficerError('')
    if (!officerLogin.loginId.trim() || !officerLogin.password) {
      setOfficerError(t('gateway.required'))
      return
    }
    setLoadingRole('officer')
    try {
      const res = await api.loginFireDept(officerLogin.loginId.trim(), officerLogin.password)
      if (res?.session) onEnter(res.session)
    } catch (err) {
      setOfficerError(err.message)
    } finally {
      setLoadingRole(null)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-light-surface via-light-surface-container-low to-light-primary-container text-light-on-surface">
      {/* Top Navigation Bar */}
      <header className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 2.5L4.5 5.8V11.4C4.5 16.4 7.7 20.9 12 22.3C16.3 20.9 19.5 16.4 19.5 11.4V5.8L12 2.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M7.5 12H9.8L11.2 9.2L13 14.8L14.4 12H16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-[18px] font-bold leading-tight text-light-on-surface">{t('brand.name')}</span>
            <span className="text-xs font-medium text-light-on-surface-variant">{t('brand.subtitle')}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold border border-safe-emerald"
          >
            <span className="w-2 h-2 rounded-full bg-safe-emerald" aria-hidden="true" />
            <span>{t('gateway.offline')}</span>
          </span>

          <LanguagePill />

          <button
            type="button"
            onClick={onOpenSetup}
            aria-label={t('nav.settings')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold shadow-sm hover:bg-light-surface-container-low transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>{t('nav.settings')}</span>
          </button>
        </div>
      </header>

      {/* Main Split-Card Gateway */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center gap-8">
        {/* Intro Header */}
        <section className="text-center max-w-2xl mx-auto flex flex-col gap-2.5">
          <h1 className="font-headline text-[28px] sm:text-[40px] font-bold leading-tight tracking-[-0.02em] text-light-on-surface text-balance">
            {t('gateway.heroTitle')}
          </h1>
          <p className="text-[15px] sm:text-base leading-relaxed text-light-on-surface-variant text-pretty">
            {t('gateway.heroSub')}
          </p>
        </section>

        {/* Two Large Inviting Role Selection Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-stretch">
          {/* CARD 1: Citizen / Resident */}
          <article className="bg-light-surface-container-lowest rounded-[20px] border border-light-outline-variant p-6 sm:p-8 shadow-card flex flex-col justify-between gap-6">
            <form onSubmit={handleCitizenSubmit} className="flex flex-col justify-between h-full gap-6">
              <div className="flex flex-col gap-5">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex items-center self-start gap-1.5 px-3 py-1 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold">
                      <Home className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('gateway.citizenBadge')}</span>
                    </span>
                    <h2 className="font-headline text-2xl sm:text-[28px] font-bold leading-tight text-light-on-surface">
                      {t('gateway.citizen')}
                    </h2>
                    <p className="text-sm text-light-on-surface-variant leading-relaxed">
                      {t('gateway.citizenDesc')}
                    </p>
                  </div>
                  <HouseShieldIllustration />
                </div>

                {/* Sign In vs Register Switcher */}
                <div className="inline-flex self-start rounded-full bg-light-surface-container-low p-1 border border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => {
                      setCitizenMode('login')
                      setCitizenError('')
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      citizenMode === 'login'
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('gateway.tabSignIn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCitizenMode('register')
                      setCitizenError('')
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      citizenMode === 'register'
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('gateway.tabRegister')}
                  </button>
                </div>

                {citizenMode === 'login' ? (
                  <div className="flex flex-col gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-light-on-surface">{t('gateway.identifier')}</span>
                      <input
                        type="text"
                        autoComplete="off"
                        value={citizenLogin.identifier}
                        onChange={(e) => setCitizenLogin({ ...citizenLogin, identifier: e.target.value })}
                        placeholder={t('gateway.identifierPlaceholder')}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-outline text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                        required
                      />
                    </label>

                    <div className="flex flex-col gap-1.5">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.password')}</span>
                        <input
                          type={showCitizenLoginPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={citizenLogin.password}
                          onChange={(e) => setCitizenLogin({ ...citizenLogin, password: e.target.value })}
                          placeholder={t('gateway.passwordPlaceholder')}
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-outline text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                          required
                        />
                      </label>
                      <ShowPasswordCheckbox
                        checked={showCitizenLoginPwd}
                        onChange={setShowCitizenLoginPwd}
                        label={t('gateway.showPassword')}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.name')}</span>
                        <input
                          type="text"
                          value={citizenReg.name}
                          onChange={(e) => setCitizenReg({ ...citizenReg, name: e.target.value })}
                          placeholder={t('gateway.namePlaceholder')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                          required
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.phone')}</span>
                        <input
                          type="tel"
                          value={citizenReg.phone}
                          onChange={(e) => setCitizenReg({ ...citizenReg, phone: e.target.value })}
                          placeholder={t('gateway.phonePlaceholder')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                          required
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.address')}</span>
                        <input
                          type="text"
                          value={citizenReg.address}
                          onChange={(e) => setCitizenReg({ ...citizenReg, address: e.target.value })}
                          placeholder={t('gateway.addressPlaceholder')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                          required
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.ward')}</span>
                        <select
                          value={citizenReg.deptId}
                          onChange={(e) => {
                            setCitizenReg({ ...citizenReg, deptId: e.target.value })
                            setRegLocation(null)
                          }}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                        >
                          {fireDepts.map((d) => (
                            <option key={d.dept_id} value={d.dept_id}>
                              {d.dept_id} — {d.coverage_zone}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 flex flex-col gap-1.5">
                        <label className="flex flex-col gap-1">
                          <span className="text-xs font-semibold text-light-on-surface">{t('gateway.password')}</span>
                          <input
                            type={showCitizenRegPwd ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={citizenReg.password}
                            onChange={(e) => setCitizenReg({ ...citizenReg, password: e.target.value })}
                            placeholder={t('gateway.passwordPlaceholder')}
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                            required
                          />
                        </label>
                        <ShowPasswordCheckbox
                          checked={showCitizenRegPwd}
                          onChange={setShowCitizenRegPwd}
                          label={t('gateway.showPassword')}
                        />
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-light-on-surface">{t('gateway.occupants')}</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={citizenReg.occupants}
                          onChange={(e) => setCitizenReg({ ...citizenReg, occupants: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-sm tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-light-on-surface">{t('gateway.notes')}</span>
                      <input
                        type="text"
                        value={citizenReg.notes}
                        onChange={(e) => setCitizenReg({ ...citizenReg, notes: e.target.value })}
                        placeholder={t('gateway.notesPlaceholder')}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-xs focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                      />
                    </label>

                    <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low/70 p-3 flex flex-col gap-2">
                      <div>
                        <p className="text-xs font-bold text-light-on-surface">{t('gateway.mapPinTitle')}</p>
                        <p className="text-[11px] text-light-on-surface-variant">{t('gateway.mapPinSub')}</p>
                      </div>
                      <HouseLocationPicker
                        deptId={citizenReg.deptId}
                        value={regLocation}
                        onChange={setRegLocation}
                        heightClass="h-48"
                        gpsButtonLabel={t('gateway.useGps')}
                        confirmedTemplate={t('gateway.pinConfirmed')}
                        emptyPrompt={t('gateway.pinRequired')}
                      />
                      <p className="text-[11px] font-mono text-light-primary font-semibold">
                        {t('gateway.autoIdHint')}
                      </p>
                    </div>
                  </div>
                )}

                {citizenError && (
                  <div className="flex items-center gap-2 rounded-xl border border-critical-red bg-critical-tint px-3.5 py-2.5 text-xs font-semibold text-on-critical-tint">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{citizenError}</span>
                  </div>
                )}
              </div>

              <footer className="pt-2">
                <button
                  type="submit"
                  disabled={loadingRole === 'citizen'}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[52px] rounded-xl bg-light-primary text-light-on-primary text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  <span>
                    {loadingRole === 'citizen'
                      ? citizenMode === 'register'
                        ? t('gateway.creating')
                        : t('gateway.signingIn')
                      : t('gateway.enterHome')}
                  </span>
                </button>
              </footer>
            </form>
          </article>

          {/* CARD 2: Fire Safety & Rescue Dept */}
          <article className="bg-light-surface-container-lowest rounded-[20px] border border-light-outline-variant p-6 sm:p-8 shadow-card flex flex-col justify-between gap-6">
            <form onSubmit={handleOfficerSubmit} className="flex flex-col justify-between h-full gap-6">
              <div className="flex flex-col gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex items-center self-start gap-1.5 px-3 py-1 rounded-full bg-light-primary-container text-light-on-primary-container text-xs font-semibold">
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('gateway.officerBadge')}</span>
                    </span>
                    <h2 className="font-headline text-2xl sm:text-[28px] font-bold leading-tight text-light-on-surface">
                      {t('gateway.officer')}
                    </h2>
                    <p className="text-sm text-light-on-surface-variant leading-relaxed">
                      {t('gateway.officerDesc')}
                    </p>
                  </div>
                  <div className="w-16 h-16 shrink-0 rounded-2xl bg-light-primary-container flex items-center justify-center text-light-on-primary-container" aria-hidden="true">
                    <BadgeCheck className="w-9 h-9" />
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-light-on-surface">{t('gateway.officerId')}</span>
                    <div className="relative flex items-center">
                      <BadgeCheck className="w-[18px] h-[18px] text-light-outline absolute left-3.5 pointer-events-none" aria-hidden="true" />
                      <input
                        type="text"
                        autoComplete="off"
                        value={officerLogin.loginId}
                        onChange={(e) => setOfficerLogin({ ...officerLogin, loginId: e.target.value })}
                        placeholder={t('gateway.officerIdPlaceholder')}
                        className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono uppercase text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                        required
                      />
                    </div>
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-light-on-surface">{t('gateway.stationPassword')}</span>
                      <div className="relative flex items-center">
                        <Lock className="w-[18px] h-[18px] text-light-outline absolute left-3.5 pointer-events-none" aria-hidden="true" />
                        <input
                          type={showOfficerPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={officerLogin.password}
                          onChange={(e) => setOfficerLogin({ ...officerLogin, password: e.target.value })}
                          placeholder={t('gateway.stationPasswordPlaceholder')}
                          className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                          required
                        />
                      </div>
                    </label>
                    <ShowPasswordCheckbox
                      checked={showOfficerPwd}
                      onChange={setShowOfficerPwd}
                      label={t('gateway.showPassword')}
                    />
                  </div>

                  <p className="text-xs text-light-on-surface-variant flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                    <span>{t('gateway.strictNote')}</span>
                  </p>
                </div>

                {officerError && (
                  <div className="flex items-center gap-2 rounded-xl border border-critical-red bg-critical-tint px-3.5 py-2.5 text-xs font-semibold text-on-critical-tint">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{officerError}</span>
                  </div>
                )}
              </div>

              <footer className="pt-2">
                <button
                  type="submit"
                  disabled={loadingRole === 'officer'}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[52px] rounded-xl bg-light-on-surface text-light-surface-container-lowest text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  <Radar className="w-5 h-5" aria-hidden="true" />
                  <span>{loadingRole === 'officer' ? t('gateway.verifying') : t('gateway.launch')}</span>
                </button>
              </footer>
            </form>
          </article>
        </section>

        {/* Subtle Mesh Footer Note */}
        <footer className="text-center flex flex-wrap items-center justify-center gap-3 text-sm text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>{t('gateway.footerMesh')}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 text-on-safe-tint font-medium">
            <Lock className="w-3.5 h-3.5 text-safe-emerald" aria-hidden="true" />
            <span>{t('gateway.footerSecurity')}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant tabular-nums">
            GW 192.168.4.1
          </span>
          <button
            type="button"
            onClick={() => setDbModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-light-primary hover:underline"
          >
            <Database className="w-3.5 h-3.5" /> {t('gateway.recordsLink')}
          </button>
          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex items-center gap-1 text-xs font-semibold text-light-on-surface hover:underline"
          >
            <RadioTower className="w-3.5 h-3.5" /> {t('gateway.portalLink')}
          </button>
        </footer>
      </main>

      <StoredRecordsModal
        open={dbModalOpen}
        onClose={() => setDbModalOpen(false)}
        defaultTable="houses_citizens"
      />
    </div>
  )
}
