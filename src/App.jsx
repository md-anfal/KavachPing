import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, LogOut, Settings2, ShieldCheck, Volume2, VolumeX } from 'lucide-react'
import CommandCenter from './components/command/CommandCenter'
import Portal from './components/portal/Portal'
import SettingsSheet from './components/SettingsSheet'
import RoleGateway from './components/gateway/RoleGateway'
import CitizenHome from './components/citizen/CitizenHome'
import LanguagePill from './components/LanguagePill'
import { ensureAudio, playAcknowledge, playAlarm, setMuted } from './lib/audio'
import { SECTOR } from './lib/data'
import { useSettings, useT } from './lib/settings'

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-900">
        <span className="pointer-events-none absolute -inset-1 -z-10 rounded-xl bg-critical/20 blur-md" aria-hidden="true" />
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M12 3.2l6.5 2.6v5.4c0 4.2-2.7 7.3-6.5 8.6-3.8-1.3-6.5-4.4-6.5-8.6V5.8L12 3.2z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M9 12h1.9l1-2.2 1.4 4.3 1-2.1H16" fill="none" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-safe ring-2 ring-white" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-[15px] font-extrabold leading-none tracking-tight text-ink-900">KavachPing</span>
          <span className="rounded border border-slate-200 bg-slate-50 px-1 py-px font-mono text-[8px] leading-none text-ink-400">v1.4</span>
        </div>
        <p className="mt-1 font-mono text-[8px] uppercase leading-none tracking-[0.13em] text-ink-400">
          Civil defense &amp; fire safety mesh
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const { settings, update } = useSettings()
  const t = useT()
  const [session, setSession] = useState(null)
  const [view, setView] = useState('gateway')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [sos, setSos] = useState(null)
  const audioOn = settings.sound

  useEffect(() => {
    setMuted(!settings.sound)
  }, [settings.sound])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [session, view])

  const toggleAudio = () => {
    const next = !audioOn
    update({ sound: next })
    setMuted(!next)
    if (next) {
      ensureAudio()
      playAcknowledge()
    }
  }

  const handleSos = useCallback((nodeId) => {
    setSos({ nodeId, ts: Date.now() })
    ensureAudio()
    playAlarm('collapse')
  }, [])

  const signOut = () => {
    setSession(null)
    setSos(null)
    setView('gateway')
  }

  let content = null

  if (!session) {
    content =
      view === 'portal' ? (
        <div className="min-h-screen bg-canvas">
          <div className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
              <button type="button" onClick={() => setView('gateway')} className="btn btn-ghost px-3 py-1.5 text-[11px]">
                <ArrowLeft className="h-3.5 w-3.5" /> {t('gateway.back')}
              </button>
              <LanguagePill />
            </div>
          </div>
          <Portal onOpenCommand={() => setView('gateway')} />
        </div>
      ) : (
        <RoleGateway
          onEnter={setSession}
          onOpenSetup={() => setSettingsOpen(true)}
          onOpenPortal={() => setView('portal')}
        />
      )
  } else if (session.role === 'citizen') {
    content = (
      <CitizenHome
        profile={session}
        sos={sos}
        onSos={handleSos}
        onSwitch={signOut}
        onOpenSetup={() => setSettingsOpen(true)}
      />
    )
  } else {
    content = (
      <div className="min-h-screen bg-canvas">
        {settings.grid && (
          <div className="pointer-events-none fixed inset-0 -z-10 grid-fade opacity-70" aria-hidden="true" />
        )}

        <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <div className="h-[3px] bg-gradient-to-r from-critical via-warn to-telemetry" aria-hidden="true" />
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-5">
            <BrandMark />
            <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-500 sm:inline-flex">
              <ShieldCheck className="h-3 w-3 text-critical" />
              {session.sector}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400 xl:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-safe" />
                {t('nav.offline')}
              </span>
              <LanguagePill className="hidden md:inline-flex" />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t('nav.settings')}
                aria-haspopup="dialog"
                className="btn btn-ghost px-2.5 py-1.5 text-[10px] text-ink-500"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('nav.settings')}</span>
              </button>
              <button
                type="button"
                onClick={toggleAudio}
                aria-pressed={audioOn}
                aria-label={audioOn ? t('nav.audioMute') : t('nav.audioEnable')}
                className={`btn px-2.5 py-1.5 text-[10px] ${audioOn ? 'border-safe bg-safe-soft text-safe-deep' : 'btn-ghost text-ink-500'}`}
              >
                {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{audioOn ? t('nav.audioOn') : t('nav.audioOff')}</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="btn btn-ghost px-2.5 py-1.5 text-[10px] text-ink-500"
                aria-label={t('gateway.back')}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] px-3 pb-12 pt-3 sm:px-5">
          <CommandCenter
            session={session}
            audioOn={audioOn}
            onToggleAudio={toggleAudio}
            mode={settings.connectionMode}
            onModeChange={(next) => update({ connectionMode: next })}
            sosSignal={sos}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <p className="mt-3 text-center font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-300">
            {SECTOR.code} · {SECTOR.station} · {t('footer.local')}
          </p>
        </main>
      </div>
    )
  }

  return (
    <>
      {content}
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
