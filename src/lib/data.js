export const SECTOR = {
  code: 'SECTOR 04',
  name: 'PANDESHWAR / MANGALURU ZONE',
  district: 'Dakshina Kannada, Karnataka',
  station: 'Pandeshwar Fire Station (Near Forum Fiza Mall)',
  stationCoords: { lat: 12.8591, lng: 74.8384 },
  mallCoords: { lat: 12.8577, lng: 74.8383, name: 'Forum Fiza Mall (Nexus Mall)' },
  gateway: 'ws://192.168.4.1/ws',
  apSsid: 'KavachPing_Alert',
  pilot: 'VTU Societal Impact Pilot · Phase 1',
}

export const ACOUSTIC_VICTIM = 'Rhythmic Victim Knock / Distress Cry'
export const ACOUSTIC_NOISE = 'Background Noise'
export const SEISMIC_TAP = 'Structural Tilt (>28°) + Micro-Tap Detected'
export const SEISMIC_CALM = 'Baseline Vibration — No Micro-Tap'

const calmTelemetry = (gas, tilt) => ({
  acoustic: { victim: 0.03, noise: 0.97, db: 35 },
  seismic: { tilt, tap: false, conf: 0.05 },
  gas,
})

export const INITIAL_NODES = [
  {
    id: 'NODE-01',
    ordinal: '01',
    name: 'House #14, Hillside Slope Lane',
    occupants: 'Elderly couple — 2 occupants',
    vulnerability: 'Low mobility · age-related hearing impairment · single bedroom on the slope-facing wall',
    structure: 'Load-bearing masonry · tiled roof · 1998 build',
    gps: '12.8721° N, 74.8483° E',
    landmark: '180 m above the Kairangala junction, second bend',
    mac: '24:6F:28:A1:0E:11',
    firmware: 'v1.4.2',
    battery: 87,
    distance: 128,
    angle: -38,
    baseRssi: -61,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(118, 2.1),
  },
  {
    id: 'NODE-02',
    ordinal: '02',
    name: 'Anganwadi & Primary School Block B',
    occupants: 'Day-care — 18 children + 3 staff',
    vulnerability: 'Children under 6 · single stairwell exit · no ramped evacuation route',
    structure: 'RCC frame · 2016 construction · asbestos-free roofing',
    gps: '12.8694° N, 74.8512° E',
    landmark: 'Adjacent to the Kairangala Gram Panchayat office',
    mac: '24:6F:28:A1:0E:22',
    firmware: 'v1.4.2',
    battery: 92,
    distance: 214,
    angle: 74,
    baseRssi: -74,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(96, 1.4),
  },
  {
    id: 'NODE-03',
    ordinal: '03',
    name: 'House #08, Lower Valley Street',
    occupants: 'Family of 5 — one newborn',
    vulnerability: 'Tiled roof · LPG cylinder stored under the stair · infant in rear room',
    structure: 'Laterite masonry · tiled roof · retrofitted lintel',
    gps: '12.8667° N, 74.8541° E',
    landmark: 'Opposite the Lower Valley hand-pump, blue gate',
    mac: '24:6F:28:A1:0E:33',
    firmware: 'v1.4.2',
    battery: 64,
    distance: 92,
    angle: 158,
    baseRssi: -57,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(142, 1.8),
  },
  {
    id: 'NODE-04',
    ordinal: '04',
    name: 'Community Hall & Relief Shelter',
    occupants: 'Shelter — 40-bed capacity, currently 6 volunteers',
    vulnerability: 'Primary evacuation point · generator-backed lighting · wheelchair accessible',
    structure: 'RCC hall · wide-span roof · elevated plinth',
    gps: '12.8688° N, 74.8476° E',
    landmark: 'Kairangala Community Hall, beside the playground',
    mac: '24:6F:28:A1:0E:44',
    firmware: 'v1.4.2',
    battery: 100,
    distance: 264,
    angle: -132,
    baseRssi: -84,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(88, 0.9),
  },
  {
    id: 'NODE-05',
    ordinal: '05',
    name: 'House #22, Riverbank Road',
    occupants: '3 occupants — one insulin-dependent adult',
    vulnerability: '35 m from the riverbank · medication stored at room temperature · night-shift worker',
    structure: 'Brick masonry · RCC slab · 2011 build',
    gps: '12.8641° N, 74.8563° E',
    landmark: 'Riverbank Road culvert, yellow water tank on roof',
    mac: '24:6F:28:A1:0E:55',
    firmware: 'v1.4.2',
    battery: 71,
    distance: 178,
    angle: 192,
    baseRssi: -70,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(104, 2.6),
  },
  {
    id: 'NODE-06',
    ordinal: '06',
    name: 'Old Weaver Colony #03',
    occupants: '6 occupants across 2 families',
    vulnerability: 'Shared walls · single 1.2 m lane access · two seniors with asthma',
    structure: 'Laterite block · shared load-bearing walls · 1974 build',
    gps: '12.8709° N, 74.8438° E',
    landmark: 'Old Weaver Colony, third house past the loom shed',
    mac: '24:6F:28:A1:0E:66',
    firmware: 'v1.4.2',
    battery: 58,
    distance: 236,
    angle: 28,
    baseRssi: -79,
    hazard: 'none',
    locked: false,
    alerted: false,
    telemetry: calmTelemetry(126, 3.2),
  },
]

