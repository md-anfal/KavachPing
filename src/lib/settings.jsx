import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { translate } from './i18n'

export const DEFAULT_SETTINGS = {
  language: 'en',
  sound: false,
  motion: true,
  density: 'comfortable',
  grid: true,
  largeText: false,
  highContrast: false,
  connectionMode: 'sim',
}

const STORAGE_KEY = 'kavachping.settings.v3'
const LANG_IDS = ['en', 'kn', 'hi', 'tcy']
const SettingsContext = createContext(null)

function loadSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language: LANG_IDS.includes(parsed.language) ? parsed.language : 'en',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      connectionMode: parsed.connectionMode === 'live' ? 'live' : 'sim',
      largeText: Boolean(parsed.largeText),
      highContrast: Boolean(parsed.highContrast),
      sound: Boolean(parsed.sound),
      motion: parsed.motion === undefined ? true : Boolean(parsed.motion),
      grid: parsed.grid === undefined ? true : Boolean(parsed.grid),
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      /* storage blocked — preferences stay in memory for this session */
    }
    const root = document.documentElement
    root.lang = settings.language === 'en' ? 'en-IN' : `${settings.language}-IN`
    root.dataset.density = settings.density
    root.dataset.largeText = String(settings.largeText)
    root.dataset.contrast = settings.highContrast ? 'high' : 'normal'
    root.classList.toggle('motion-off', !settings.motion)
  }, [settings])

  const update = useCallback((patch) => setSettings((previous) => ({ ...previous, ...patch })), [])

  const reset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside SettingsProvider')
  return context
}

export function useT() {
  const { settings } = useSettings()
  return useCallback((key, vars) => translate(settings.language, key, vars), [settings.language])
}
