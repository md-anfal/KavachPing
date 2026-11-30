import { useEffect } from 'react'
import {
  Check,
  Contrast,
  Cpu,
  Grid3X3,
  Languages,
  LayoutTemplate,
  RotateCcw,
  Settings2,
  Sparkles,
  Type,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react'
import { LANGUAGES } from '../lib/i18n'
import { SECTOR } from '../lib/data'
import { useSettings, useT } from '../lib/settings'
import { ensureAudio, playAcknowledge, setMuted } from '../lib/audio'
import { Toggle } from './ui'

function Section({ icon: Icon, title, hint, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-canvas-sunken">
          <Icon className="h-3.5 w-3.5 text-ink-500" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[12.5px] font-bold tracking-tight text-ink-900">{title}</p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-ink-400">{hint}</p>
          <div className="mt-2">{children}</div>
        </div>
      </div>
    </section>
  )
}

function ToggleRow({ icon: Icon, title, hint, checked, onChange, labelOn, labelOff }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-canvas-sunken">
          <Icon className="h-3.5 w-3.5 text-ink-500" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[12.5px] font-bold tracking-tight text-ink-900">{title}</p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-ink-400">{hint}</p>
        </div>
      </div>
      <Toggle checked={checked} onChange={onChange} labelOn={labelOn} labelOff={labelOff} />
    </div>
  )
}

export default function SettingsSheet({ open, onClose }) {
  const { settings, update, reset } = useSettings()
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

  const testAudio = () => {
    ensureAudio()
    if (!settings.sound) update({ sound: true })
    setMuted(false)
    playAcknowledge()
  }

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-ink-900/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-label={t('settings.close')}
        tabIndex={-1}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('settings.title')}
        className="sheet-in relative flex h-full w-full max-w-[430px] flex-col border-l border-slate-200 bg-canvas shadow-lift"
      >
        <div className="h-[3px] shrink-0 bg-gradient-to-r from-critical via-warn to-telemetry" aria-hidden="true" />
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-canvas-sunken">
              <Settings2 className="h-4 w-4 text-ink-600" />
            </span>
            <div>
              <p className="eyebrow">{t('settings.eyebrow')}</p>
              <h2 className="mt-0.5 font-display text-[15px] font-extrabold tracking-tight text-ink-900">
                {t('settings.title')}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 p-1.5 text-ink-400 transition-colors hover:bg-slate-50 hover:text-ink-700"
            aria-label={t('settings.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="scroll-thin flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3.5">
          <p className="px-0.5 text-[10.5px] leading-relaxed text-ink-400">{t('settings.subtitle')}</p>

          <Section icon={Languages} title={t('settings.language')} hint={t('settings.languageHint')}>
            <div className="grid grid-cols-2 gap-1.5">
              {LANGUAGES.map((language) => {
                const active = settings.language === language.id
                return (
                  <button
                    key={language.id}
                    type="button"
                    onClick={() => update({ language: language.id })}
                    aria-pressed={active}
                    className={`group relative rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-ink-900 bg-ink-900 text-white'
                        : 'border-slate-200 bg-white text-ink-600 hover:border-slate-300 hover:bg-canvas-sunken'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span className={`text-[13px] font-bold ${language.id === 'en' ? '' : 'font-kn'}`}>
                        {language.native}
                      </span>
                      {active && <Check className="h-3 w-3 text-safe" />}
                    </span>
                    <span
                      className={`mt-0.5 block truncate font-mono text-[8px] uppercase tracking-[0.08em] ${
                        active ? 'text-white/55' : 'text-ink-300'
                      } ${language.id === 'en' ? '' : 'font-kn'}`}
                    >
                      {language.sample}
                    </span>
                  </button>
                )
              })}
            </div>
          </Section>

          <p className="px-1 pt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-400">{t('a11y.section')}</p>

          <ToggleRow
            icon={Type}
            title={t('a11y.largeText')}
            hint={t('a11y.largeTextHint')}
            checked={settings.largeText}
            onChange={(next) => update({ largeText: next })}
            labelOn={t('settings.on')}
            labelOff={t('settings.off')}
          />

          <ToggleRow
            icon={Contrast}
            title={t('a11y.highContrast')}
            hint={t('a11y.highContrastHint')}
            checked={settings.highContrast}
            onChange={(next) => update({ highContrast: next })}
            labelOn={t('settings.on')}
            labelOff={t('settings.off')}
          />

          <ToggleRow
            icon={Volume2}
            title={t('settings.sound')}
            hint={t('settings.soundHint')}
            checked={settings.sound}
            onChange={toggleSound}
            labelOn={t('settings.on')}
            labelOff={t('settings.off')}
          />
          <button
            type="button"
            onClick={testAudio}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-500 transition-colors hover:border-slate-300 hover:text-ink-800"
          >
            <Volume2 className="h-3 w-3" /> {t('settings.testAudio')}
          </button>

          <Section icon={Cpu} title={t('mode.title')} hint={`${t('mode.sim')} · ${t('mode.live')}`}>
            <div className="space-y-1.5">
              {[
                {
                  id: 'sim',
                  label: t('mode.sim'),
                  hint: 'Deterministic sensor feed · no hardware needed',
                  icon: Sparkles,
                },
                {
                  id: 'live',
                  label: t('mode.live'),
                  hint: `${SECTOR.gateway.replace('ws://', '')} · joins KavachPing_Alert AP`,
                  icon: WifiOff,
                },
              ].map((option) => {
                const active = settings.connectionMode === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => update({ connectionMode: option.id })}
                    aria-pressed={active}
                    className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-telemetry bg-telemetry-soft'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        active ? 'border-telemetry bg-telemetry text-white' : 'border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-display text-[12px] font-bold tracking-tight text-ink-900">
                        <option.icon className={`h-3.5 w-3.5 ${active ? 'text-telemetry-deep' : 'text-ink-400'}`} />
                        {option.label}
                      </span>
                      <span className="mt-0.5 block font-mono text-[8.5px] leading-snug tracking-[0.02em] text-ink-400">
                        {option.hint}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Section>

          <ToggleRow
            icon={Sparkles}
            title={t('settings.motion')}
            hint={t('settings.motionHint')}
            checked={settings.motion}
            onChange={(next) => update({ motion: next })}
            labelOn={t('settings.on')}
            labelOff={t('settings.off')}
          />

          <Section icon={LayoutTemplate} title={t('settings.density')} hint={t('settings.densityHint')}>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-canvas-sunken p-0.5">
              {[
                { id: 'comfortable', label: t('settings.comfortable') },
                { id: 'compact', label: t('settings.compact') },
              ].map((option) => {
                const active = settings.density === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => update({ density: option.id })}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
                      active
                        ? 'border border-slate-200 bg-white text-ink-900 shadow-sm'
                        : 'border border-transparent text-ink-400 hover:text-ink-700'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </Section>

          <ToggleRow
            icon={Grid3X3}
            title={t('settings.grid')}
            hint={t('settings.gridHint')}
            checked={settings.grid}
            onChange={(next) => update({ grid: next })}
            labelOn={t('settings.on')}
            labelOff={t('settings.off')}
          />

          <button
            type="button"
            onClick={() => {
              reset()
              setMuted(true)
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-[10.5px] font-semibold text-ink-500 transition-colors hover:border-critical-ring hover:bg-critical-soft hover:text-critical-deep"
          >
            <RotateCcw className="h-3 w-3" /> {t('settings.reset')}
          </button>
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-400">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-safe" /> {t('settings.saved')}
          </span>
          <span>{t('settings.version')}</span>
        </footer>
      </aside>
    </div>
  )
}
