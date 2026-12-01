import { useState } from 'react'
import { Megaphone, Smartphone } from 'lucide-react'
import { useT } from '../../lib/settings'

export default function BroadcastCard({
  nodes,
  selectedNode,
  radius,
  onRadius,
  alertType,
  onAlertType,
  messages,
  onMessages,
  onBroadcast,
  onPreview,
}) {
  const t = useT()
  const [targetScope, setTargetScope] = useState('ALL')

  const templates = [
    {
      id: 'EVACUATION_WARNING',
      label: 'Evacuation',
      en: 'Please move calmly to Gov School Relief Shelter (180m). Rescue teams are on site.',
      kn: 'ದಯವಿಟ್ಟು ಸರ್ಕಾರಿ ಶಾಲೆಯ ಪರಿಹಾರ ಕೇಂದ್ರಕ್ಕೆ (180ಮೀ) ಶಾಂತವಾಗಿ ತೆರಳಿ. ರಕ್ಷಣಾ ತಂಡಗಳು ಸ್ಥಳದಲ್ಲಿವೆ.',
      hi: 'कृपया शांति से सरकारी स्कूल राहत आश्रय (180 मी) की ओर जाएँ। बचाव दल मौके पर हैं।',
      tcy: 'ದಯಮಲ್ತ್‌ದ್ ಸರ್ಕಾರಿ ಶಾಲೆದ ಪರಿಹಾರ ಕೇಂದ್ರೊಗು (180ಮೀ) ಶಾಂತವಾದ್ ಪೋಲೆ. ರಕ್ಷಣಾ ತಂಡೊಲು ಅಲ್ಪ ಉಲ್ಲ.',
    },
    {
      id: 'LANDSLIDE_EVACUATION',
      label: 'Landslide',
      en: 'LARGE-SCALE LANDSLIDE ALERT: Evacuate hillside houses immediately to Gov School Shelter.',
      kn: 'ಬೃಹತ್ ಭೂಕುಸಿತ ಎಚ್ಚರಿಕೆ: ಗುಡ್ಡ ಪ್ರದೇಶದ ಮನೆಗಳಿಂದ ತಕ್ಷಣ ಸರ್ಕಾರಿ ಶಾಲೆ ಆಶ್ರಯಕ್ಕೆ ತೆರಳಿ.',
      hi: 'बड़े पैमाने पर भूस्खलन चेतावनी: पहाड़ी घरों को तुरंत खाली कर सरकारी स्कूल आश्रय जाएँ।',
      tcy: 'ಮಲ್ಲ ಗುಡ್ಡೆ ಜರಿಪು ಎಚ್ಚರಿಕೆ: ಗುಡ್ಡೆದ ಇಲ್ಲುಲೆಡ್ದ್ ಒಟ್ಟಾರೆ ಸರ್ಕಾರಿ ಶಾಲೆ ಆಶ್ರಯೊಗು ಪೋಲೆ.',
    },
    {
      id: 'DRILL_REMINDER',
      label: 'Safety Check',
      en: 'Safety Check: Verify LPG valve and confirm your KavachPing Sentinel LED is active.',
      kn: 'ಸುರಕ್ಷತಾ ತಪಾಸಣೆ: LPG ವಾಲ್ವ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಕವಚ್‌ಪಿಂಗ್ ಸಾಧನ ಸಕ್ರಿಯವಾಗಿರುವುದನ್ನು ಖಚಿತಪಡಿಸಿ.',
      hi: 'सुरक्षा जाँच: LPG वाल्व जांचें और सुनिश्चित करें कि आपका कवचपिंग उपकरण सक्रिय है।',
      tcy: 'ಸುರಕ್ಷತೆ ತಪಾಸಣೆ: LPG ವಾಲ್ವ್ ತೂಲೆ ಬೊಕ್ಕ ಕವಚ್‌ಪಿಂಗ್ ಸಾಧನ ಚಾಲೂಡು ಉಂಡಾ ಪನ್ಪಿನೆನ್ ಖಚಿತ ಮಲ್ಪುಲೆ.',
    },
  ]

  const selectTemplate = (tpl) => {
    onAlertType(tpl.id)
    onMessages({
      en: tpl.en,
      kn: tpl.kn,
      hi: tpl.hi,
      tcy: tpl.tcy,
    })
  }

  return (
    <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3.5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-base font-bold text-light-on-surface">{t('broadcast.title')}</h2>
          <p className="text-xs text-light-on-surface-variant mt-0.5">{t('broadcast.radius')}</p>
        </div>
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-[11px] font-semibold text-light-on-surface hover:border-light-primary"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{t('broadcast.preview')}</span>
        </button>
      </header>

      {/* Radius Pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group">
        {[
          { id: '100', label: '100m', scope: 'SINGLE' },
          { id: '250', label: '250m', scope: 'ALL' },
          { id: 'all', label: 'All Ward', scope: 'ALL' },
        ].map((opt) => {
          const active = radius === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onRadius(opt.id)
                setTargetScope(opt.scope)
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      {/* Alert Type Templates */}
      <div className="flex flex-wrap gap-1.5">
        {templates.map((tpl) => {
          const active = alertType === tpl.id
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => selectTemplate(tpl)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                active
                  ? 'bg-caution-tint border-caution-amber text-on-caution-tint'
                  : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              {tpl.label}
            </button>
          )
        })}
      </div>

      {/* Multilingual Message Preview */}
      <div className="rounded-xl bg-caution-tint border border-caution-amber p-3.5 flex flex-col gap-1.5">
        <span className="text-[11px] font-bold text-on-caution-tint uppercase tracking-wide">
          {t('broadcast.composer')}
        </span>
        <textarea
          value={messages.en}
          onChange={(e) => onMessages({ ...messages, en: e.target.value })}
          rows={2}
          className="w-full rounded-lg border border-caution-amber/40 bg-white/80 px-2.5 py-1.5 text-xs text-light-on-surface focus:outline-none"
        />
        <p className="text-xs text-on-caution-tint font-kn leading-relaxed">{messages.kn}</p>
        <p className="text-xs text-on-caution-tint font-kn leading-relaxed">{messages.hi}</p>
        <p className="text-xs text-on-caution-tint font-kn leading-relaxed">{messages.tcy}</p>
      </div>

      <footer>
        <button
          type="button"
          onClick={() => onBroadcast(targetScope === 'ALL' ? 'ALL_COVERED_HOUSES' : [selectedNode?.id])}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-light-primary text-light-on-primary text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
        >
          <Megaphone className="w-4 h-4" />
          <span>{t('broadcast.send')}</span>
        </button>
      </footer>
    </article>
  )
}