export const STATUS_META = {
  safe: {
    key: 'safe',
    label: 'SAFE',
    full: 'SAFE',
    tone: 'safe',
    hex: '#059669',
    badge: 'border-safe-ring bg-safe-soft text-safe-deep',
    dot: 'bg-safe',
  },
  gas: {
    key: 'gas',
    label: 'GAS WARNING',
    full: 'LPG / SMOKE WARNING',
    tone: 'warn',
    hex: '#D97706',
    badge: 'border-warn-ring bg-warn-soft text-warn-deep',
    dot: 'bg-warn',
  },
  collapse: {
    key: 'collapse',
    label: 'CRITICAL COLLAPSE',
    full: 'CRITICAL COLLAPSE',
    tone: 'critical',
    hex: '#DC2626',
    badge: 'border-critical-ring bg-critical-soft text-critical-deep',
    dot: 'bg-critical',
  },
  locked: {
    key: 'locked',
    label: 'RESCUE LOCKED',
    full: 'RESCUE TEAM LOCKED ON',
    tone: 'telemetry',
    hex: '#2563EB',
    badge: 'border-telemetry-ring bg-telemetry-soft text-telemetry-deep',
    dot: 'bg-telemetry',
  },
}

export const TONE_CLASS = {
  safe: 'border-safe-ring bg-safe-soft text-safe-deep',
  warn: 'border-warn-ring bg-warn-soft text-warn-deep',
  critical: 'border-critical-ring bg-critical-soft text-critical-deep',
  telemetry: 'border-telemetry-ring bg-telemetry-soft text-telemetry-deep',
  neutral: 'border-slate-200 bg-slate-50 text-ink-600',
}

export const ALERT_TYPES = [
  {
    id: 'collapse',
    label: 'Structural Collapse / Landslide Risk',
    short: 'COLLAPSE / LANDSLIDE',
    tone: 'critical',
    en: 'EMERGENCY: Structural collapse / gas leak hazard in Sector 04. Move to a safe location immediately. Rescue teams are responding.',
    kn: 'ತುರ್ತು ಎಚ್ಚರಿಕೆ: ಕಟ್ಟಡ ಕುಸಿತ / ಅನಿಲ ಸೋರಿಕೆ ಅಪಾಯ. ದಯವಿಟ್ಟು ತಕ್ಷಣ ಸುರಕ್ಷಿತ ಸ್ಥಳಕ್ಕೆ ತೆರಳಿ. ರಕ್ಷಣಾ ತಂಡಗಳು ಬರುತ್ತಿವೆ.',
  },
  {
    id: 'gas',
    label: 'LPG Gas / Fire Hazard',
    short: 'LPG GAS / FIRE',
    tone: 'warn',
    en: 'EMERGENCY: LPG gas leak / fire hazard reported nearby. Shut off gas valves, avoid open flames and electrical switches. Move upwind and clear the perimeter.',
    kn: 'ತುರ್ತು ಎಚ್ಚರಿಕೆ: ಎಲ್‌ಪಿಜಿ ಅನಿಲ ಸೋರಿಕೆ / ಬೆಂಕಿ ಅಪಾಯ ವರದಿಯಾಗಿದೆ. ಅನಿಲ ಕವಾಟ ಮುಚ್ಚಿ, ಬೆಂಕಿ ಮತ್ತು ವಿದ್ಯುತ್ ಸ್ವಿಚ್ ಬಳಸಬೇಡಿ. ಗಾಳಿಯ ದಿಕ್ಕಿಗೆ ಸರಿದು ಪ್ರದೇಶ ತೊರೆಯಿರಿ.',
  },
  {
    id: 'flood',
    label: 'Flash Flood Evacuation',
    short: 'FLASH FLOOD',
    tone: 'telemetry',
    en: 'EMERGENCY: Flash flood warning for the Kairangala riverbank zone. Move to higher ground now. Do not cross flooded roads or streams.',
    kn: 'ತುರ್ತು ಎಚ್ಚರಿಕೆ: ಕೈರಂಗಾಲ ನದಿತೀರ ಪ್ರದೇಶಕ್ಕೆ ಹಠಾತ್ ಪ್ರವಾಹ ಮುನ್ನೆಚ್ಚರಿಕೆ. ಈಗಲೇ ಎತ್ತರದ ಪ್ರದೇಶಕ್ಕೆ ತೆರಳಿ. ಪ್ರವಾಹದ ರಸ್ತೆ ಅಥವಾ ಹಳ್ಳಗಳನ್ನು ದಾಟಬೇಡಿ.',
  },
]

