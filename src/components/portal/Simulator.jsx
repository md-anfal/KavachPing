import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Cpu, Loader2, Monitor, RadioTower, Send, Terminal } from 'lucide-react'
import { fmtTime, linkBudget } from '../../lib/sim'
import { playAcknowledge, playPing } from '../../lib/audio'
import { Section, SectionHead } from './parts'

const PAYLOADS = [
  {
    id: 'collapse',
    label: 'Wall collapse + victim tap',
    short: 'COLLAPSE',
    frame: 'EVT=COLLAPSE|tilt=31.4|knock=0.94',
    oled: ['NODE-01 COLLAPSE', 'TILT 31.4  TAP 1', 'KNOCK 0.94'],
  },
  {
    id: 'gas',
    label: 'LPG gas / smoke leak',
    short: 'GAS',
    frame: 'EVT=GAS|mq2=812ppm|thresh=400',
    oled: ['NODE-03 GAS LEAK', 'MQ2 812 PPM', 'THRESH 400'],
  },
  {
    id: 'victim',
    label: 'Victim distress cry',
    short: 'ACOUSTIC',
    frame: 'EVT=ACOUSTIC|victim=0.91|window=1s',
    oled: ['NODE-05 DISTRESS', 'ACOUSTIC 0.91', 'KNOCK PATTERN'],
  },
]

const STAGES = [
  { label: 'SENSE', detail: 'MPU6050 + INMP441 + MQ-2', icon: Cpu },
  { label: 'MESH', detail: 'ESP-NOW 2.4 GHz peer-to-peer', icon: RadioTower },
  { label: 'RECEIVE', detail: 'OLED + buzzer + captive portal', icon: Monitor },
]

const LOG_TONE = {
  info: 'text-slate-300',
  safe: 'text-[#6EE7B7]',
  warn: 'text-[#FCD34D]',
  critical: 'text-[#FCA5A5]',
}

