import { Cpu, Database, Flame, Map, Radar, SlidersHorizontal } from 'lucide-react'
import { useT } from '../../lib/settings'

export default function MissionHeader({
  nodes,
  subView,
  onToggleSubView,
  onTriggerLandslide,
  onTriggerCollapse,
  onTriggerGas,
  onReset,
  onOpenSettings,
  onOpenDbInspector,
  onOpenEspGuide,
  session,
}) {
  const t = useT()
  const online = nodes.filter((node) => node.battery > 10).length
  const deptName = session?.dept_name || t('header.title')

  const handleDemoChange = (e) => {
    const val = e.target.value
    if (val === 'landslide') onTriggerLandslide()
    else if (val === 'collapse') onTriggerCollapse()
    else if (val === 'gas') onTriggerGas()
    else if (val === 'safe') onReset()
    e.target.value = ''
  }

  return (
    <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 sm:px-5 shadow-panel flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
          {subView === 'map' ? <Map className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
        </div>
        <div>
          <h1 className="font-headline text-base sm:text-lg font-bold text-light-on-surface leading-tight">
            {subView === 'map' ? t('map.title') : deptName}
          </h1>
          <p className="text-xs sm:text-sm text-light-on-surface-variant">
            {subView === 'map' ? t('map.subtitle') : t('header.subtitle')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-safe-tint text-on-safe-tint text-xs font-semibold border border-safe-emerald"
        >
          <span className="w-2 h-2 rounded-full bg-safe-emerald" aria-hidden="true" />
          <span>
            {subView === 'map'
              ? t('map.cached', { count: nodes.length })
              : t('header.meshOnline', { online })}
          </span>
        </span>

        {/* Simulate Emergency Demo Dropdown */}
        <select
          aria-label={t('cmd.demoSelect')}
          defaultValue=""
          onChange={handleDemoChange}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface text-xs font-semibold focus:border-light-primary focus:outline-none cursor-pointer"
        >
          <option value="" disabled>
            {t('cmd.demoSelect')}
          </option>
          <option value="landslide">{t('cmd.demoLandslide')}</option>
          <option value="collapse">{t('cmd.demoCollapse')}</option>
          <option value="gas">{t('cmd.demoGas')}</option>
          <option value="safe">{t('cmd.demoSafe')}</option>
        </select>

        {/* Toggle Between Command Radar & Navigation Map (Screen 4 <-> Screen 5) */}
        <button
          type="button"
          onClick={() => onToggleSubView(subView === 'map' ? 'radar' : 'map')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[40px] rounded-full bg-light-primary text-light-on-primary text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity"
        >
          {subView === 'map' ? <Radar className="w-4 h-4" /> : <Map className="w-4 h-4" />}
          <span>{subView === 'map' ? t('map.backRadar') : t('map.openMap')}</span>
        </button>

        {/* ESP32 Hardware Integration Modal */}
        <button
          type="button"
          onClick={onOpenEspGuide}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold shadow-sm hover:bg-light-surface-container-low"
        >
          <Cpu className="w-4 h-4 text-light-primary" />
          <span>{t('cmd.espReadyBtn')}</span>
        </button>

        {/* Stored DB Records */}
        {onOpenDbInspector && (
          <button
            type="button"
            onClick={onOpenDbInspector}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold shadow-sm hover:bg-light-surface-container-low"
          >
            <Database className="w-4 h-4 text-light-primary" />
            <span>{t('gateway.recordsLink')}</span>
          </button>
        )}

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-xs font-semibold shadow-sm hover:bg-light-surface-container-low"
        >
          <SlidersHorizontal className="w-4 h-4 text-light-primary" />
          <span className="hidden sm:inline">{t('nav.settings')}</span>
        </button>
      </div>
    </div>
  )
}
