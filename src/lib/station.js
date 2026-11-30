import { STATION } from './data'

const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null

function byteLength(text) {
  return encoder ? encoder.encode(text).length : text.length
}

function xorChecksum(text) {
  let sum = 0
  for (let index = 0; index < text.length; index += 1) sum ^= text.charCodeAt(index)
  return `0x${(sum & 0xff).toString(16).toUpperCase().padStart(2, '0')}`
}

function occupantCount(label = '') {
  const match = label.match(/\d+/)
  return match ? Number(match[0]) : 1
}

export function incidentTicket(ts = Date.now(), seq = 1) {
  const date = new Date(ts)
  const stamp = `${String(date.getFullYear()).slice(2)}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate(),
  ).padStart(2, '0')}`
  return `${STATION.ticketPrefix}-${stamp}-${String(seq).padStart(3, '0')}`
}

/**
 * Builds the compact ESP-NOW payload the sentinel/gateway pushes to the fire
 * station receiver. Everything the station OLED and department handoff need
 * rides in one frame, so no cloud hop is involved.
 */
export function buildStationFrame(node, { escalate = true, ts = Date.now(), ticket } = {}) {
  const hazard =
    node.hazard === 'collapse' ? 'COLLAPSE' : node.hazard === 'gas' ? 'GAS_LEAK' : 'STATUS'
  const confidence = (
    hazard === 'COLLAPSE'
      ? node.telemetry.seismic.conf
      : hazard === 'GAS_LEAK'
        ? Math.min(0.99, node.telemetry.gas / 1000)
        : 0.12
  ).toFixed(2)
  const geo = node.gps.replace(/°/g, '').replace(/\s+/g, '')
  const body = [
    'KP/1',
    `A=${hazard}`,
    `N=${node.id}`,
    `G=${geo}`,
    `O=${occupantCount(node.occupants)}`,
    `C=${confidence}`,
    `TILT=${Math.round(node.telemetry.seismic.tilt * 10) / 10}`,
    `MQ2=${Math.round(node.telemetry.gas)}`,
    `B=${node.battery}`,
    `D=${escalate ? 1 : 0}`,
    `TS=${Math.floor(ts / 1000)}`,
    `T=${ticket ?? 'PENDING'}`,
  ].join('|')

  return {
    body,
    bytes: byteLength(body),
    hazard,
    confidence,
    crc: xorChecksum(body),
    geo,
    hops: node.distance > 260 ? 2 : 1,
  }
}
