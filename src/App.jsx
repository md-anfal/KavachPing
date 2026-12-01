import { useEffect, useState } from 'react'
import { ArrowLeft, LogOut, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react'
import CommandCenter from './components/command/CommandCenter'
import Portal from './components/portal/Portal'
import SettingsSheet from './components/SettingsSheet'
import RoleGateway from './components/gateway/RoleGateway'
import CitizenHome from './components/citizen/CitizenHome'
import LanguagePill from './components/LanguagePill'
import { ensureAudio, playAcknowledge, setMuted } from './lib/audio'
import { clearAuthSession, loadAuthSession } from './lib/api'
import { useSettings, useT } from './lib/settings'

function BrandMark() {
  const t = useT()
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-xl bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M12 2.5L4.5 5.8V11.4C4.5 16.4 7.7 20.9 12 22.3C16.3 20.9 19.5 16.4 19.5 11.4V5.8L12 2.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M7.5 12H9.8L11.2 9.2L13 14.8L14.4 12H16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div>
        <p className="font-headline text-base font-bold leading-tight text-light-on-surface">{t('brand.name')}</p>
        <p className="text-[11px] text-light-on-surface-variant">{t('brand.subtitle')}</p>
      </div>
    </div>
  )
}

export default function App() {
  const { settings, update } = useSettings()
  const t = useT()
  const [session, setSession] = useState(() => loadAuthSession()?.session || null)
  const [view, setView] = useState('gateway')
  const [settingsOpen, setSettingsOpen] = useState(false)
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

  const signOut = () => {
    clearAuthSession()
    setSession(null)
    setView('gateway')
  }

  let content = null

  if (!session) {
    content =
      view === 'portal' ? (
        <div className="min-h-screen bg-light-surface">
          <div className="sticky top-0 z-40 border-b border-light-outline-variant bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
              <button type="button" onClick={() => setView('gateway')} className="btn btn-ghost px-3 py-1.5 text-xs">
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
        onSwitch={signOut}
        onOpenSetup={() => setSettingsOpen(true)}
      />
    )
  } else {
    content = (
      <div className="min-h-screen bg-light-surface text-light-on-surface">
        <header className="sticky top-0 z-40 border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <BrandMark />

            <div className="flex flex-wrap items-center gap-2">
              <LanguagePill />

              <button
                type="button"
                onClick={toggleAudio}
                aria-pressed={audioOn}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full border text-xs font-semibold transition-colors ${
                  audioOn
                    ? 'bg-safe-tint border-safe-emerald text-on-safe-tint'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{audioOn ? t('nav.audioOn') : t('nav.audioOff')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold hover:bg-light-surface-container-low"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-light-primary" />
                <span className="hidden sm:inline">{t('nav.settings')}</span>
              </button>

              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface text-xs font-semibold"
                title={t('gateway.back')}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('gateway.back')}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 pb-10">
          <CommandCenter
            session={session}
            audioOn={audioOn}
            onToggleAudio={toggleAudio}
            onOpenSettings={() => setSettingsOpen(true)}
          />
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
