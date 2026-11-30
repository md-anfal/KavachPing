import { ACOUSTIC_NOISE, ACOUSTIC_VICTIM, INITIAL_NODES, GAS_CRITICAL, GAS_MAX, GAS_WARN, STATUS_META } from './data'

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/* ------------------------------- telemetry -------------------------------- */

export function rssiFromDistance(metres) {
  const d = clamp(metres, 2, 200)
  // Log-distance path loss anchored at -34 dBm @ 2 m, calibrated to -92 dBm @ 200 m.
  return clamp(-34 - 29 * Math.log10(d / 2), -92, -34)
}

export function signalQuality(rssi) {
  if (rssi >= -55) return { label: 'EXCELLENT', tone: 'safe', bar: 'bg-safe', text: 'text-safe-deep' }
  if (rssi >= -68) return { label: 'STRONG', tone: 'telemetry', bar: 'bg-telemetry', text: 'text-telemetry-deep' }
  if (rssi >= -82) return { label: 'FAIR', tone: 'warn', bar: 'bg-warn', text: 'text-warn-deep' }
  return { label: 'WEAK', tone: 'critical', bar: 'bg-critical', text: 'text-critical-deep' }
}

export function signalPercent(rssi) {
  return clamp(((rssi + 92) / 58) * 100, 0, 100)
}

export function pingInterval(distance) {
  return Math.round(95 + Math.pow(clamp(distance, 2, 200) / 200, 1.7) * 940)
}

export function nodeStatus(node) {
  if (node.locked) return STATUS_META.locked
  if (node.hazard === 'gas') return STATUS_META.gas
  if (node.hazard === 'collapse') return STATUS_META.collapse
  return STATUS_META.safe
}

export function imuState(telemetry) {
  if (telemetry.seismic.tap) return 'Micro-tap'
  if (telemetry.seismic.tilt > 10) return 'Tilt'
  return 'Stable'
}

export function micState(telemetry) {
  return telemetry.acoustic.victim > 0.5 ? 'Distress' : 'Ambient'
}

export function gasState(ppm) {
  if (ppm >= GAS_CRITICAL) return { label: 'CRITICAL', tone: 'critical' }
  if (ppm >= GAS_WARN) return { label: 'WARNING', tone: 'warn' }
  return { label: 'NOMINAL', tone: 'safe' }
}

export function gasPercent(ppm) {
  return clamp((ppm / GAS_MAX) * 100, 0, 100)
}

export function jitterRssi(base, tick, seed = 0) {
  const wave = Math.sin((tick + seed * 7) / 2.3) * 1.1 + Math.cos((tick + seed * 3) / 1.7) * 0.9
  return Math.round(clamp(base + wave, -98, -34))
}

/* --------------------------------- packets -------------------------------- */

let seqCounter = 0x1a40

export function nextSeq() {
  seqCounter += 1
  return seqCounter.toString(16).toUpperCase().padStart(4, '0')
}

export function makeFrame({
  node = null,
  ts = Date.now(),
  dir = 'RX',
  type = 'TELEMETRY',
  rssi = null,
  payload = '',
  sev = 'info',
  target = null,
}) {
  return {
    key: `${ts}-${Math.random().toString(36).slice(2, 8)}`,
    ts,
    seq: nextSeq(),
    dir,
    type,
    rssi,
    payload,
    sev,
    nodeId: node?.id ?? 'SECTOR',
    mac: node?.mac ?? 'FF:FF:FF:FF:FF:FF',
    target,
  }
}

export function fmtTime(ts = Date.now()) {
  const date = new Date(ts)
  return `${date.toLocaleTimeString('en-GB', { hour12: false })}.${String(date.getMilliseconds()).padStart(3, '0')}`
}

export function fmtClock(ts = Date.now()) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour12: false, timeZone: 'Asia/Kolkata' })
}

export function fmtDate(ts = Date.now()) {
  return new Date(ts)
    .toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    })
    .toUpperCase()
}

export function fmtAgo(ts) {
  const seconds = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  return `${minutes}m ago`
}

export function seedPackets() {
  const now = Date.now()
  const [n1, n2, n3, n4, n5, n6] = INITIAL_NODES
  return [
    makeFrame({ node: n4, ts: now - 14400, type: 'HEARTBEAT', rssi: -84, payload: 'STATUS=SAFE|GAS=88ppm|TILT=0.9°|BATT=100%' }),
    makeFrame({ node: n2, ts: now - 12600, type: 'HEARTBEAT', rssi: -74, payload: 'STATUS=SAFE|GAS=96ppm|TILT=1.4°|BATT=92%' }),
    makeFrame({ node: n6, ts: now - 10800, type: 'HEARTBEAT', rssi: -79, payload: 'STATUS=SAFE|GAS=126ppm|TILT=3.2°|BATT=58%' }),
    makeFrame({ node: n5, ts: now - 9000, type: 'HEARTBEAT', rssi: -70, payload: 'STATUS=SAFE|GAS=104ppm|TILT=2.6°|BATT=71%' }),
    makeFrame({ node: n1, ts: now - 7200, type: 'TELEMETRY', rssi: -61, payload: 'MPU6050=STABLE|INMP441=AMBIENT dB=35|MQ2=118ppm' }),
    makeFrame({ node: n3, ts: now - 5400, type: 'TELEMETRY', rssi: -57, payload: 'MPU6050=STABLE|INMP441=AMBIENT dB=34|MQ2=142ppm' }),
    makeFrame({ node: n2, ts: now - 3600, dir: 'TX', type: 'POLL', payload: 'REQ_STATUS|target=NODE-02|hops=1', target: 'NODE-02' }),
    makeFrame({ node: n2, ts: now - 3400, type: 'ACK', rssi: -74, payload: 'ACK_POLL|seq=0x1A48|latency=7ms' }),
    makeFrame({ node: n1, ts: now - 1800, type: 'HEARTBEAT', rssi: -61, payload: 'STATUS=SAFE|GAS=118ppm|TILT=2.1°|BATT=87%' }),
    makeFrame({ node: n6, ts: now - 900, type: 'HEARTBEAT', rssi: -79, payload: 'STATUS=SAFE|GAS=126ppm|TILT=3.2°|BATT=58%' }),
  ]
}

/* ------------------------------- showcase --------------------------------- */

export function linkBudget(metres) {
  const distance = clamp(metres, 20, 500)
  const rssi = clamp(-34 - 29 * Math.log10(distance / 2), -104, -34)
  const latency = 2.6 + distance * 0.0135 + (distance > 320 ? (distance - 320) * 0.02 : 0)
  const pdr = clamp(100 - Math.max(0, distance - 320) / 4.2, 55, 100)
  return {
    rssi: Math.round(rssi),
    latency: Math.round(latency * 10) / 10,
    pdr: Math.round(pdr * 10) / 10,
    hops: distance > 280 ? 2 : 1,
  }
}

export function formatINR(value) {
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}
