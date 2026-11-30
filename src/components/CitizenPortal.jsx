import { BatteryFull, Check, Lock, Siren, Wifi } from 'lucide-react'
import { SECTOR } from '../lib/data'
import { fmtClock } from '../lib/sim'

export default function CitizenPortal({ broadcast, compact = false, acked = false, onAcknowledge }) {
  const alert = broadcast
  const tone = alert?.type === 'gas' ? 'warn' : alert?.type === 'flood' ? 'telemetry' : 'critical'

  return (
    <div className={`mx-auto w-full ${compact ? 'max-w-[238px]' : 'max-w-[280px]'}`}>
      <div className="rounded-[26px] border-[5px] border-ink-900 bg-ink-900 shadow-lift">
        <div className="overflow-hidden rounded-[21px] bg-white">
          <div className="flex items-center justify-between bg-white px-3 pb-1 pt-2 font-mono text-[8.5px] font-medium text-ink-700">
            <span>{fmtClock(alert?.ts ?? Date.now())}</span>
            <div className="flex items-center gap-1">
              <span className="text-[7px] uppercase tracking-wider text-ink-400">4G</span>
              <Wifi className="h-2.5 w-2.5" />
              <BatteryFull className="h-3 w-3" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-ink-900 px-3 py-1.5">
            <Wifi className="h-3 w-3 text-white" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[9px] font-semibold text-white">{SECTOR.apSsid}</p>
              <p className="font-mono text-[7px] uppercase tracking-wider text-slate-400">No internet required · captive</p>
            </div>
            <Lock className="h-2.5 w-2.5 text-slate-400" />
          </div>

          {alert ? (
            <div>
              <div
                className={`flex items-center gap-1.5 px-3 py-2 ${
                  tone === 'warn' ? 'bg-warn' : tone === 'telemetry' ? 'bg-telemetry' : 'bg-critical'
                }`}
              >
                <Siren className="h-3.5 w-3.5 animate-pulse text-white" />
                <div>
                  <p className="text-[10px] font-bold uppercase leading-none tracking-wide text-white">Emergency Alert</p>
                  <p className="mt-0.5 font-mono text-[7px] uppercase tracking-wider text-white/80">{SECTOR.code} · Kairangala · IST</p>
                </div>
              </div>

              <div className="space-y-2 px-3 py-2.5">
                <div>
                  <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-ink-400">English</p>
                  <p className="mt-0.5 text-[10px] font-medium leading-snug text-ink-800">{alert.en}</p>
                </div>
                <div className="border-t border-dashed border-slate-200 pt-2">
                  <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-ink-400">ಕನ್ನಡ</p>
                  <p className="font-kn mt-0.5 text-[10px] leading-relaxed text-ink-800">{alert.kn}</p>
                </div>

                <div className="flex items-start gap-1.5 rounded border border-slate-200 bg-canvas-sunken px-2 py-1.5">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-safe" />
                  <p className="text-[8.5px] leading-snug text-ink-500">
                    Nearest shelter: <span className="font-semibold text-ink-800">Community Hall, 330 m</span> · Follow the green route markers.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onAcknowledge}
                  disabled={acked}
                  className={`flex w-full items-center justify-center gap-1.5 rounded py-2 text-[9.5px] font-bold uppercase tracking-wide transition-colors ${
                    acked
                      ? 'border border-safe-ring bg-safe-soft text-safe-deep'
                      : 'bg-ink-900 text-white hover:bg-ink-800'
                  }`}
                >
                  <Check className="h-3 w-3" />
                  {acked ? 'Acknowledgement sent · ಸ್ವೀಕರಿಸಲಾಗಿದೆ' : 'Acknowledge · ಸ್ವೀಕರಿಸಿ'}
                </button>
                <p className="text-center font-mono text-[7px] leading-relaxed text-ink-400">
                  Served from 192.168.4.1 · no data plan used
                  <br />
                  KawachPing offline portal v1.4
                </p>
              </div>
            </div>
          ) : (
            <div className="px-3 py-4">
              <div className="flex items-center gap-1.5 rounded border border-safe-ring bg-safe-soft px-2 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-safe" />
                <p className="font-mono text-[8px] font-semibold uppercase tracking-wider text-safe-deep">Sector monitoring active</p>
              </div>
              <p className="mt-2.5 text-[11px] font-semibold leading-snug text-ink-800">No evacuation order in force.</p>
              <p className="font-kn mt-1 text-[10px] leading-relaxed text-ink-500">
                ಯಾವುದೇ ತುರ್ತು ಸೂಚನೆ ಇಲ್ಲ. ಮೆಶ್ ಜಾಗೃತವಾಗಿದೆ.
              </p>
              <div className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2 font-mono text-[8px] uppercase tracking-wide text-ink-400">
                <p className="flex justify-between gap-2">
                  <span>Mesh nodes</span>
                  <span className="text-ink-700">6 / 6 online</span>
                </p>
                <p className="flex justify-between gap-2">
                  <span>Alert history</span>
                  <span className="text-ink-700">None today</span>
                </p>
                <p className="flex justify-between gap-2">
                  <span>Local gateway</span>
                  <span className="text-ink-700">192.168.4.1</span>
                </p>
              </div>
              <p className="mt-2.5 text-center font-mono text-[7px] leading-relaxed text-ink-400">
                Join Wi-Fi “KavachPing_Alert” for live sector advisories
                <br />
                ಇಂಟರ್ನೆಟ್ ಅಗತ್ಯವಿಲ್ಲ
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