export const RADIUS_OPTIONS = [
  { id: '100', label: '100 m Immediate Perimeter', short: '100 m', miles: 100 },
  { id: '250', label: '250 m Neighborhood', short: '250 m', miles: 250 },
  { id: 'all', label: 'All Sector Nodes', short: 'ALL NODES', miles: 300 },
]

export const GAS_MAX = 1200
export const GAS_WARN = 400
export const GAS_CRITICAL = 900

/* ------------------------------- Field portal ------------------------------ */

export const PIPELINE = [
  {
    id: 'stage-1',
    index: '01',
    title: 'Home Sentinel Node',
    kicker: 'Edge sensing + inference',
    description:
      'A ₹565 board that never sleeps. The MPU6050 feels collapse and micro-taps, the INMP441 I2S microphone feeds a TinyML classifier, and the MQ-2 watches for LPG and smoke — all classified on-device.',
    hardware: ['ESP32-WROOM-32', 'MPU6050 6-axis IMU', 'INMP441 I2S mic', 'MQ-2 gas sensor'],
    specs: [
      ['IMU sampling', '200 Hz · ±2 g'],
      ['Audio window', '16 kHz · 1 s ring buffer'],
      ['Local inference', '~700 ms (int8 TinyML)'],
      ['Radio payload', '12–42 byte ESP-NOW frame'],
    ],
  },
  {
    id: 'stage-2',
    index: '02',
    title: 'Zero-Network ESP-NOW Mesh',
    kicker: 'Peer-to-peer 2.4 GHz',
    description:
      'Nodes talk directly, station-to-station, with no router, SIM or subscription. Traffic relays across neighbours, so a single powered node can carry the sector during a blackout.',
    hardware: ['ESP-NOW protocol', '2.4 GHz ch. 6', 'AES-128 frame encryption', 'Multi-hop relay'],
    specs: [
      ['Peer range', '200–500 m line of sight'],
      ['Frame latency', '< 10 ms typical'],
      ['Payload ceiling', '250 bytes / frame'],
      ['Network dependency', '0 routers · 0 SIM · 0 cloud'],
    ],
  },
  {
    id: 'stage-3',
    index: '03',
    title: 'Fire Station Receiver & RSSI Radar',
    kicker: 'Command + evacuation',
    description:
      'A second ESP32 runs dual-mode: it receives the mesh, drives a 0.96" OLED, and raises a local Wi-Fi access point that serves the bilingual evacuation portal to any nearby phone.',
    hardware: ['SSD1306 OLED', 'Dual-mode Wi-Fi AP', 'RSSI proximity solver', 'Buzzer + siren relay'],
    specs: [
      ['Localisation', 'RSSI ranging, ±8 m'],
      ['Sector coverage', '300 m tactical radius'],
      ['Citizen portal', 'KavachPing_Alert · captive'],
      ['Broadcast', 'Bilingual EN + ಕನ್ನಡ'],
    ],
  },
]

