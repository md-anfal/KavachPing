import { useState } from 'react'
import { ArrowRight, CornerDownRight, MapPin, Navigation, Radar, Volume2 } from 'lucide-react'
import { useT } from '../../lib/settings'
import { ensureAudio, playAcknowledge } from '../../lib/audio'

const NODE_ROUTES = {
  'NODE-01': {
    x: 610,
    y: 120,
    path: 'M265 345 L265 180 L610 180 L610 120',
    eta: '180m · 1 min drive',
    nextTurn: 'Turn right onto Hillside Lane',
    dest: 'House #14 — Hillside Lane',
    steps: [
      { icon: 'straight', text: 'Head North on School Cross', dist: '65m' },
      { icon: 'turn_right', text: 'Turn right onto Hillside Lane', dist: '85m' },
      { icon: 'pin', text: 'Arrive at House #14 (NODE-01)', dist: '30m', dest: true },
    ],
  },
  'NODE-02': {
    x: 365,
    y: 180,
    path: 'M265 345 L265 180 L365 180',
    eta: '95m · 1 min walk',
    nextTurn: 'Turn right onto Hillside Lane',
    dest: 'House #16 — Hillside Lane',
    steps: [
      { icon: 'straight', text: 'Head North on School Cross', dist: '55m' },
      { icon: 'turn_right', text: 'Turn right onto Hillside Lane', dist: '40m', dest: true },
    ],
  },
  'NODE-03': {
    x: 585,
    y: 345,
    path: 'M265 345 L585 345',
    eta: '110m · 1 min drive',
    nextTurn: 'Continue East on Temple Road',
    dest: 'House #08 — Temple Road',
    steps: [
      { icon: 'straight', text: 'Head East on Temple Road', dist: '110m', dest: true },
    ],
  },
  'NODE-04': {
    x: 485,
    y: 85,
    path: 'M265 345 L265 180 L485 180 L485 85',
    eta: '195m · 2 min drive',
    nextTurn: 'Turn left onto River View Rd',
    dest: 'House #22 — River View Rd',
    steps: [
      { icon: 'straight', text: 'Head North on School Cross', dist: '65m' },
      { icon: 'turn_right', text: 'Turn right onto Hillside Lane', dist: '75m' },
      { icon: 'pin', text: 'Turn left onto River View Rd (NODE-04)', dist: '55m', dest: true },
    ],
  },
  'NODE-05': {
    x: 170,
    y: 180,
    path: 'M265 345 L265 180 L170 180',
    eta: '120m · 1 min drive',
    nextTurn: 'Turn left onto Main Market Rd',
    dest: 'House #31 — School Cross',
    steps: [
      { icon: 'straight', text: 'Head North on School Cross', dist: '65m' },
      { icon: 'pin', text: 'Turn left onto Main Market Rd (NODE-05)', dist: '55m', dest: true },
    ],
  },
  'NODE-06': {
    x: 375,
    y: 430,
    path: 'M265 345 L265 430 L375 430',
    eta: '160m · 1 min drive',
    nextTurn: 'Head South to Gov School Shelter',
    dest: 'Gov School Relief Shelter',
    steps: [
      { icon: 'straight', text: 'Head South on School Cross', dist: '75m' },
      { icon: 'pin', text: 'Turn left to Gov School Shelter (NODE-06)', dist: '85m', dest: true },
    ],
  },
}

