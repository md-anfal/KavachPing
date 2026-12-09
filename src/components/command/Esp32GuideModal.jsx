import { useState } from 'react'
import { Cpu, Play, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useT } from '../../lib/settings'

export default function Esp32GuideModal({ open, onClose, onTriggered }) {
  const t = useT()
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null)

  if (!open) return null

  const fireSampleEsp32Landslide = async () => {
    setTesting(true)
    setResult(null)
    try {
      const res = await api.triggerEsp32Event({
        node_id: 'NODE-01',
        dept_id: 'FD-SEC-04',
        event_type: 'LANDSLIDE_LARGE_SCALE',
        tilt_deg: 39.2,
        victim_conf: 0.96,
        rssi: -41,
        locality: 'Hillside Lane · Sector 04',
      })
      setResult(res)
      onTriggered?.()
    } finally {
      setTesting(false)
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5174'

  const arduinoSnippet = `// ESP32 HTTP Bridge -> KavachPing Backend (No API key restrictions!)
// Over local Wi-Fi, replace localhost with your laptop LAN IP (e.g. http://192.168.1.10:5173)
HTTPClient http;
http.begin("${origin}/api/esp32/data");
http.addHeader("Content-Type", "application/json");

// Flexible payload: accepts JSON, form data, or GET query params (?node_id=NODE-0401&tilt=38.5&gas=120)
String payload = "{\\"node_id\\":\\"NODE-01\\",\\"dept_id\\":\\"FD-SEC-04\\",\\"tilt_deg\\":38.5,\\"gas_ppm\\":140,\\"tap\\":true,\\"rssi\\":-42}";
int code = http.POST(payload);`

  return (
    <div className="fixed inset-0 z-[80] bg-ink-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant shadow-lift p-6 flex flex-col gap-4">
        <header className="flex items-start justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-headline text-lg font-bold text-light-on-surface">{t('cmd.espModalTitle')}</h2>
              <p className="text-xs text-light-on-surface-variant">{t('cmd.espModalSub')}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-light-surface-container-low flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3">
            <p className="font-mono font-bold text-light-primary">POST /api/esp32/heartbeat</p>
            <p className="text-light-on-surface-variant mt-1">
              Streams live IMU tilt, MQ-2 gas PPM, battery &amp; RSSI into SQLite + real-time dashboard SSE.
            </p>
          </div>
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3">
            <p className="font-mono font-bold text-critical-red">POST /api/esp32/event</p>
            <p className="text-light-on-surface-variant mt-1">
              On <code className="font-mono">LANDSLIDE_LARGE_SCALE</code>, alerts every registered locality phone (incl. +91 ******6151) &amp; all portals.
            </p>
          </div>
        </div>

        <pre className="rounded-xl bg-light-on-surface text-emerald-300 p-4 font-mono text-[11px] overflow-x-auto leading-relaxed">
          {arduinoSnippet}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
          <button
            type="button"
            disabled={testing}
            onClick={fireSampleEsp32Landslide}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-light-error text-light-on-error text-xs font-semibold hover:opacity-95"
          >
            <Play className="w-4 h-4" />
            <span>{testing ? 'Sending ESP32 Event...' : 'Test Live ESP32 Landslide Payload'}</span>
          </button>

          {result && (
            <span className="font-mono text-xs font-semibold text-on-safe-tint bg-safe-tint px-3 py-1 rounded-full">
              OK · Notified {result.notified_count} locality phone(s)
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