export const BLIP = [
  {
    letter: 'B',
    title: 'Bandwidth Saved',
    metric: '2,400×',
    caption: 'less data than streaming raw audio',
    body: 'Audio never leaves the house. Only a classification result and 12 bytes of feature state cross the mesh, so a collapsed sector never congests the channel.',
    tone: 'telemetry',
  },
  {
    letter: 'L',
    title: 'Zero Latency',
    metric: '700 ms',
    caption: 'sensor window to on-device verdict',
    body: 'Inference runs beside the sensor, not in a data centre. Dispatch can begin before a cloud round-trip would even complete its handshake.',
    tone: 'critical',
  },
  {
    letter: 'I',
    title: 'Internet-Free Reliability',
    metric: '0',
    caption: 'cloud, SIM or router dependencies',
    body: 'Landslides take towers down first. KavachPing rides a peer-to-peer radio mesh on 5 V, so the alert path survives exactly the conditions that caused the emergency.',
    tone: 'warn',
  },
  {
    letter: 'P',
    title: '100% RAM-Only Privacy',
    metric: '0 bytes',
    caption: 'of household audio ever persisted',
    body: 'Voice features live in a volatile buffer and are discarded after classification. Nothing is recorded, uploaded or retained — a rescue tool, not a listening device.',
    tone: 'safe',
  },
]

export const BOM = [
  { item: 'ESP32-WROOM-32 DevKit', qty: 2, unit: 250, purpose: 'Sentinel MCU + receiver / Wi-Fi AP' },
  { item: 'MPU6050 6-axis IMU', qty: 2, unit: 65, purpose: 'Collapse, tilt and micro-tap detection' },
  { item: 'INMP441 I2S microphone', qty: 2, unit: 85, purpose: 'Acoustic distress + knock capture' },
  { item: 'MQ-2 gas / smoke sensor', qty: 2, unit: 55, purpose: 'LPG, smoke and combustible gas' },
  { item: 'SSD1306 0.96" OLED', qty: 1, unit: 150, purpose: 'Receiver status + RSSI readout' },
  { item: 'Buzzer, RGB LED, passives', qty: 2, unit: 35, purpose: 'Local siren, reassurance LED' },
  { item: 'Perfboard, headers, wiring', qty: 2, unit: 40, purpose: 'Hand-soldered node assembly' },
  { item: '5 V USB power adapter', qty: 2, unit: 70, purpose: 'Mains / power-bank operation' },
  { item: 'Upcycled enclosures', qty: 2, unit: 20, purpose: 'Dust and splash shielding' },
]

export const BOM_TOTAL = BOM.reduce((sum, row) => sum + row.qty * row.unit, 0)
export const SENTINEL_COST = 565

export const RISK_NODES = [
  {
    id: 'NODE-01',
    x: 200,
    y: 118,
    landslide: 82,
    gas: 24,
    flood: 12,
    note: 'Slope cut behind the house; a 2019 slide scar sits 40 m uphill. Highest landslide exposure in the sector.',
  },
  {
    id: 'NODE-02',
    x: 410,
    y: 96,
    landslide: 38,
    gas: 46,
    flood: 30,
    note: '18 children on site, one exit onto the main lane. Evacuation drill interval is 90 days.',
  },
  {
    id: 'NODE-03',
    x: 520,
    y: 208,
    landslide: 26,
    gas: 88,
    flood: 34,
    note: 'LPG cylinder stored under the stair, tiled roof, infant in the rear room. Highest gas exposure.',
  },
  {
    id: 'NODE-04',
    x: 330,
    y: 252,
    landslide: 18,
    gas: 22,
    flood: 20,
    note: 'Relief shelter on an elevated plinth with generator-backed lighting. Primary evacuation destination.',
  },
  {
    id: 'NODE-05',
    x: 612,
    y: 330,
    landslide: 44,
    gas: 30,
    flood: 79,
    note: 'Riverbank 35 m from the plinth; the 2022 flood line is marked on the eastern wall.',
  },
  {
    id: 'NODE-06',
    x: 148,
    y: 300,
    landslide: 58,
    gas: 41,
    flood: 26,
    note: 'Shared load-bearing walls built in 1974. Single 1.2 m lane access for stretchers.',
  },
]

export const IMPACT = [
  { value: '₹565', label: 'Sentinel cost per home', note: 'Gram Panchayat scale, excluding labour' },
  { value: '< 90 s', label: 'Detection → dispatch target', note: 'Human-in-the-loop CAD handoff' },
  { value: '120', label: 'Pilot households', note: 'Kairangala Phase-1 target' },
  { value: '0', label: 'Cloud / SIM dependencies', note: 'ESP-NOW peer-to-peer only' },
]

export const BLIP_TONE_HEX = {
  telemetry: '#2563EB',
  critical: '#DC2626',
  warn: '#D97706',
  safe: '#059669',
}