export default function NavigationMapView({ nodes, selectedId, onSelect, rssiFor }) {
  const t = useT()
  const [meshVisible, setMeshVisible] = useState(true)
  const [voiceActive, setVoiceActive] = useState(false)

  const currentId = NODE_ROUTES[selectedId] ? selectedId : 'NODE-01'
  const route = NODE_ROUTES[currentId]
  const activeNode = nodes.find((n) => n.id === currentId) || nodes[0]
  const rssiVal = activeNode ? rssiFor(activeNode) : -42

  const handleVoiceToggle = () => {
    const next = !voiceActive
    setVoiceActive(next)
    ensureAudio()
    playAcknowledge()
    if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        const utter = new SpeechSynthesisUtterance(
          `Offline navigation started. ${route.nextTurn}. Distance ${route.eta}.`
        )
        window.speechSynthesis.speak(utter)
      } catch {
        /* ignore speech synthesis unavailability */
      }
    }
  }

  const getPinStyle = (nodeId) => {
    const found = nodes.find((n) => n.id === nodeId)
    const status = found?.sensor_status || 'SAFE'
    if (status === 'LANDSLIDE_ALERT' || status === 'COLLAPSE_ALERT' || status === 'CITIZEN_SOS') {
      return { color: '#EF4444', badgeBg: '#FEF2F2', badgeText: '#930013', label: `${nodeId} · SOS`, pulsing: true }
    }
    if (status === 'GAS_ALERT') {
      return { color: '#F59E0B', badgeBg: '#FFFBEB', badgeText: '#784B00', label: `${nodeId} · GAS`, pulsing: true }
    }
    if (status === 'RESCUE_DISPATCHED') {
      return { color: '#2563EB', badgeBg: '#DBE1FF', badgeText: '#002A78', label: `${nodeId} · LOCK`, pulsing: false }
    }
    return {
      color: '#10B981',
      badgeBg: nodeId === 'NODE-06' ? '#ECFDF5' : '#FFFFFF',
      badgeText: '#005236',
      label: nodeId === 'NODE-06' ? 'NODE-06 · Shelter' : nodeId,
      pulsing: false,
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT (8 cols): Interactive Neighborhood Vector Street & ESP-NOW Map */}
      <section className="lg:col-span-8 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-headline text-lg font-bold text-light-on-surface">{t('map.gridTitle')}</h2>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-semibold">
              {t('map.gridBadge')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMeshVisible((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              meshVisible
                ? 'bg-light-primary-container text-light-on-primary-container border-light-primary'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            <span>{meshVisible ? t('map.meshLinksOn') : t('map.meshLinksOff')}</span>
          </button>
        </div>

        {/* Vector Street & ESP32 Node Map */}
        <div className="w-full rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden">
          <svg className="w-full h-auto block" viewBox="0 0 800 500" fill="none" aria-label="Sector 04 tactical street map">
            <rect width="800" height="500" fill="#F8FAFC" />
            <path d="M560 0H800V190C740 185 680 155 640 110C600 65 580 30 560 0Z" fill="#ECFDF5" />
            <path d="M0 370C95 365 170 400 220 455L255 500H0V370Z" fill="#EFF6FF" />

            {/* Blocks */}
            <rect x="95" y="70" width="140" height="80" rx="10" fill="#F1F5F9" />
            <rect x="295" y="70" width="160" height="80" rx="10" fill="#F1F5F9" />
            <rect x="95" y="210" width="140" height="110" rx="10" fill="#F1F5F9" />
            <rect x="295" y="210" width="160" height="110" rx="10" fill="#F1F5F9" />
            <rect x="515" y="210" width="175" height="110" rx="10" fill="#F1F5F9" />
            <rect x="295" y="365" width="160" height="90" rx="10" fill="#F1F5F9" />

            {/* Roads */}
            <path d="M0 180H800" stroke="#FFFFFF" strokeWidth="22" />
            <path d="M0 180H800" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M0 345H800" stroke="#FFFFFF" strokeWidth="18" />
            <path d="M0 345H800" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M265 0V500" stroke="#FFFFFF" strokeWidth="22" />
            <path d="M265 0V500" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M485 0V500" stroke="#FFFFFF" strokeWidth="18" />
            <path d="M485 0V500" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M715 180V500" stroke="#FFFFFF" strokeWidth="16" />
            <path d="M715 180V500" stroke="#CBD5E1" strokeWidth="1.5" />

            {/* Street Labels */}
            <text x="530" y="162" fill="#475569" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">Hillside Lane</text>
            <text x="55" y="162" fill="#475569" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">Main Market Rd</text>
            <text x="625" y="349" fill="#475569" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">Temple Road</text>
            <text x="278" y="310" fill="#475569" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600" transform="rotate(-90 278 310)">School Cross</text>
            <text x="498" y="135" fill="#475569" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600" transform="rotate(-90 498 135)">River View Rd</text>

            {/* ESP-NOW Mesh Links */}
            {meshVisible && (
              <g stroke="#64748B" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.65">
                <line x1="265" y1="345" x2="365" y2="180" />
                <line x1="365" y1="180" x2="610" y2="120" />
                <line x1="265" y1="345" x2="170" y2="180" />
                <line x1="265" y1="345" x2="585" y2="345" />
                <line x1="485" y1="180" x2="485" y2="85" />
                <line x1="365" y1="180" x2="485" y2="85" />
                <line x1="265" y1="345" x2="375" y2="430" />
              </g>
            )}

            {/* Active Route Polyline */}
            <path d={route.path} stroke="#2563EB" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d={route.path} stroke="#FFFFFF" strokeWidth="2" strokeDasharray="6 8" strokeLinecap="round" className="animate-dash" />

            {/* Fire Station Origin */}
            <g transform="translate(265, 345)">
              <circle cx="0" cy="0" r="16" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3" />
              <text x="0" y="4" textAnchor="middle" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="11" fontWeight="700">FS</text>
              <rect x="-56" y="22" width="112" height="22" rx="11" fill="#0F172A" />
              <text x="0" y="37" textAnchor="middle" fill="#FFFFFF" fontFamily="Instrument Sans, sans-serif" fontSize="11" fontWeight="600">Fire Station S-04</text>
            </g>

            {/* Interactive Node Pins */}
            {Object.entries(NODE_ROUTES).map(([nodeId, info]) => {
              const st = getPinStyle(nodeId)
              const isSelected = currentId === nodeId
              const badgeAbove = info.y < 250
              return (
                <g
                  key={nodeId}
                  className="cursor-pointer"
                  onClick={() => onSelect(nodeId)}
                  transform={`translate(${info.x}, ${info.y})`}
                >
                  {(st.pulsing || isSelected) && (
                    <circle cx="0" cy="0" r="20" fill={st.color} fillOpacity="0.22" className="pulse-ring" />
                  )}
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 15 : 12}
                    fill={st.color}
                    stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={isSelected ? 3 : 2.5}
                  />
                  <text x="0" y="4" textAnchor="middle" fill={st.color === '#F59E0B' ? '#0F172A' : '#FFFFFF'} fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
                    {nodeId.replace('NODE-', '')}
                  </text>
                  <rect
                    x="-54"
                    y={badgeAbove ? -36 : 18}
                    width="108"
                    height="20"
                    rx="10"
                    fill={st.badgeBg}
                    stroke={st.color === '#10B981' ? '#CBD5E1' : st.color}
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y={badgeAbove ? -22 : 32}
                    textAnchor="middle"
                    fill={st.badgeText}
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    {st.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        {/* Map Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-light-on-surface-variant">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-light-primary" /> {t('map.legendFire')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-critical-red" /> {t('map.legendSos')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-caution-amber" /> {t('map.legendGas')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-safe-emerald" /> {t('map.legendSafe')}
            </span>
          </div>
          <span className="font-mono text-[11px]">{t('map.tapHint')}</span>
        </div>
      </section>

      {/* RIGHT (4 cols): Turn-by-Turn Navigation & Node Switcher */}
      <section className="lg:col-span-4 flex flex-col gap-5">
        <article className="rounded-2xl bg-light-primary text-light-on-primary p-5 shadow-[0_12px_28px_-6px_rgba(37,99,235,0.28)] flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-light-on-primary text-light-primary flex items-center justify-center shrink-0">
              <CornerDownRight className="w-7 h-7" />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-xs opacity-90">{route.eta}</span>
              <h2 className="font-headline text-xl font-bold leading-snug">{route.nextTurn}</h2>
            </div>
          </div>

          <div className="pt-3 border-t border-light-on-primary/25 flex items-center justify-between gap-2">
            <span className="text-xs font-medium">{t('map.targetLabel', { id: currentId, house: route.dest })}</span>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-light-on-primary text-light-primary font-bold tabular-nums">
              {rssiVal} dBm
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-base font-bold text-light-on-surface">{t('map.directionsTitle')}</h2>
            <span className="font-mono text-xs text-light-primary font-semibold">{t('map.offlineRoute')}</span>
          </header>

          <ol className="flex flex-col gap-2.5">
            {route.steps.map((step, i) => (
              <li
                key={i}
                className={`flex items-start gap-3 p-3 rounded-xl ${
                  step.dest
                    ? 'bg-critical-tint border border-critical-red text-on-critical-tint'
                    : 'bg-light-surface-container-low text-light-on-surface'
                }`}
              >
                {step.dest ? (
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-light-primary shrink-0 mt-0.5" />
                )}
                <div className="flex-1 flex items-center justify-between gap-2 text-xs font-medium">
                  <span>{step.text}</span>
                  <span className="font-mono tabular-nums opacity-80">{step.dist}</span>
                </div>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={handleVoiceToggle}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-light-primary text-light-on-primary text-sm font-semibold shadow-sm hover:opacity-95"
          >
            {voiceActive ? <Volume2 className="w-4 h-4" /> : <Navigation className="w-4 h-4" />}
            <span>{voiceActive ? t('map.voiceActive') : t('map.startVoice')}</span>
          </button>
        </article>

        <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3">
          <h2 className="font-headline text-sm font-bold text-light-on-surface">{t('map.switchDest')}</h2>
          <div className="grid grid-cols-3 gap-2">
            {Object.keys(NODE_ROUTES).map((id) => {
              const st = getPinStyle(id)
              const active = id === currentId
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelect(id)}
                  className={`px-2.5 py-2 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  {id}
                </button>
              )
            })}
          </div>
        </article>
      </section>
    </div>
  )
}
