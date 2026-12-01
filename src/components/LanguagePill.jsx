import { LANGUAGES } from '../lib/i18n'
import { useSettings } from '../lib/settings'

export default function LanguagePill({ className = '' }) {
  const { settings, update } = useSettings()

  return (
    <div
      className={`inline-flex flex-wrap items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-sm ${className}`}
      role="group"
      aria-label="Select language"
    >
      {LANGUAGES.map((language) => {
        const active = settings.language === language.id
        return (
          <button
            key={language.id}
            type="button"
            onClick={() => update({ language: language.id })}
            aria-pressed={active}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold leading-none transition-colors duration-150 ${
              active
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            } ${language.id === 'en' ? '' : 'font-kn'}`}
          >
            {language.native}
          </button>
        )
      })}
    </div>
  )
}
