import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  ChevronRight,
  Database,
  Flame,
  Home,
  KeyRound,
  Lock,
  Phone,
  RadioTower,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Signal,
  UserCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react'
import { SECTOR } from '../../lib/data'
import { useT } from '../../lib/settings'
import LanguagePill from '../LanguagePill'
import StoredRecordsModal from '../StoredRecordsModal'
import { api } from '../../lib/api'

function HouseShield() {
  return (
    <svg viewBox="0 0 96 96" className="h-16 w-16" aria-hidden="true">
      <defs>
        <linearGradient id="gw-house" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
      </defs>
      <rect x="10" y="8" width="76" height="80" rx="20" fill="url(#gw-house)" />
      <path d="M30 50l18-16 18 16v20a3 3 0 0 1-3 3H33a3 3 0 0 1-3-3V50z" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" strokeLinejoin="round" />
      <path d="M48 34l13 5.2v10.3c0 8-5.4 13.8-13 16.2-7.6-2.4-13-8.2-13-16.2V39.2L48 34z" fill="none" stroke="#10B981" strokeWidth="2" />
      <path d="M42 52h2.6l1.4-3 2 6 1.4-3H52" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BadgeIllustration() {
  return (
    <svg viewBox="0 0 96 96" className="h-16 w-16" aria-hidden="true">
      <defs>
        <linearGradient id="gw-badge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF2F2" />
          <stop offset="100%" stopColor="#FEE2E2" />
        </linearGradient>
      </defs>
      <rect x="10" y="8" width="76" height="80" rx="20" fill="url(#gw-badge)" />
      <path d="M48 26l14 5.6v11c0 8.6-5.8 14.9-14 17.4-8.2-2.5-14-8.8-14-17.4v-11L48 26z" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2" />
      <path d="M40 50l6 6 11-12" fill="none" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-500">
        {label} {required && <span className="text-critical">*</span>}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  )
}

export default function RoleGateway({ onEnter, onOpenSetup, onOpenPortal }) {
  const t = useT()
  const [role, setRole] = useState('citizen') // 'citizen' | 'officer'
  const [citizenMode, setCitizenMode] = useState('login') // 'login' | 'register'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [dbModalOpen, setDbModalOpen] = useState(false)

  // Fire Department List for Registration
  const [fireDepts, setFireDepts] = useState([
    { dept_id: 'FD-SEC-04', dept_name: 'Mangaluru / Kairangala Fire Station', coverage_zone: 'Sector 04 - Hillside & Coastal Ward' },
    { dept_id: 'FD-SEC-07', dept_name: 'Bantwal / Panemangaluru Fire Station', coverage_zone: 'Sector 07 - River Basin & Valley Ward' },
    { dept_id: 'FD-SEC-01', dept_name: 'Kadri Central Command & Rescue HQ', coverage_zone: 'Sector 01 - Urban Center & Port Line' },
  ])

  // Citizen Login Form
  const [citizenLogin, setCitizenLogin] = useState({
    identifier: 'NODE-01',
    password: 'Citizen#101',
  })

  // Citizen Register Form
  const [citizenReg, setCitizenReg] = useState({
    name: '',
    phone: '',
    houseId: '',
    address: '',
    deptId: 'FD-SEC-04',
    notes: 'Elderly residents, LPG cylinder in rear kitchen',
    password: '',
  })

  // Officer Login Form
  const [officerLogin, setOfficerLogin] = useState({
    loginId: 'FIRE-04',
    password: 'KavachFire#04',
  })

  useEffect(() => {
    api.getFireDepts()
      .then((res) => {
        if (res && res.depts && res.depts.length > 0) {
          setFireDepts(res.depts)
        }
      })
      .catch((err) => console.log('Using preloaded fire depts:', err.message))
  }, [])

  // Citizen Login Handler
  const handleCitizenLogin = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    if (!citizenLogin.identifier.trim() || !citizenLogin.password) {
      setError('Please enter your House/Node ID or registered Phone Number and Password.')
      return
    }

    setLoading(true)
    try {
      const res = await api.loginCitizen(citizenLogin.identifier.trim(), citizenLogin.password)
      if (res && res.session) {
        onEnter(res.session)
      }
    } catch (err) {
      setError(err.message || 'Citizen login failed. Please verify credentials.')
    } finally {
      setLoading(false)
    }
  }

  // Citizen Register Handler
  const handleCitizenRegister = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    if (!citizenReg.name.trim() || !citizenReg.phone.trim() || !citizenReg.address.trim() || !citizenReg.password) {
      setError('Please fill in all required fields (Name, Phone, Address, Password).')
      return
    }

    setLoading(true)
    try {
      const res = await api.registerCitizen({
        house_id: citizenReg.houseId.trim() || undefined,
        head_of_household: citizenReg.name.trim(),
        phone_number: citizenReg.phone.trim(),
        address_landmark: citizenReg.address.trim(),
        assigned_fire_dept_id: citizenReg.deptId,
        password: citizenReg.password,
        vulnerability_notes: citizenReg.notes.trim(),
      })
      if (res && res.session) {
        setSuccessMsg('Account registered successfully! Entering your home portal...')
        setTimeout(() => onEnter(res.session), 600)
      }
    } catch (err) {
      setError(err.message || 'Registration failed. House ID or phone might already be in use.')
    } finally {
      setLoading(false)
    }
  }

  // Officer Strict Login Handler
  const handleOfficerLogin = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')
    if (!officerLogin.loginId.trim() || !officerLogin.password) {
      setError('Please enter your station Badge / Login ID and Password.')
      return
    }

    setLoading(true)
    try {
      const res = await api.loginFireDept(officerLogin.loginId.trim(), officerLogin.password)
      if (res && res.session) {
        onEnter(res.session)
      }
    } catch (err) {
      setError(err.message || 'Unauthorized: Fire Safety Department access is restricted to verified station credentials only.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#F3F7FD] via-[#F8FAFC] to-[#F1F6F4]">
      <div className="pointer-events-none absolute inset-0 grid-fade opacity-80" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-32 top-[-10rem] h-[26rem] w-[26rem] rounded-full bg-telemetry/10 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 bottom-[-8rem] h-[22rem] w-[22rem] rounded-full bg-safe/10 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6">
        {/* Header */}
        <header className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-ink-900 shadow-[0_8px_20px_-12px_rgba(37,99,235,0.9)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path d="M12 3.2l6.5 2.6v5.4c0 4.2-2.7 7.3-6.5 8.6-3.8-1.3-6.5-4.4-6.5-8.6V5.8L12 3.2z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
                <path d="M9 12h1.9l1-2.2 1.4 4.3 1-2.1H16" fill="none" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-safe opacity-70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-safe ring-2 ring-white" />
              </span>
            </div>
            <div>
              <p className="font-display text-[17px] font-extrabold leading-none tracking-tight text-ink-900">KavachPing</p>
              <p className="mt-1 font-mono text-[8px] uppercase leading-none tracking-[0.14em] text-ink-400">
                Persistent Civil Defense &amp; Mesh Gateway
              </p>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDbModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-telemetry bg-telemetry-soft px-3 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-telemetry-deep shadow-sm hover:bg-blue-100 transition-colors"
            >
              <Database className="h-3 w-3" />
              Live DB Records
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-safe-ring bg-safe-soft px-2.5 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-safe-deep">
              <WifiOff className="h-3 w-3" />
              {t('gateway.offline')}
            </span>
            <LanguagePill />
            <button
              type="button"
              onClick={onOpenSetup}
              aria-label={t('nav.settings')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-500 shadow-sm transition-colors hover:text-ink-900"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <div className="flex flex-1 flex-col justify-center py-6">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-telemetry-deep">
              ROLE &amp; SECURE ACCESS PORTAL
            </p>
            <h1 className="mt-2 text-balance font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink-900 sm:text-[34px]">
              Select Your Access Level to Enter
            </h1>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ink-500">
              Role-separated access backed by persistent SQLite storage. Citizen accounts support self-registration and password login. Fire Safety Department consoles require pre-authorized station credentials.
            </p>
          </div>

          {/* Role Cards */}
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {/* Citizen Role Card */}
            <button
              type="button"
              onClick={() => {
                setRole('citizen')
                setError('')
                setSuccessMsg('')
              }}
              className={`group relative overflow-hidden rounded-2xl border bg-white p-4 text-left shadow-panel transition-all duration-200 ${
                role === 'citizen' ? 'border-safe ring-2 ring-safe/25' : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <HouseShield />
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${role === 'citizen' ? 'border-ink-900 bg-ink-900 text-white' : 'border-slate-200 text-transparent'}`}>
                  <Check className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <Home className="h-4 w-4 text-safe" />
                <p className="font-display text-[16px] font-extrabold leading-tight tracking-tight text-ink-900">
                  Citizen / Home Representative
                </p>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-500">
                Register a household node or log in to monitor your home's acoustic &amp; seismic sensors, trigger SOS, and receive emergency phone reminders.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] text-ink-600">Register New House</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] text-ink-600">Password Login</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] text-ink-600">Phone Reminders</span>
              </div>
            </button>

            {/* Fire Department Role Card */}
            <button
              type="button"
              onClick={() => {
                setRole('officer')
                setError('')
                setSuccessMsg('')
              }}
              className={`group relative overflow-hidden rounded-2xl border bg-white p-4 text-left shadow-panel transition-all duration-200 ${
                role === 'officer' ? 'border-critical ring-2 ring-critical/25' : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <BadgeIllustration />
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${role === 'officer' ? 'border-ink-900 bg-ink-900 text-white' : 'border-slate-200 text-transparent'}`}>
                  <Check className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-critical" />
                <p className="font-display text-[16px] font-extrabold leading-tight tracking-tight text-ink-900">
                  Fire Safety Department Command
                </p>
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-500">
                Authorized station command officers only. Strictly password-protected; public registration is disabled. Manages only houses in station's coverage sector.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded bg-critical-soft px-2 py-0.5 font-mono text-[9px] font-bold text-critical-deep">Strict Login Only</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] text-ink-600">Radar &amp; RSSI Proximity</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[9px] text-ink-600">Coverage Scoped</span>
              </div>
            </button>
          </div>

          {/* Form Container */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-panel sm:p-5">
            {/* CITIZEN PORTAL FORMS */}
            {role === 'citizen' && (
              <div>
                {/* Citizen Tab Switcher (Login vs Register) */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCitizenMode('login')
                        setError('')
                      }}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition-all ${
                        citizenMode === 'login' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5 text-safe" />
                      Sign In to House Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCitizenMode('register')
                        setError('')
                      }}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition-all ${
                        citizenMode === 'register' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5 text-telemetry" />
                      Register New House
                    </button>
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">
                    <Signal className="h-3 w-3 text-safe" /> Persistent SQLite Storage
                  </span>
                </div>

                {/* Citizen Login Form */}
                {citizenMode === 'login' && (
                  <form onSubmit={handleCitizenLogin} className="mt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="House ID / Node ID or Phone Number" required>
                        <input
                          type="text"
                          value={citizenLogin.identifier}
                          onChange={(e) => setCitizenLogin({ ...citizenLogin, identifier: e.target.value })}
                          placeholder="e.g. NODE-01, KP-HOUSE-101, or +91 98451 23414"
                          className="field"
                          required
                        />
                      </Field>
                      <Field label="Password" required>
                        <input
                          type="password"
                          value={citizenLogin.password}
                          onChange={(e) => setCitizenLogin({ ...citizenLogin, password: e.target.value })}
                          placeholder="Enter your account password"
                          className="field"
                          required
                        />
                      </Field>
                    </div>

                    {/* Demo Helper Chips */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2.5 border border-slate-200/80">
                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-400">
                        Quick Demo Logins:
                      </span>
                      <button
                        type="button"
                        onClick={() => setCitizenLogin({ identifier: 'NODE-01', password: 'Citizen#101' })}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] font-semibold text-ink-700 hover:border-safe hover:text-safe-deep"
                      >
                        Babu Poojary (NODE-01 / Citizen#101)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCitizenLogin({ identifier: 'NODE-03', password: 'Citizen#103' })}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[9px] font-semibold text-ink-700 hover:border-safe hover:text-safe-deep"
                      >
                        Abdul Rahiman (NODE-03 / Citizen#103)
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="font-mono text-[9px] text-ink-400">
                        Credentials verified securely against persistent SQLite database.
                      </p>
                      <button type="submit" disabled={loading} className="btn btn-emerald px-5 py-2.5">
                        <Lock className="h-3.5 w-3.5" />
                        {loading ? 'Authenticating...' : 'Sign In to Home Portal'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </form>
                )}

                {/* Citizen Registration Form */}
                {citizenMode === 'register' && (
                  <form onSubmit={handleCitizenRegister} className="mt-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Head of Household / Citizen Name" required>
                        <input
                          type="text"
                          value={citizenReg.name}
                          onChange={(e) => setCitizenReg({ ...citizenReg, name: e.target.value })}
                          placeholder="e.g. Ramesh Bhandary"
                          className="field"
                          required
                        />
                      </Field>
                      <Field label="Phone Number (for Reminders & Alerts)" required>
                        <input
                          type="tel"
                          value={citizenReg.phone}
                          onChange={(e) => setCitizenReg({ ...citizenReg, phone: e.target.value })}
                          placeholder="e.g. +91 98450 12345"
                          className="field"
                          required
                        />
                      </Field>
                      <Field label="House / Node ID (Optional or Auto)">
                        <input
                          type="text"
                          value={citizenReg.houseId}
                          onChange={(e) => setCitizenReg({ ...citizenReg, houseId: e.target.value })}
                          placeholder="Leave blank for auto-assignment"
                          className="field font-mono"
                        />
                      </Field>
                      <Field label="Address & Landmark" required>
                        <input
                          type="text"
                          value={citizenReg.address}
                          onChange={(e) => setCitizenReg({ ...citizenReg, address: e.target.value })}
                          placeholder="e.g. House #45, Near Kairangala Hillside Bend"
                          className="field"
                          required
                        />
                      </Field>
                      <Field label="Covering Fire Safety Department" required>
                        <select
                          value={citizenReg.deptId}
                          onChange={(e) => setCitizenReg({ ...citizenReg, deptId: e.target.value })}
                          className="field"
                        >
                          {fireDepts.map((d) => (
                            <option key={d.dept_id} value={d.dept_id}>
                              {d.dept_id} — {d.dept_name.split('/')[0]} ({d.coverage_zone.split('-')[0]})
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Set Password" required>
                        <input
                          type="password"
                          value={citizenReg.password}
                          onChange={(e) => setCitizenReg({ ...citizenReg, password: e.target.value })}
                          placeholder="Choose a secure password"
                          className="field"
                          required
                        />
                      </Field>
                    </div>

                    <div className="mt-3">
                      <Field label="Household Vulnerability & Occupant Notes">
                        <input
                          type="text"
                          value={citizenReg.notes}
                          onChange={(e) => setCitizenReg({ ...citizenReg, notes: e.target.value })}
                          placeholder="e.g. Elderly resident, ground floor bedroom, LPG connection"
                          className="field"
                        />
                      </Field>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="font-mono text-[9px] text-ink-400">
                        Registration saves directly to <code className="text-ink-700">houses_citizens</code> table and links to selected Fire Station.
                      </p>
                      <button type="submit" disabled={loading} className="btn btn-emerald px-5 py-2.5">
                        <UserPlus className="h-3.5 w-3.5" />
                        {loading ? 'Creating Account...' : 'Complete Registration & Enter'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* FIRE SAFETY DEPARTMENT STRICT LOGIN */}
            {role === 'officer' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-critical-soft text-critical">
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="font-display text-[14px] font-extrabold text-ink-900">
                        Fire Department Verified Station Credentials
                      </h3>
                      <p className="font-mono text-[8.5px] uppercase tracking-wider text-ink-400">
                        Strict Access · Self-Registration Disabled
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full border border-critical-ring bg-critical-soft px-2.5 py-0.5 font-mono text-[9px] font-bold text-critical-deep">
                    AUTHORIZED PERSONNEL ONLY
                  </span>
                </div>

                {/* Restricted Registration Disclaimer */}
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <strong className="font-semibold">Station Self-Registration Strictly Disabled:</strong> Fire Safety Department accounts are provisioned exclusively through State Civil Defense HQ. Public self-registration is prohibited.
                    </div>
                  </div>
                </div>

                <form onSubmit={handleOfficerLogin} className="mt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Station Badge / Login ID" required>
                      <input
                        type="text"
                        value={officerLogin.loginId}
                        onChange={(e) => setOfficerLogin({ ...officerLogin, loginId: e.target.value })}
                        placeholder="e.g. FIRE-04"
                        className="field font-mono uppercase"
                        required
                      />
                    </Field>
                    <Field label="Station Security Password" required>
                      <input
                        type="password"
                        value={officerLogin.password}
                        onChange={(e) => setOfficerLogin({ ...officerLogin, password: e.target.value })}
                        placeholder="Enter station password"
                        className="field"
                        required
                      />
                    </Field>
                  </div>

                  {/* Authorized Station Demo Credentials Box */}
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-ink-500">
                      Authorized Demo Station Credentials (Pre-Seeded in Database):
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setOfficerLogin({ loginId: 'FIRE-04', password: 'KavachFire#04' })}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left font-mono text-[10px] text-ink-700 hover:border-critical hover:text-critical shadow-xs"
                      >
                        <strong className="text-critical">FIRE-04</strong> / <span className="text-ink-500">KavachFire#04</span>
                        <span className="block text-[8.5px] text-ink-400">Sector 04: Kairangala &amp; Hillside</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOfficerLogin({ loginId: 'FIRE-07', password: 'KavachFire#07' })}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left font-mono text-[10px] text-ink-700 hover:border-critical hover:text-critical shadow-xs"
                      >
                        <strong className="text-critical">FIRE-07</strong> / <span className="text-ink-500">KavachFire#07</span>
                        <span className="block text-[8.5px] text-ink-400">Sector 07: Bantwal River Basin</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-[9px] text-ink-400">
                      Officers manage only citizens registered within their station's designated coverage zone.
                    </p>
                    <button type="submit" disabled={loading} className="btn btn-critical px-5 py-2.5">
                      <BadgeCheck className="h-4 w-4" />
                      {loading ? 'Verifying...' : 'Launch Station Command Console'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Error & Success Messages */}
            {error && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-critical-ring bg-critical-soft px-3 py-2 text-[11px] font-semibold text-critical-deep">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-safe-ring bg-safe-soft px-3 py-2 text-[11px] font-semibold text-safe-deep">
                <Check className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3 text-safe" /> Persistent SQLite Engine · Active
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDbModalOpen(true)}
              className="inline-flex items-center gap-1 font-semibold text-telemetry-deep transition-colors hover:text-ink-900"
            >
              <Database className="h-3 w-3" /> Inspect Database Records
            </button>
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-1 font-semibold text-ink-600 transition-colors hover:text-ink-900"
            >
              <RadioTower className="h-3 w-3" /> System Architecture &amp; Field Portal <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </footer>
      </div>

      <StoredRecordsModal
        open={dbModalOpen}
        onClose={() => setDbModalOpen(false)}
        defaultTable="houses_citizens"
      />
    </div>
  )
}
