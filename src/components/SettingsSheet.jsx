import { useEffect } from 'react'
import { X } from 'lucide-react'
import { LANGUAGES } from '../lib/i18n'
import { useSettings, useT } from '../lib/settings'
import { ensureAudio, playAcknowledge, setMuted } from '../lib/audio'

function SwitchToggle({ checked, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-150 ${
        checked ? 'bg-light-primary' : 'bg-light-surface-container-high'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-6 bg-light-on-primary' : 'translate-x-1 bg-light-surface-container-lowest'
        }`}
      />
    </button>
  )
}

export default function SettingsSheet({ open, onClose }) {
  const { settings, update } = useSettings()
  const t = useT()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  const toggleSound = () => {
    const next = !settings.sound
    update({ sound: next })
    setMuted(!next)
    if (next) {
      ensureAudio()
      playAcknowledge()
    }
  }

  return (
    <div className="fixed inset-0 z-[80] bg-ink-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="relative w-full max-w-[640px] max-h-[92vh] overflow-y-auto bg-light-surface-container-lowest rounded-[20px] border border-light-outline-variant shadow-lift p-6 sm:p-8 flex flex-col gap-6 animate-rise"
      >
        {/* Modal Header */}
        <header className="flex items-start justify-between gap-4 pb-4 border-b border-light-outline-variant">
          <div>
            <h1 id="settings-modal-title" className="font-headline text-[22px] font-bold text-light-on-surface">
              {t('settings.title')}
            </h1>
            <p className="text-sm text-light-on-surface-variant mt-0.5">{t('settings.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('settings.close')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Section 1: Language Selection Cards */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline text-base font-bold text-light-on-surface">{t('settings.language')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {LANGUAGES.map((lang) => {
              const active = settings.language === lang.id
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => update({ language: lang.id })}
                  className={`p-3.5 rounded-xl text-left flex flex-col gap-0.5 transition-colors ${
                    active
                      ? 'border-2 border-light-primary bg-light-primary-container'
                      : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                  }`}
                >
                  <span
                    className={`font-headline text-base font-semibold ${
                      active ? 'text-light-on-primary-container' : 'text-light-on-surface'
                    } ${lang.id === 'en' ? '' : 'font-kn'}`}
                  >
                    {lang.native}
                  </span>
                  <span className={`text-xs font-semibold ${active ? 'text-light-on-primary-container' : 'text-light-on-surface-variant'}`}>
                    {lang.id === 'en' ? t('settings.languageDefault') : lang.label}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Section 2: Accessibility & Comfort */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline text-base font-bold text-light-on-surface">{t('settings.a11yTitle')}</h2>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-light-on-surface">{t('a11y.largeText')}</span>
                <span className="text-xs text-light-on-surface-variant">{t('a11y.largeTextHint')}</span>
              </div>
              <SwitchToggle checked={settings.largeText} onToggle={() => update({ largeText: !settings.largeText })} />
            </div>

            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-light-on-surface">{t('a11y.highContrast')}</span>
                <span className="text-xs text-light-on-surface-variant">{t('a11y.highContrastHint')}</span>
              </div>
              <SwitchToggle checked={settings.highContrast} onToggle={() => update({ highContrast: !settings.highContrast })} />
            </div>

            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-light-on-surface">{t('settings.sound')}</span>
                <span className="text-xs text-light-on-surface-variant">{t('settings.soundHint')}</span>
              </div>
              <SwitchToggle checked={settings.sound} onToggle={toggleSound} />
            </div>
          </div>
        </section>

        {/* Section 3: Hardware Connection Mode */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline text-base font-bold text-light-on-surface">{t('settings.hardwareTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => update({ connectionMode: 'sim' })}
              className={`p-3.5 rounded-xl text-left flex flex-col gap-1 transition-colors ${
                settings.connectionMode === 'sim'
                  ? 'border-2 border-light-primary bg-light-primary-container'
                  : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
              }`}
            >
              <span
                className={`font-headline text-sm font-bold ${
                  settings.connectionMode === 'sim' ? 'text-light-on-primary-container' : 'text-light-on-surface'
                }`}
              >
                {t('mode.sim')}
              </span>
              <span
                className={`text-xs ${
                  settings.connectionMode === 'sim' ? 'text-light-on-primary-container' : 'text-light-on-surface-variant'
                }`}
              >
                {t('mode.simHint')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => update({ connectionMode: 'live' })}
              className={`p-3.5 rounded-xl text-left flex flex-col gap-1 transition-colors ${
                settings.connectionMode === 'live'
                  ? 'border-2 border-light-primary bg-light-primary-container'
                  : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
              }`}
            >
              <span
                className={`font-headline text-sm font-bold ${
                  settings.connectionMode === 'live' ? 'text-light-on-primary-container' : 'text-light-on-surface'
                }`}
              >
                {t('mode.live')}
              </span>
              <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">192.168.4.1 · /api/esp32</span>
            </button>
          </div>
        </section>

        {/* Modal Footer */}
        <footer className="pt-3 flex items-center justify-end border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded-xl bg-light-primary text-light-on-primary text-sm font-semibold shadow-sm hover:opacity-95"
          >
            {t('settings.saveBtn')}
          </button>
        </footer>
      </div>
    </div>
  )
}
