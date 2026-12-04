export const SECTOR_STATIONS = {
  'FD-SEC-04': {
    deptId: 'FD-SEC-04',
    sectorCode: '04',
    lat: 12.8591,
    lng: 74.8384,
    name: 'Fire Station · Pandeshwar',
    sub: 'Near Forum Fiza Mall (Nexus Mall), Mangaluru',
    mall: {
      lat: 12.8577,
      lng: 74.8383,
      name: 'Forum Fiza Mall (Nexus Mall)',
    },
  },
  'FD-SEC-07': {
    deptId: 'FD-SEC-07',
    sectorCode: '07',
    lat: 12.879,
    lng: 75.021,
    name: 'Fire Station · Bantwal / Panemangaluru',
    sub: 'Sector 07 — River Basin & Valley Ward',
    mall: null,
  },
  'FD-SEC-01': {
    deptId: 'FD-SEC-01',
    sectorCode: '01',
    lat: 12.8855,
    lng: 74.8555,
    name: 'Fire Station · Kadri Central Command',
    sub: 'Sector 01 — Urban Center & Port Line',
    mall: null,
  },
}

export function extractSectorCode(deptId) {
  const match = String(deptId || '').match(/(\d{1,2})\s*$/)
  if (!match) return '04'
  return match[1].padStart(2, '0')
}

export function getStationForDept(deptId) {
  return SECTOR_STATIONS[deptId] || SECTOR_STATIONS['FD-SEC-04']
}

export function isValidCoords(lat, lng) {
  const la = Number(lat)
  const ln = Number(lng)
  return (
    Number.isFinite(la) &&
    Number.isFinite(ln) &&
    la >= -90 &&
    la <= 90 &&
    ln >= -180 &&
    ln <= 180
  )
}

export function formatGpsString(lat, lng) {
  const la = Number(lat)
  const ln = Number(lng)
  const ns = la >= 0 ? 'N' : 'S'
  const ew = ln >= 0 ? 'E' : 'W'
  return `${Math.abs(la).toFixed(4)}° ${ns}, ${Math.abs(ln).toFixed(4)}° ${ew}`
}

export function parseGpsString(gps) {
  if (typeof gps !== 'string') return null
  const match = gps.match(/([-+]?\d+(?:\.\d+)?)\s*°?\s*([NS])?,\s*([-+]?\d+(?:\.\d+)?)\s*°?\s*([EW])?/i)
  if (!match) return null
  let lat = parseFloat(match[1])
  let lng = parseFloat(match[3])
  if (match[2]?.toUpperCase() === 'S') lat = -lat
  if (match[4]?.toUpperCase() === 'W') lng = -lng
  if (!isValidCoords(lat, lng)) return null
  return { lat, lng }
}

export function computeDistanceAndAngle(fromLat, fromLng, toLat, toLng) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => (r * 180) / Math.PI
  const dLat = toRad(toLat - fromLat)
  const dLon = toRad(toLng - fromLng)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fromLat)) * Math.cos(toRad(toLat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const distanceM = Math.max(5, Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))))

  const y = Math.sin(dLon) * Math.cos(toRad(toLat))
  const x =
    Math.cos(toRad(fromLat)) * Math.sin(toRad(toLat)) -
    Math.sin(toRad(fromLat)) * Math.cos(toRad(toLat)) * Math.cos(dLon)
  const angleDeg = Math.round(toDeg(Math.atan2(y, x)) * 10) / 10
  return { distanceM, angleDeg }
}