export default function Simulator() {
  const [payloadId, setPayloadId] = useState('collapse')
  const [distance, setDistance] = useState(180)
  const [step, setStep] = useState(-1)
  const [log, setLog] = useState([])
  const timers = useRef([])

  const payload = PAYLOADS.find((item) => item.id === payloadId) ?? PAYLOADS[0]
  const budget = useMemo(() => linkBudget(distance), [distance])
  const running = step >= 0 && step < 3

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  useEffect(() => () => clearTimers(), [])

  const pushLog = (text, tone = 'info') => {
    setLog((prev) =>
      [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, time: fmtTime(), text, tone }].slice(-12),
    )
  }

  const transmit = () => {
    clearTimers()
    setStep(0)
    setLog([])
    pushLog(`SENSE ${payload.short} | window 1.0 s | ${distance} m from receiver`, 'info')
    timers.current.push(
      setTimeout(() => {
        setStep(1)
        pushLog(`CLASSIFY ${payload.frame} | 700 ms int8 | RAM only`, 'info')
      }, 520),
    )
    timers.current.push(
      setTimeout(() => {
        setStep(2)
        pushLog(
          `TX 2.4 GHz ch 6 ${budget.hops > 1 ? '· 1 relay' : '· direct'} | ${budget.rssi} dBm | ${budget.latency} ms`,
          'warn',
        )
        playPing(distance)
      }, 1180),
    )
    timers.current.push(
      setTimeout(() => {
        setStep(3)
        pushLog(`RX OLED + buzzer + portal | PDR ${budget.pdr}% | dispatch ready`, 'safe')
        playAcknowledge()
      }, 1780),
    )
  }

  const stageState = (index) => {
    if (step === 3) return 'done'
    if (step === index) return 'active'
    if (step > index) return 'done'
    return 'idle'
  }

  const oled =
    step >= 3
      ? ['KAVACHPING RX', 'SECTOR 04 / KAIRANGALA', ...payload.oled, `RSSI ${budget.rssi} dBm`, 'DISPATCH READY']
      : ['KAVACHPING RX', 'SECTOR 04 / KAIRANGALA', step < 0 ? 'AWAITING FRAME' : 'RECEIVING…', `RSSI ${budget.rssi} dBm`, 'BUZZER OFF']

  return (
    <Section id="simulator" className="py-10 sm:py-14">
      <SectionHead
        index="03"
        eyebrow="Live architecture simulator"
        title="Put a frame through the mesh"
        description="Pick a hazard, stretch the link to its limit and transmit. Watch a single local classification travel from the sensor, across the ESP-NOW radio, into the fire-station OLED."
        action={
          <span className="inline-flex items-center gap-1.5 rounded border border-telemetry-ring bg-telemetry-soft px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-telemetry-deep">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-telemetry" /> Interactive
          </span>
        }
      />

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-panel">
        <div className="border-b border-slate-200 bg-canvas-sunken/60 p-2.5 sm:p-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {STAGES.map((stage, index) => {
              const state = stageState(index)
              return (
                <div
                  key={stage.label}
                  className={`relative rounded-md border p-2.5 transition-all duration-300 ${
                    state === 'active'
                      ? 'border-telemetry bg-white ring-1 ring-telemetry/30'
                      : state === 'done'
                        ? 'border-safe-ring bg-safe-soft/70'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] ${state === 'active' ? 'text-telemetry-deep' : state === 'done' ? 'text-safe-deep' : 'text-ink-400'}`}>
                      <stage.icon className="h-3 w-3" />
                      {stage.label}
                    </span>
                    {state === 'active' ? (
                      <Loader2 className="h-3 w-3 animate-spin text-telemetry" />
                    ) : state === 'done' ? (
                      <CheckCircle2 className="h-3 w-3 text-safe" />
                    ) : (
                      <span className="font-mono text-[8px] text-ink-300">0{index + 1}</span>
                    )}
                  </div>
                  <p className="mt-1 text-[10.5px] font-medium leading-snug text-ink-600">{stage.detail}</p>
                  <div className="mt-1.5 h-0.5 overflow-hidden rounded bg-slate-100">
                    <div
                      className={`h-full rounded transition-all duration-500 ${
                        state === 'active' ? 'w-2/3 bg-telemetry' : state === 'done' ? 'w-full bg-safe' : 'w-0'
                      }`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="grid gap-3 p-3 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="space-y-3">
            <div>
              <p className="stat-label">1 · Payload</p>
              <div className="mt-1.5 space-y-1">
                {PAYLOADS.map((item) => {
                  const active = item.id === payloadId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPayloadId(item.id)
                        setStep(-1)
                        clearTimers()
                        setLog([])
                      }}
                      aria-pressed={active}
                      className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active ? 'border-ink-900 bg-ink-900 text-white' : 'border-slate-200 bg-white text-ink-600 hover:border-slate-300'
                      }`}
                    >
                      {item.label}
                      <span className={`font-mono text-[8px] uppercase tracking-wide ${active ? 'text-white/60' : 'text-ink-300'}`}>{item.short}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <p className="stat-label">2 · Node distance</p>
                <p className="font-mono text-[11px] font-semibold text-ink-800">{distance} m</p>
              </div>
              <input
                type="range"
                min="20"
                max="500"
                step="5"
                value={distance}
                onChange={(event) => setDistance(Number(event.target.value))}
                className="mt-1.5 h-5 w-full cursor-pointer accent-telemetry"
                aria-label="Node distance from receiver in metres"
              />
              <div className="flex justify-between font-mono text-[8px] uppercase tracking-wide text-ink-400">
                <span>20 m</span>
                <span>500 m · limit</span>
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-canvas-sunken p-2.5">
              <p className="stat-label">3 · Link budget</p>
              <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[10px]">
                <div>
                  <dt className="text-[8px] uppercase tracking-wide text-ink-400">RSSI</dt>
                  <dd className={`num font-semibold ${budget.rssi >= -70 ? 'text-safe-deep' : budget.rssi >= -88 ? 'text-warn-deep' : 'text-critical-deep'}`}>
                    {budget.rssi} dBm
                  </dd>
                </div>
                <div>
                  <dt className="text-[8px] uppercase tracking-wide text-ink-400">Latency</dt>
                  <dd className="num font-semibold text-ink-800">{budget.latency} ms</dd>
                </div>
                <div>
                  <dt className="text-[8px] uppercase tracking-wide text-ink-400">PDR</dt>
                  <dd className={`num font-semibold ${budget.pdr >= 90 ? 'text-safe-deep' : budget.pdr >= 75 ? 'text-warn-deep' : 'text-critical-deep'}`}>
                    {budget.pdr}%
                  </dd>
                </div>
                <div>
                  <dt className="text-[8px] uppercase tracking-wide text-ink-400">Hops</dt>
                  <dd className="num font-semibold text-ink-800">{budget.hops} · ch 6</dd>
                </div>
              </dl>
              <p className="mt-1.5 border-t border-slate-200 pt-1.5 font-mono text-[8px] leading-relaxed text-ink-400">
                {budget.pdr < 90
                  ? 'PAST 320 m: relay node required to hold PDR.'
                  : 'WITHIN NOMINAL ESP-NOW ENVELOPE.'}
              </p>
            </div>

            <button type="button" onClick={transmit} className="btn btn-cobalt w-full py-2.5 text-[11px]">
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {running ? 'Transmitting frame…' : step === 3 ? 'Re-transmit ESP-NOW frame' : 'Transmit ESP-NOW frame'}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px]">
            <div className="flex min-h-[240px] flex-col overflow-hidden rounded-md border border-ink-800 bg-ink-900">
              <div className="flex items-center justify-between border-b border-white/10 px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400">
                  <Terminal className="h-3 w-3" /> Frame log
                </span>
                <span className="font-mono text-[8px] text-slate-600">
                  {running ? 'LIVE' : step === 3 ? 'COMPLETE' : 'IDLE'}
                </span>
              </div>
              <div className="scroll-thin flex-1 overflow-y-auto px-2.5 py-2">
                {log.length === 0 ? (
                  <p className="py-8 text-center font-mono text-[9px] uppercase leading-relaxed tracking-wide text-slate-600">
                    Transmit a frame to trace
                    <br />
                    sense → mesh → receive
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {log.map((row) => (
                      <li key={row.id} className="flex gap-1.5 font-mono text-[9px] leading-relaxed">
                        <span className="shrink-0 text-slate-600">{row.time}</span>
                        <span className={LOG_TONE[row.tone]}>{row.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border-t border-white/10 px-2.5 py-1.5 font-mono text-[8px] uppercase tracking-wide text-slate-500">
                {payload.frame}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-canvas-sunken p-2">
              <p className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-ink-400">
                Receiver OLED
                <span className={`h-1.5 w-1.5 rounded-full ${step >= 3 ? 'bg-safe' : 'bg-slate-300'}`} />
              </p>
              <div className="mt-1.5 rounded border border-ink-800 bg-ink-900 p-2">
                <div className="rounded border border-white/15 bg-[#0E1722] px-2 py-2">
                  {oled.map((line, index) => (
                    <p
                      key={line + index}
                      className={`font-mono leading-[1.55] tracking-tight ${
                        index === 0 ? 'text-[8px] font-bold text-[#7DD3FC]' : index === 1 ? 'text-[7px] text-slate-500' : 'text-[8px] text-[#B9E6FF]'
                      }`}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              </div>
              <p className="mt-2 font-mono text-[7.5px] uppercase leading-relaxed tracking-[0.05em] text-ink-400">
                SSD1306 128×64 · I²C
                <br />
                Buzzer tied to alert class
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-1.5 font-mono text-[7.5px] text-ink-400">
                <span>6/6 peers</span>
                <ArrowRight className="h-2.5 w-2.5" />
                <span className="text-safe-deep">0 ms cloud</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}
