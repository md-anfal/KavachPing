import { useEffect, useState } from 'react'
import {
  BellRing,
  CheckCircle2,
  Flame,
  Megaphone,
  Radio,
  Send,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react'
import { ALERT_TYPES, RADIUS_OPTIONS } from '../../lib/data'
import { useT } from '../../lib/settings'
import { fmtAgo } from '../../lib/sim'
import CitizenPortal from '../CitizenPortal'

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
  lastBroadcast,
  ack,
  onAck,
  deptId,
  zoneName,
}) {
  const t = useT()

  // Target mode: "ALL" (all covered houses in this dept) vs "SINGLE" (only selectedNode)
  const [targetScope, setTargetScope] = useState('ALL') // 'ALL' | 'SINGLE'

  const customAlertTypes = [
    {
      id: 'EVACUATION_WARNING',
      label: 'Emergency Evacuation Warning',
      tone: 'critical',
      en: 'EMERGENCY EVACUATION ORDER: Immediate structural or hillside risk detected in your area. Evacuate calmly to designated community shelter immediately.',
      kn: 'ತುರ್ತು ಸ್ಥಳಾಂತರ ಆದೇಶ: ನಿಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ತಕ್ಷಣದ ಅಪಾಯ ಪತ್ತೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣವೇ ಗೊತ್ತುಪಡಿಸಿದ ಸಮುದಾಯ ಆಶ್ರಯ ತಾಣಕ್ಕೆ ತೆರಳಿ.',
    },
    {
      id: 'DRILL_REMINDER',
      label: 'Monsoon / Safety Phone Reminder',
      tone: 'warn',
      en: 'MONSOON SAFETY REMINDER: Fire Safety Dept check. Inspect LPG regulators, clear hillside drainage gutters, and verify your Sentinel is blinking green.',
      kn: 'ಮಾನ್ಸೂನ್ ಸುರಕ್ಷತಾ ಜ್ಞಾಪನೆ: ಅಗ್ನಿಶಾಮಕ ಇಲಾಖೆ ಎಚ್ಚರಿಕೆ. ಎಲ್‌ಪಿಜಿ ಸಿಲಿಂಡರ್ ಪರೀಕ್ಷಿಸಿ, ಚರಂಡಿ ಸ್ವಚ್ಛಗೊಳಿಸಿ ಮತ್ತು ಕವಚ್‌ಪಿಂಗ್ ಸಾಧನ ಹಸಿರು ಬಣ್ಣದಲ್ಲಿರುವುದನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
    },
    {
      id: 'RESCUE_DISPATCHED',
      label: 'Rescue Dispatched ("We Found You")',
      tone: 'safe',
      en: 'WE FOUND YOU — RESCUE EN ROUTE: Fire station unit dispatched to your location. Keep away from exterior walls; sonar ping active.',
      kn: 'ನಾವು ನಿಮ್ಮನ್ನು ಪತ್ತೆಹಚ್ಚಿದ್ದೇವೆ: ರಕ್ಷಣಾ ತಂಡ ನಿಮ್ಮ ಬಳಿಗೆ ಬರುತ್ತಿದೆ. ಹೊರಗಿನ ಗೋಡೆಗಳಿಂದ ದೂರವಿರಿ; ಸೋನಾರ್ ಸಿಗ್ನಲ್ ಸಕ್ರಿಯವಾಗಿದೆ.',
    },
  ]

  const handleSelectAlertType = (type) => {
    onAlertType(type.id)
    onMessages({
      en: type.en,
      kn: type.kn,
    })
  }

  const targetedCount = targetScope === 'ALL' ? nodes.length : 1

  return (
    <div className="panel overflow-hidden">
      <div className="panel-head">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-canvas-sunken font-mono text-[9px] font-bold text-ink-500">
            B
          </span>
          <div>
            <p className="eyebrow">COMMUNITY &amp; PHONE REMINDERS</p>
            <h2 className="mt-0.5 font-display text-sm font-bold tracking-tight text-ink-900">
              Targeted Phone Reminders &amp; Broadcast
            </h2>
          </div>
        </div>
        <Megaphone className="h-4 w-4 text-warn" />
      </div>

      <div className="px-3.5 py-3">
        {/* Target Scope Selection */}
        <p className="stat-label">Broadcast Target Scope</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTargetScope('ALL')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
              targetScope === 'ALL'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-slate-200 bg-white text-ink-600 hover:border-slate-300'
            }`}
          >
            <Users className="h-3 w-3" />
            All Covered Houses in Station Zone ({nodes.length})
          </button>
          {selectedNode && (
            <button
              type="button"
              onClick={() => setTargetScope('SINGLE')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                targetScope === 'SINGLE'
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-slate-200 bg-white text-ink-600 hover:border-slate-300'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              Selected: {selectedNode.id}
            </button>
          )}
        </div>

        {/* Alert Type Selection */}
        <p className="stat-label mt-3">Emergency Alert / Reminder Type</p>
        <div className="mt-1.5 grid gap-1.5">
          {customAlertTypes.map((type) => {
            const selected = type.id === alertType
            const dotColor =
              type.tone === 'critical' ? 'bg-critical' : type.tone === 'warn' ? 'bg-warn' : 'bg-safe'
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => handleSelectAlertType(type)}
                className={`flex items-center gap-2 rounded-lg border p-2 text-left text-[11px] transition-all ${
                  selected
                    ? 'border-slate-300 bg-canvas-sunken font-semibold text-ink-900 shadow-xs'
                    : 'border-slate-200 bg-white text-ink-600 hover:border-slate-300'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                <span className="flex-1 leading-snug">{type.label}</span>
                <span className="font-mono text-[8.5px] uppercase text-ink-400">
                  {selected ? 'ACTIVE' : 'READY'}
                </span>
              </button>
            )
          })}
        </div>

        {/* Bilingual Message Composer */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="stat-label">Message Templates (Dispatched to Residents)</p>
          <span className="font-mono text-[9px] uppercase tracking-wide text-ink-400">EN + ಕನ್ನಡ / हिन्दी / ತುಳು</span>
        </div>

        <label className="mt-1.5 block">
          <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-400">English Warning / Reminder</span>
          <textarea
            value={messages.en}
            onChange={(event) => onMessages({ ...messages, en: event.target.value })}
            rows={2}
            className="field mt-1 resize-none text-[11px] leading-relaxed"
          />
        </label>
        <label className="mt-1.5 block">
          <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-400">Kannada Regional Translation</span>
          <textarea
            value={messages.kn}
            onChange={(event) => onMessages({ ...messages, kn: event.target.value })}
            rows={2}
            className="field font-kn mt-1 resize-none text-[11.5px] leading-relaxed"
          />
        </label>

        {/* Summary Pill */}
        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-200 bg-canvas-sunken px-2.5 py-1.5 font-mono text-[9px] uppercase text-ink-500">
          <span className="flex items-center gap-1.5">
            <Radio className="h-3 w-3 text-safe" />
            Target: {targetScope === 'ALL' ? `All ${nodes.length} Covered Houses` : selectedNode?.id}
          </span>
          <span>Delivery: SMS + Push + Mesh</span>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={() => onBroadcast(targetScope === 'ALL' ? 'ALL_COVERED_HOUSES' : [selectedNode?.id])}
          className="btn btn-critical mt-2.5 w-full flex-col gap-0.5 py-2.5 shadow-sm"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
            <Send className="h-3.5 w-3.5" />
            Transmit Emergency Reminder &amp; Alert
          </span>
          <span className="text-[9px] font-medium normal-case text-white/85">
            Dispatches to residents &amp; logs in persistent SQLite database
          </span>
        </button>

        {/* Status / Acknowledgment Indicator */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
          <button type="button" onClick={onPreview} className="btn btn-ghost py-1 text-[10px]">
            <Smartphone className="h-3 w-3" /> Preview Resident View
          </button>
          {lastBroadcast ? (
            <span className="flex items-center gap-1 font-mono text-[9px] uppercase font-bold text-safe-deep">
              <CheckCircle2 className="h-3.5 w-3.5" /> ACK {lastBroadcast.acked || 0}/{lastBroadcast.targetCount || targetedCount} SAFE
            </span>
          ) : (
            <span className="font-mono text-[9px] uppercase text-ink-400">Ready for dispatch</span>
          )}
        </div>
      </div>
    </div>
  )
}
