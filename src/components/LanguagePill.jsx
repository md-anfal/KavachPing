import { Languages } from 'lucide-react'
import { LANGUAGES } from '../lib/i18n'
import { useSettings } from '../lib/settings'

export default function LanguagePill({ className = '' }) {
  const { settings, update } = useSettings()

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white p-1 shadow-sm ${className}`}
      role="group"
      aria-label="Language"
    >
      <Languages className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
      {LANGUAGES.map((language) => {
        const active = settings.language === language.id
        return (
          <button
            key={language.id}
            type="button"
            onClick={() => update({ language: language.id })}
            aria-pressed={active}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors ${
              active ? 'bg-ink-900 text-white' : 'text-ink-500 hover:bg-canvas-sunken hover:text-ink-800'
            }`}
          >
            <span className={language.id === 'en' ? '' : 'font-kn'}>{language.native}</span>
          </button>
        )
      })}
    </div>
  )
}
