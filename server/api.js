import { getDb, getPersistenceMode, syncDbAfterWrite, syncDbBeforeRead } from './db.js'
import {
  blindIndex,
  decryptPII,
  encryptPII,
  hashPassword,
  isLegacyHash,
  maskPhone,
  normalizePhone,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './security.js'
import { dispatchPhoneAlert, getProviderStatus, saveProviderConfig } from './notifier.js'
import { addSseClient, broadcastSse } from './stream.js'
import {
  computeDistanceAndAngle,
  extractSectorCode,
  formatGpsString,
  getStationForDept,
  isValidCoords,
} from '../shared/geo.js'

const ESP32_ROUTES = new Set([
  '/api/esp32',
  '/api/esp32/heartbeat',
  '/api/esp32/event',
  '/api/esp32/data',
  '/api/esp32/telemetry',
  '/api/telemetry',
  '/api/sensor',
])

function isEsp32Route(pathname) {
  return ESP32_ROUTES.has(pathname) || pathname.startsWith('/api/esp32/')
}

function sendJson(res, status, data, { openCors = false } = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!openCors) {
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*')
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', openCors ? '*' : 'Content-Type, Authorization, X-ESP32-Key')
  res.end(JSON.stringify(data))
}

function parseRawBodyText(raw, contentType = '') {
  const text = String(raw || '').trim()
  if (!text) return {}
  if (contentType.includes('application/x-www-form-urlencoded') || (!text.startsWith('{') && !text.startsWith('[') && text.includes('='))) {
    try {
      const params = new URLSearchParams(text)
      const out = {}
      for (const [k, v] of params.entries()) out[k] = v
      return out
    } catch {
      return {}
    }
  }
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}

function readBody(req, urlObj = null) {
  const queryData = {}
  if (urlObj) {
    for (const [k, v] of urlObj.searchParams.entries()) {
      queryData[k] = v
    }
  }
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve({ ...queryData, ...req.body })
  }
  if (typeof req.body === 'string') {
    const parsed = parseRawBodyText(req.body, req.headers?.['content-type'] || '')
    return Promise.resolve({ ...queryData, ...parsed })
  }
  return new Promise((resolve) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 1024 * 1024) {
        req.destroy()
      }
    })
    req.on('end', () => {
      const parsed = parseRawBodyText(body, req.headers?.['content-type'] || '')
      resolve({ ...queryData, ...parsed })
    })
  })
}

function sanitizeHouseRow(row) {
  const copy = { ...row }
  delete copy.password_hash
  delete copy.phone_hash
  const plainPhone = decryptPII(copy.phone_number)
  const plainRem = decryptPII(copy.personal_reminder_phone || plainPhone)
  copy.phone_masked = maskPhone(plainPhone)
  copy.phone_number = copy.phone_masked
  copy.personal_reminder_phone = maskPhone(plainRem)
  try {
    copy.telemetry = JSON.parse(copy.telemetry_json)
  } catch {
    copy.telemetry = {}
  }
  return copy
}

function addAuditLog(db, eventType, actorId, actorRole, details) {
  const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  db.prepare(`
    INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(logId, eventType, actorId, actorRole, details, new Date().toISOString())
}

async function notifyLocalityPhones(db, { deptId, nodeId, eventType, title, message, severity = 'CRITICAL' }) {
  // Collect deduplicated encrypted phone numbers from locality_recipients + houses_citizens in this dept
  const recipientMap = new Map()

  const localityRows = db.prepare(`
    SELECT recipient_id, label, phone_enc, phone_masked, phone_hash, language
    FROM locality_recipients
    WHERE dept_id = ? AND active = 1
  `).all(deptId)

  for (const r of localityRows) {
    if (r.phone_hash && !recipientMap.has(r.phone_hash)) {
      recipientMap.set(r.phone_hash, {
        label: r.label,
        phone_enc: r.phone_enc,
        phone_masked: r.phone_masked,
      })
    }
  }

  const houseRows = db.prepare(`
    SELECT house_id, head_of_household, phone_number, phone_hash
    FROM houses_citizens
    WHERE assigned_fire_dept_id = ?
  `).all(deptId)

  for (const h of houseRows) {
    const plain = decryptPII(h.phone_number)
    const hash = h.phone_hash || blindIndex(plain)
    if (plain && !recipientMap.has(hash)) {
      recipientMap.set(hash, {
        label: h.head_of_household,
        phone_enc: h.phone_number,
        phone_masked: maskPhone(plain),
      })
    }
  }

  const insertDispatch = db.prepare(`
    INSERT INTO notification_dispatch_log (
      dispatch_id, event_type, dept_id, node_id, recipient_masked, channel, provider, delivery_status, message_preview, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const now = new Date().toISOString()
  const entries = Array.from(recipientMap.values())
  const dispatches = await Promise.all(
    entries.map(async (entry, idx) => {
      const res = await dispatchPhoneAlert({
        toPhoneEncryptedOrPlain: entry.phone_enc,
        title,
        message,
        metadata: { deptId, nodeId, eventType, severity },
      })

      const dispatchId = `DSP-${Date.now()}-${idx}-${Math.floor(100 + Math.random() * 900)}`
      insertDispatch.run(
        dispatchId,
        eventType,
        deptId,
        nodeId || 'SECTOR',
        res.recipient_masked || entry.phone_masked,
        res.channel,
        res.provider,
        res.delivery_status,
        message.slice(0, 220),
        now,
      )

      return {
        dispatch_id: dispatchId,
        label: entry.label,
        recipient_masked: res.recipient_masked || entry.phone_masked,
        channel: res.channel,
        provider: res.provider,
        delivery_status: res.delivery_status,
        liveDelivered: Boolean(res.liveDelivered),
        detail: res.detail,
        created_at: now,
      }
    }),
  )

  broadcastSse('phone_dispatch', { deptId, eventType, count: dispatches.length, dispatches }, { deptId })
  return dispatches
}

const LOGIN_WINDOW_MS = 5 * 60 * 1000
const MAX_LOGIN_FAILURES = 5
const loginFailures = new Map()
const BLOCKED_WEAK_PASSWORDS = new Set(['admin', 'admin0123', 'password', '12345678', '123456', 'root', 'qwerty'])

function getRateKey(req, id) {
  const ip = req.socket?.remoteAddress || 'local'
  return `${ip}:${String(id || '').trim().toLowerCase()}`
}

function checkLoginRateLimit(key) {
  const entry = loginFailures.get(key)
  if (!entry) return { blocked: false, retryAfterSec: 0 }
  if (Date.now() - entry.firstAt > LOGIN_WINDOW_MS) {
    loginFailures.delete(key)
    return { blocked: false, retryAfterSec: 0 }
  }
  if (entry.count >= MAX_LOGIN_FAILURES) {
    const retryAfterSec = Math.max(1, Math.ceil((LOGIN_WINDOW_MS - (Date.now() - entry.firstAt)) / 1000))
    return { blocked: true, retryAfterSec }
  }
  return { blocked: false, retryAfterSec: 0 }
}

function recordLoginFailure(key) {
  const now = Date.now()
  const entry = loginFailures.get(key)
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
    loginFailures.set(key, { count: 1, firstAt: now })
  } else {
    entry.count += 1
  }
}

function clearLoginFailures(key) {
  loginFailures.delete(key)
}

function isWeakPassword(password) {
  const clean = String(password || '').trim()
  if (clean.length < 8) return true
  return BLOCKED_WEAK_PASSWORDS.has(clean.toLowerCase())
}

function generateSectorIds(db, deptId) {
  const sectorCode = extractSectorCode(deptId)
  const prefix = `NODE-${sectorCode}`
  const rows = db.prepare(`SELECT node_id FROM houses_citizens WHERE assigned_fire_dept_id = ? OR node_id LIKE ?`).all(deptId, `${prefix}%`)
  let maxSeq = 0
  const re = new RegExp(`^NODE-${sectorCode}(\\d+)$`, 'i')
  for (const r of rows) {
    const m = String(r.node_id || '').match(re)
    if (m) {
      const n = parseInt(m[1], 10)
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n
    }
  }
  let seq = maxSeq + 1
  const existsStmt = db.prepare('SELECT 1 FROM houses_citizens WHERE node_id = ? OR house_id = ?')
  while (true) {
    const suffix = String(seq).padStart(2, '0')
    const nodeId = `NODE-${sectorCode}${suffix}`
    const houseId = `KP-HOUSE-${sectorCode}${suffix}`
    if (!existsStmt.get(nodeId, houseId)) {
      return { nodeId, houseId }
    }
    seq += 1
  }
}

export async function handleApiRequest(req, realRes) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method
  const openCors = isEsp32Route(pathname)

  if (method === 'OPTIONS') {
    return sendJson(realRes, 200, { ok: true }, { openCors })
  }

  const db = getDb()

  // Direct SSE stream skips response buffering
  if (pathname === '/api/stream' && method === 'GET') {
    await syncDbBeforeRead(false)
    const auth = verifySessionToken(req, url)
    if (!auth) {
      return sendJson(realRes, 401, { error: 'Authentication required to open real-time telemetry stream.' })
    }
    const deptId = auth.dept_id || auth.assigned_fire_dept_id || url.searchParams.get('dept_id') || null
    addSseClient(req, realRes, { deptId })
    return
  }

  // Capture response so mutating requests flush persistent remote KV snapshot before HTTP completes
  let captured = null
  const capturedHeaders = {}
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      capturedHeaders[k] = v
    },
    end(payload) {
      captured = { statusCode: this.statusCode, headers: capturedHeaders, body: payload }
    },
  }

  const isEsp32Push = ESP32_ROUTES.has(pathname) && (method === 'POST' || method === 'GET' || method === 'PUT')
  const isMutating = method !== 'GET' || isEsp32Push

  try {
    await syncDbBeforeRead(isMutating)
    await routeApiRequest(req, res, db, url, pathname, method, openCors)
  } catch (err) {
    console.error('API Error:', err)
    sendJson(res, 500, { error: 'Internal Server Error' }, { openCors })
  }

  if (captured) {
    if (isMutating && captured.statusCode < 400) {
      await syncDbAfterWrite()
    }
    realRes.statusCode = captured.statusCode
    for (const [k, v] of Object.entries(captured.headers)) {
      realRes.setHeader(k, v)
    }
    realRes.end(captured.body)
  }
}

async function routeApiRequest(req, res, db, url, pathname, method, openCors) {
  const auth = verifySessionToken(req, url)

  try {
    // 1. Health & Provider Capabilities
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, {
        status: 'ok',
        engine: 'KavachPing Persistent Encrypted Engine (SQLite WAL + AES-256-GCM)',
        persistence: getPersistenceMode(),
        providers: getProviderStatus(),
        esp32Ready: true,
        esp32Unrestricted: true,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      })
    }

    // 3. Fire Departments Public Summary (No secrets)
    if (pathname === '/api/fire-depts' && method === 'GET') {
      const depts = db.prepare(`
        SELECT dept_id, dept_name, coverage_zone, login_id, contact_number, created_at
        FROM fire_departments
        ORDER BY dept_id ASC
      `).all()
      return sendJson(res, 200, { depts })
    }

    // 4. Gateway Node Directory (Authenticated only — prevents unauthenticated household enumeration)
    if (pathname === '/api/nodes/directory' && method === 'GET') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required.' })
      }
      const rows = db.prepare(`
        SELECT house_id, node_id, address_landmark, assigned_fire_dept_id, sensor_status
        FROM houses_citizens
        ORDER BY node_id ASC
      `).all()
      return sendJson(res, 200, { nodes: rows })
    }

    // 5. Fire Safety Department Strict Login
    if (pathname === '/api/auth/fire-dept/login' && method === 'POST') {
      const { login_id, password } = await readBody(req)
      if (!login_id || !password) {
        return sendJson(res, 400, { error: 'Please provide both Officer / Badge ID and Password.' })
      }

      const normalizedId = login_id.trim().toUpperCase()
      const rateKey = getRateKey(req, normalizedId)
      const limit = checkLoginRateLimit(rateKey)
      if (limit.blocked) {
        return sendJson(res, 429, {
          error: `Too many failed login attempts. Try again in ${limit.retryAfterSec}s.`,
          code: 'RATE_LIMITED',
        })
      }

      const dept = db.prepare('SELECT * FROM fire_departments WHERE login_id = ?').get(normalizedId)
      if (!dept || !verifyPassword(password, dept.password_hash)) {
        recordLoginFailure(rateKey)
        addAuditLog(db, 'LOGIN_FAILED', normalizedId || 'UNKNOWN', 'officer', 'Invalid Fire Safety Department login attempt')
        return sendJson(res, 401, {
          error: 'Unauthorized: Check your verified Fire Safety Department Login ID and Password.',
          code: 'UNAUTHORIZED_STATION',
        })
      }

      clearLoginFailures(rateKey)

      if (isLegacyHash(dept.password_hash)) {
        db.prepare('UPDATE fire_departments SET password_hash = ? WHERE dept_id = ?').run(hashPassword(password), dept.dept_id)
      }

      addAuditLog(db, 'LOGIN', dept.dept_id, 'officer', `Fire Officer authenticated at ${dept.dept_name}`)

      const session = {
        role: 'officer',
        dept_id: dept.dept_id,
        dept_name: dept.dept_name,
        coverage_zone: dept.coverage_zone,
        login_id: dept.login_id,
        contact_number: dept.contact_number,
        officerId: dept.login_id,
        sector: dept.coverage_zone,
      }
      const token = signSessionToken(session)
      return sendJson(res, 200, { ok: true, token, session })
    }

    // 6. Citizen / House Registration (AES-256-GCM PII Encryption + scrypt password + private map coordinates)
    if (pathname === '/api/auth/citizen/register' && method === 'POST') {
      const body = await readBody(req, url)
      const {
        head_of_household,
        phone_number,
        address_landmark,
        assigned_fire_dept_id,
        password,
        vulnerability_notes,
        structure_type,
        occupants_count,
        lat,
        lng,
      } = body

      if (!head_of_household || !phone_number || !address_landmark || !assigned_fire_dept_id || !password) {
        return sendJson(res, 400, { error: 'Please fill in Name, Phone Number, Address, Fire Station, and Password.' })
      }
      if (isWeakPassword(password)) {
        return sendJson(res, 400, { error: 'Choose a stronger password (minimum 8 characters, no default passwords like admin0123).' })
      }
      if (!isValidCoords(lat, lng)) {
        return sendJson(res, 400, { error: 'Please pin your house location on the map so the Fire Safety Department can locate your home.' })
      }

      const dept = db.prepare('SELECT * FROM fire_departments WHERE dept_id = ?').get(assigned_fire_dept_id)
      if (!dept) {
        return sendJson(res, 400, { error: 'Selected Fire Safety Department does not exist.' })
      }

      const normPhone = normalizePhone(phone_number)
      if (!normPhone || normPhone.length < 10 || normPhone.length > 16) {
        return sendJson(res, 400, { error: 'Please enter a valid 10-digit mobile number.' })
      }
      const pHash = blindIndex(normPhone)

      const existing = db.prepare('SELECT house_id FROM houses_citizens WHERE phone_hash = ?').get(pHash)
      if (existing) {
        return sendJson(res, 409, { error: 'A household with this Phone Number is already registered.' })
      }

      const { nodeId: finalNodeId, houseId: finalHouseId } = generateSectorIds(db, dept.dept_id)
      const station = getStationForDept(dept.dept_id)
      const numLat = Number(lat)
      const numLng = Number(lng)
      const gpsCoords = formatGpsString(numLat, numLng)
      const { distanceM, angleDeg } = computeDistanceAndAngle(station.lat, station.lng, numLat, numLng)
      const cleanName = String(head_of_household).trim().slice(0, 100)
      const cleanAddr = String(address_landmark).trim().slice(0, 200)
      const cleanNotes = vulnerability_notes ? String(vulnerability_notes).trim().slice(0, 300) : 'Standard residential household'
      const cleanStruct = structure_type ? String(structure_type).trim().slice(0, 120) : 'Masonry residential'
      const safeOccupants = Math.max(1, Math.min(50, Math.round(Number(occupants_count) || 2)))

      const now = new Date().toISOString()
      const defaultTelemetry = JSON.stringify({
        acoustic: { victim: 0.03, noise: 0.97, db: 34 },
        seismic: { tilt: 1.2, tap: false, conf: 0.04 },
        gas: 105,
        battery: 95,
        espNowLink: 'ACTIVE',
      })

      const encPhone = encryptPII(normPhone)
      db.prepare(`
        INSERT INTO houses_citizens (
          house_id, node_id, head_of_household, phone_number, phone_hash, address_landmark,
          assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
          occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
          gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
          last_updated_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        finalHouseId, finalNodeId, cleanName, encPhone, pHash,
        cleanAddr, dept.dept_id, hashPassword(password),
        cleanNotes, cleanStruct,
        safeOccupants, 'SAFE', -62,
        distanceM, angleDeg,
        gpsCoords, defaultTelemetry, 15, encPhone, now, now,
      )

      // Also enroll phone into locality_recipients for that specific fire sector's emergency broadcasts
      db.prepare(`
        INSERT INTO locality_recipients (
          recipient_id, dept_id, label, phone_enc, phone_masked, phone_hash, language, role_tag, active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `REC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`, dept.dept_id, cleanName,
        encPhone, maskPhone(normPhone), pHash, 'en', 'HOUSEHOLD', 1, now,
      )

      addAuditLog(db, 'REGISTRATION', finalHouseId, 'citizen', `Encrypted household registered (${finalNodeId} / ${finalHouseId}) under ${dept.dept_name} at ${gpsCoords}`)
      broadcastSse('house_registered', {
        house_id: finalHouseId,
        node_id: finalNodeId,
        dept_id: dept.dept_id,
        head_of_household: cleanName,
        distance_m: distanceM,
      }, { deptId: dept.dept_id })

      const session = {
        role: 'citizen',
        house_id: finalHouseId,
        node_id: finalNodeId,
        name: cleanName,
        phone_masked: maskPhone(normPhone),
        address_landmark: cleanAddr,
        gps_coords: gpsCoords,
        distance_m: distanceM,
        ward: dept.coverage_zone,
        assigned_fire_dept_id: dept.dept_id,
        dept_name: dept.dept_name,
        dept_contact: dept.contact_number,
        sensor_status: 'SAFE',
        vulnerability_notes: cleanNotes,
        personal_reminder_days: 15,
        personal_reminder_phone: maskPhone(normPhone),
      }
      const token = signSessionToken(session)
      return sendJson(res, 201, { ok: true, token, session })
    }

    // 7. Citizen Login (Supports House ID, Node ID, or Phone Number via Blind Index)
    if (pathname === '/api/auth/citizen/login' && method === 'POST') {
      const { identifier, password } = await readBody(req)
      if (!identifier || !password) {
        return sendJson(res, 400, { error: 'Please enter your House/Node ID or Phone Number and Password.' })
      }

      const idClean = identifier.trim()
      const rateKey = getRateKey(req, idClean)
      const limit = checkLoginRateLimit(rateKey)
      if (limit.blocked) {
        return sendJson(res, 429, {
          error: `Too many failed login attempts. Try again in ${limit.retryAfterSec}s.`,
          code: 'RATE_LIMITED',
        })
      }

      const phoneLookupHash = blindIndex(idClean)
      const house = db.prepare(`
        SELECT * FROM houses_citizens
        WHERE house_id = ? OR node_id = ? OR phone_hash = ?
      `).get(idClean, idClean.toUpperCase(), phoneLookupHash)

      if (!house || !verifyPassword(password, house.password_hash)) {
        recordLoginFailure(rateKey)
        addAuditLog(db, 'LOGIN_FAILED', idClean || 'UNKNOWN', 'citizen', 'Invalid citizen login attempt')
        return sendJson(res, 401, { error: 'Invalid House/Node ID, Phone Number, or Password.' })
      }

      clearLoginFailures(rateKey)

      if (isLegacyHash(house.password_hash)) {
        db.prepare('UPDATE houses_citizens SET password_hash = ? WHERE house_id = ?').run(hashPassword(password), house.house_id)
      }

      const dept = db.prepare('SELECT * FROM fire_departments WHERE dept_id = ?').get(house.assigned_fire_dept_id)
      addAuditLog(db, 'LOGIN', house.house_id, 'citizen', `Citizen authenticated: ${house.house_id}`)

      const safeHouse = sanitizeHouseRow(house)
      const session = {
        role: 'citizen',
        house_id: safeHouse.house_id,
        node_id: safeHouse.node_id,
        name: safeHouse.head_of_household,
        phone_masked: safeHouse.phone_masked,
        address_landmark: safeHouse.address_landmark,
        ward: dept ? dept.coverage_zone : 'Sector 04',
        assigned_fire_dept_id: safeHouse.assigned_fire_dept_id,
        dept_name: dept ? dept.dept_name : 'Local Fire Station',
        dept_contact: dept ? dept.contact_number : '101',
        sensor_status: safeHouse.sensor_status,
        vulnerability_notes: safeHouse.vulnerability_notes,
        personal_reminder_days: safeHouse.personal_reminder_days,
        personal_reminder_phone: safeHouse.personal_reminder_phone,
      }
      const token = signSessionToken(session)
      return sendJson(res, 200, { ok: true, token, session })
    }

    // 8. Houses List (Strictly Scoped + Masked PII)
    if (pathname === '/api/houses' && method === 'GET') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required to read household telemetry.' })
      }

      const requestedDept = url.searchParams.get('dept_id')
      const statusFilter = url.searchParams.get('status')
      const search = url.searchParams.get('search')

      let query = `
        SELECT h.*, f.dept_name, f.coverage_zone, f.contact_number as dept_contact
        FROM houses_citizens h
        LEFT JOIN fire_departments f ON h.assigned_fire_dept_id = f.dept_id
        WHERE 1=1
      `
      const params = []

      if (auth.role === 'citizen') {
        query += ' AND h.house_id = ?'
        params.push(auth.house_id)
      } else {
        const scopedDept = auth.dept_id || requestedDept
        if (scopedDept) {
          query += ' AND h.assigned_fire_dept_id = ?'
          params.push(scopedDept)
        }
      }

      if (statusFilter && statusFilter !== 'ALL') {
        query += ' AND h.sensor_status = ?'
        params.push(statusFilter)
      }

      if (search) {
        query += ' AND (h.house_id LIKE ? OR h.node_id LIKE ? OR h.head_of_household LIKE ? OR h.address_landmark LIKE ?)'
        const s = `%${search}%`
        params.push(s, s, s, s)
      }

      query += ' ORDER BY h.node_id ASC'
      const rows = db.prepare(query).all(...params)
      const houses = rows.map(sanitizeHouseRow)
      return sendJson(res, 200, { houses, count: houses.length })
    }

    // 9. Single House Details (Authorized Citizen Self or Station Officer)
    if (pathname.startsWith('/api/houses/') && !pathname.endsWith('/status') && !pathname.endsWith('/reminder-settings') && method === 'GET') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required.' })
      }
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', ''))
      const house = db.prepare(`
        SELECT h.*, f.dept_name, f.coverage_zone, f.contact_number as dept_contact
        FROM houses_citizens h
        LEFT JOIN fire_departments f ON h.assigned_fire_dept_id = f.dept_id
        WHERE h.house_id = ? OR h.node_id = ?
      `).get(houseId, houseId)

      if (!house) return sendJson(res, 404, { error: 'House not found' })
      if (auth.role === 'citizen' && house.house_id !== auth.house_id) {
        return sendJson(res, 403, { error: 'Forbidden: cannot access another citizen household record.' })
      }
      if (auth.role === 'officer' && house.assigned_fire_dept_id !== auth.dept_id) {
        return sendJson(res, 403, { error: 'Forbidden: house outside your station coverage zone.' })
      }

      return sendJson(res, 200, { house: sanitizeHouseRow(house) })
    }

    // 9b. Officer Edit House Details & Coordinates (Strictly Officer + Own Sector Only)
    if (
      pathname.startsWith('/api/houses/') &&
      !pathname.endsWith('/status') &&
      !pathname.endsWith('/reminder-settings') &&
      (method === 'PUT' || method === 'PATCH')
    ) {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      if (auth.role !== 'officer') {
        return sendJson(res, 403, { error: 'Forbidden: only Fire Safety officers can edit house records.' })
      }
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', ''))
      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) return sendJson(res, 404, { error: 'House not found' })
      if (existing.assigned_fire_dept_id !== auth.dept_id) {
        return sendJson(res, 403, { error: 'Forbidden: house outside your station coverage zone.' })
      }

      const body = await readBody(req)
      const nextName =
        body.head_of_household !== undefined && String(body.head_of_household).trim()
          ? String(body.head_of_household).trim().slice(0, 100)
          : existing.head_of_household
      const nextAddr =
        body.address_landmark !== undefined && String(body.address_landmark).trim()
          ? String(body.address_landmark).trim().slice(0, 200)
          : existing.address_landmark
      const nextNotes =
        body.vulnerability_notes !== undefined
          ? String(body.vulnerability_notes || '').trim().slice(0, 300) || 'Standard residential household'
          : existing.vulnerability_notes
      const nextStruct =
        body.structure_type !== undefined
          ? String(body.structure_type || '').trim().slice(0, 120) || 'Masonry residential'
          : existing.structure_type
      const nextOccupants =
        body.occupants_count !== undefined
          ? Math.max(1, Math.min(50, Math.round(Number(body.occupants_count) || existing.occupants_count || 2)))
          : existing.occupants_count

      let nextEncPhone = existing.phone_number
      let nextPhoneHash = existing.phone_hash
      let nextRemPhone = existing.personal_reminder_phone
      let phoneChanged = false
      let normNewPhone = ''

      if (body.phone_number !== undefined && String(body.phone_number).trim() !== '') {
        normNewPhone = normalizePhone(body.phone_number)
        if (!normNewPhone || normNewPhone.length < 10 || normNewPhone.length > 16) {
          return sendJson(res, 400, { error: 'Please enter a valid 10-digit mobile number.' })
        }
        const newHash = blindIndex(normNewPhone)
        const conflict = db.prepare('SELECT house_id FROM houses_citizens WHERE phone_hash = ? AND house_id != ?').get(newHash, existing.house_id)
        if (conflict) {
          return sendJson(res, 409, { error: 'Another household already uses this phone number.' })
        }
        nextEncPhone = encryptPII(normNewPhone)
        nextPhoneHash = newHash
        nextRemPhone = nextEncPhone
        phoneChanged = true
      }

      let nextGps = existing.gps_coords
      let nextDist = existing.distance_m
      let nextAngle = existing.angle_deg
      if (body.lat !== undefined && body.lng !== undefined && body.lat !== null && body.lng !== null && body.lat !== '' && body.lng !== '') {
        if (!isValidCoords(body.lat, body.lng)) {
          return sendJson(res, 400, { error: 'Invalid map coordinates provided.' })
        }
        const station = getStationForDept(existing.assigned_fire_dept_id)
        const numLat = Number(body.lat)
        const numLng = Number(body.lng)
        nextGps = formatGpsString(numLat, numLng)
        const metrics = computeDistanceAndAngle(station.lat, station.lng, numLat, numLng)
        nextDist = metrics.distanceM
        nextAngle = metrics.angleDeg
      }

      const now = new Date().toISOString()
      db.prepare(`
        UPDATE houses_citizens
        SET head_of_household = ?, address_landmark = ?, vulnerability_notes = ?, structure_type = ?,
            occupants_count = ?, phone_number = ?, phone_hash = ?, personal_reminder_phone = ?,
            gps_coords = ?, distance_m = ?, angle_deg = ?, last_updated_at = ?
        WHERE house_id = ?
      `).run(
        nextName, nextAddr, nextNotes, nextStruct,
        nextOccupants, nextEncPhone, nextPhoneHash, nextRemPhone,
        nextGps, nextDist, nextAngle, now, existing.house_id,
      )

      if (phoneChanged) {
        const maskedNew = maskPhone(normNewPhone)
        const existingRec = db.prepare('SELECT recipient_id FROM locality_recipients WHERE dept_id = ? AND phone_hash = ?').get(existing.assigned_fire_dept_id, existing.phone_hash)
        if (existingRec && existingRec.recipient_id !== 'REC-PRIMARY-01') {
          db.prepare('UPDATE locality_recipients SET label = ?, phone_enc = ?, phone_masked = ?, phone_hash = ? WHERE recipient_id = ?')
            .run(nextName, nextEncPhone, maskedNew, nextPhoneHash, existingRec.recipient_id)
        } else if (!db.prepare('SELECT 1 FROM locality_recipients WHERE dept_id = ? AND phone_hash = ?').get(existing.assigned_fire_dept_id, nextPhoneHash)) {
          db.prepare(`
            INSERT INTO locality_recipients (
              recipient_id, dept_id, label, phone_enc, phone_masked, phone_hash, language, role_tag, active, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(`REC-${Date.now()}`, existing.assigned_fire_dept_id, nextName, nextEncPhone, maskedNew, nextPhoneHash, 'en', 'HOUSEHOLD', 1, now)
        }
      }

      const updated = db.prepare(`
        SELECT h.*, f.dept_name, f.coverage_zone, f.contact_number as dept_contact
        FROM houses_citizens h
        LEFT JOIN fire_departments f ON h.assigned_fire_dept_id = f.dept_id
        WHERE h.house_id = ?
      `).get(existing.house_id)

      addAuditLog(db, 'HOUSE_UPDATED', auth.login_id, 'officer', `Updated house ${existing.node_id} (${existing.house_id})`)
      broadcastSse('house_updated', { house_id: existing.house_id, node_id: existing.node_id, dept_id: existing.assigned_fire_dept_id }, { deptId: existing.assigned_fire_dept_id })
      return sendJson(res, 200, { ok: true, house: sanitizeHouseRow(updated) })
    }

    // 9c. Officer Delete House Record (Strictly Officer + Own Sector Only)
    if (
      pathname.startsWith('/api/houses/') &&
      !pathname.endsWith('/status') &&
      !pathname.endsWith('/reminder-settings') &&
      method === 'DELETE'
    ) {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      if (auth.role !== 'officer') {
        return sendJson(res, 403, { error: 'Forbidden: only Fire Safety officers can delete house records.' })
      }
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', ''))
      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) return sendJson(res, 404, { error: 'House not found' })
      if (existing.assigned_fire_dept_id !== auth.dept_id) {
        return sendJson(res, 403, { error: 'Forbidden: house outside your station coverage zone.' })
      }

      db.exec('BEGIN')
      try {
        db.prepare('DELETE FROM houses_citizens WHERE house_id = ?').run(existing.house_id)
        if (existing.phone_hash) {
          const stillUsed = db.prepare('SELECT 1 FROM houses_citizens WHERE assigned_fire_dept_id = ? AND phone_hash = ?').get(existing.assigned_fire_dept_id, existing.phone_hash)
          if (!stillUsed) {
            db.prepare("DELETE FROM locality_recipients WHERE dept_id = ? AND phone_hash = ? AND recipient_id != 'REC-PRIMARY-01'")
              .run(existing.assigned_fire_dept_id, existing.phone_hash)
          }
        }
        db.exec('COMMIT')
      } catch (txErr) {
        db.exec('ROLLBACK')
        throw txErr
      }

      addAuditLog(db, 'HOUSE_DELETED', auth.login_id, 'officer', `Deleted house ${existing.node_id} (${existing.house_id})`)
      broadcastSse('house_deleted', { house_id: existing.house_id, node_id: existing.node_id, dept_id: existing.assigned_fire_dept_id }, { deptId: existing.assigned_fire_dept_id })
      return sendJson(res, 200, { ok: true, deleted_house_id: existing.house_id, node_id: existing.node_id })
    }

    // 10. Update House Sensor / Emergency Status
    if (pathname.startsWith('/api/houses/') && pathname.endsWith('/status') && method === 'POST') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required.' })
      }
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', '').replace('/status', ''))
      const body = await readBody(req)
      const { status, telemetry, rssi, actor_id, actor_role } = body

      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) return sendJson(res, 404, { error: 'House not found' })

      if (auth?.role === 'citizen' && existing.house_id !== auth.house_id) {
        return sendJson(res, 403, { error: 'Forbidden' })
      }

      const newStatus = status || existing.sensor_status
      const newTelemetry = telemetry ? JSON.stringify(telemetry) : existing.telemetry_json
      const newRssi = rssi !== undefined ? Number(rssi) : existing.last_rssi_dbm
      const now = new Date().toISOString()

      db.prepare(`
        UPDATE houses_citizens
        SET sensor_status = ?, telemetry_json = ?, last_rssi_dbm = ?, last_updated_at = ?
        WHERE house_id = ?
      `).run(newStatus, newTelemetry, newRssi, now, existing.house_id)

      addAuditLog(db, 'STATUS_CHANGE', actor_id || existing.house_id, actor_role || auth?.role || 'system', `${existing.house_id} -> ${newStatus}`)
      broadcastSse('house_status', { house_id: existing.house_id, node_id: existing.node_id, status: newStatus, updated_at: now }, { deptId: existing.assigned_fire_dept_id })

      let dispatches = []
      if (newStatus === 'CITIZEN_SOS') {
        dispatches = await notifyLocalityPhones(db, {
          deptId: existing.assigned_fire_dept_id,
          nodeId: existing.node_id,
          eventType: 'CITIZEN_SOS',
          title: `SOS ALERT · ${existing.node_id}`,
          message: `KavachPing SOS from ${existing.head_of_household} at ${existing.address_landmark} (${existing.gps_coords}). Respond immediately.`,
          severity: 'CRITICAL',
        })
      }

      return sendJson(res, 200, { ok: true, house_id: existing.house_id, status: newStatus, updated_at: now, dispatches })
    }

    // 11. Citizen Personal Reminder Settings (Encrypted Phone Storage)
    if (pathname.startsWith('/api/houses/') && pathname.endsWith('/reminder-settings') && method === 'POST') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', '').replace('/reminder-settings', ''))
      const body = await readBody(req)
      const { days, phone } = body

      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) return sendJson(res, 404, { error: 'House not found' })
      if (auth.role === 'citizen' && existing.house_id !== auth.house_id) {
        return sendJson(res, 403, { error: 'Forbidden' })
      }

      const norm = phone ? normalizePhone(phone) : decryptPII(existing.phone_number)
      const now = new Date().toISOString()

      db.prepare(`
        UPDATE houses_citizens
        SET personal_reminder_days = ?, personal_reminder_phone = ?, last_updated_at = ?
        WHERE house_id = ?
      `).run(Number(days) || 15, encryptPII(norm), now, existing.house_id)

      addAuditLog(db, 'REMINDER_SETTINGS', existing.house_id, 'citizen', `Updated reminder cadence (${days || 15}d) for ${maskPhone(norm)}`)
      return sendJson(res, 200, { ok: true, phone_masked: maskPhone(norm) })
    }

    // 12. Locality Phone Recipients Management (Pre-seeded with +91 7338656151 + add 2-3+ real numbers)
    if (pathname === '/api/recipients' && method === 'GET') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const deptId = auth.dept_id || auth.assigned_fire_dept_id || url.searchParams.get('dept_id') || 'FD-SEC-04'
      const rows = db.prepare(`
        SELECT recipient_id, dept_id, label, phone_masked, language, role_tag, active, created_at
        FROM locality_recipients
        WHERE dept_id = ?
        ORDER BY created_at ASC
      `).all(deptId)
      return sendJson(res, 200, { recipients: rows, providers: getProviderStatus() })
    }

    if (pathname === '/api/recipients' && method === 'POST') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const { label, phone, language = 'en', role_tag = 'LOCAL_RESIDENT' } = await readBody(req)
      const norm = normalizePhone(phone)
      if (!norm || norm.length < 10) {
        return sendJson(res, 400, { error: 'Please enter a valid 10-digit phone number (e.g. 7338656151).' })
      }
      const deptId = auth.dept_id || auth.assigned_fire_dept_id || 'FD-SEC-04'
      const hash = blindIndex(norm)
      const existing = db.prepare('SELECT recipient_id FROM locality_recipients WHERE phone_hash = ? AND dept_id = ?').get(hash, deptId)
      if (existing) {
        return sendJson(res, 409, { error: 'This phone number is already registered in this locality.' })
      }

      const recipientId = `REC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`
      const now = new Date().toISOString()
      const masked = maskPhone(norm)
      db.prepare(`
        INSERT INTO locality_recipients (
          recipient_id, dept_id, label, phone_enc, phone_masked, phone_hash, language, role_tag, active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        recipientId, deptId, (label || 'Locality Contact').trim(),
        encryptPII(norm), masked, hash, language, role_tag, now,
      )

      addAuditLog(db, 'RECIPIENT_ADDED', auth.login_id || auth.house_id, auth.role, `Added encrypted locality phone ${masked}`)
      return sendJson(res, 201, {
        ok: true,
        recipient: { recipient_id: recipientId, dept_id: deptId, label: (label || 'Locality Contact').trim(), phone_masked: masked, language, role_tag, active: 1, created_at: now },
      })
    }

    if (pathname.startsWith('/api/recipients/') && !pathname.endsWith('/test') && method === 'DELETE') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const recId = decodeURIComponent(pathname.replace('/api/recipients/', ''))
      const deptId = auth.dept_id || auth.assigned_fire_dept_id
      db.prepare('DELETE FROM locality_recipients WHERE recipient_id = ? AND dept_id = ?').run(recId, deptId)
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/recipients/test' && method === 'POST') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const deptId = auth.dept_id || auth.assigned_fire_dept_id || 'FD-SEC-04'
      const dispatches = await notifyLocalityPhones(db, {
        deptId,
        nodeId: 'TEST-VERIFY',
        eventType: 'TEST_PHONE_VERIFY',
        title: 'KavachPing Test Alert',
        message: 'KavachPing Verification: Your locality phone alert line is active for Sector 04 landslide & SOS dispatches.',
        severity: 'INFO',
      })
      const liveCount = dispatches.filter((d) => d.liveDelivered).length
      return sendJson(res, 200, {
        ok: true,
        count: dispatches.length,
        live_delivered_count: liveCount,
        dispatches,
        providers: getProviderStatus(),
      })
    }

    // 13. Notification Gateway Configuration & Dispatch Logs
    if (pathname === '/api/notifications/config' && method === 'GET') {
      if (!auth || auth.role !== 'officer') {
        return sendJson(res, 401, { error: 'Officer authentication required.' })
      }
      return sendJson(res, 200, { providers: getProviderStatus() })
    }

    if (pathname === '/api/notifications/config' && method === 'POST') {
      if (!auth || auth.role !== 'officer') {
        return sendJson(res, 401, { error: 'Officer authentication required.' })
      }
      const body = await readBody(req)
      const status = saveProviderConfig(body)
      addAuditLog(db, 'GATEWAY_CONFIG', auth.login_id, 'officer', `Updated live phone notification gateway (${status.providers.join(', ')})`)
      return sendJson(res, 200, { ok: true, providers: status })
    }

    if (pathname === '/api/notifications/logs' && method === 'GET') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const deptId = auth.dept_id || auth.assigned_fire_dept_id || 'FD-SEC-04'
      const logs = db.prepare(`
        SELECT * FROM notification_dispatch_log
        WHERE dept_id = ?
        ORDER BY created_at DESC
        LIMIT 30
      `).all(deptId)
      return sendJson(res, 200, { logs, providers: getProviderStatus() })
    }

const ALERT_LATCH_HOLD_MS = 4500
const ALERT_STREAK_HOLD_MS = 2500
const LANDSLIDE_RENOTIFY_COOLDOWN_MS = 60000

function parseBoolFlag(val) {
  if (val === true || val === 1) return true
  const s = String(val ?? '').trim().toLowerCase()
  return s === 'true' || s === '1' || s === 'yes' || s === 'on' || s === 'high'
}

function parseFiniteNum(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback
  const num = Number(val)
  return Number.isFinite(num) ? num : fallback
}

function safeJsonParse(raw, fallback = {}) {
  try {
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

    // 14 & 15. OPEN, UNRESTRICTED ESP32 HARDWARE INGESTION (Accepts JSON, Form, or Query Params over POST or GET)
    if (pathname === '/api/esp32/logs' && method === 'GET') {
      const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 15)))
      const deptId = url.searchParams.get('dept_id')
      const rows = deptId
        ? db.prepare('SELECT * FROM esp32_packets WHERE dept_id = ? ORDER BY received_at DESC LIMIT ?').all(deptId, limit)
        : db.prepare('SELECT * FROM esp32_packets ORDER BY received_at DESC LIMIT ?').all(limit)
      return sendJson(res, 200, { packets: rows, count: rows.length }, { openCors: true })
    }

    if (ESP32_ROUTES.has(pathname) && (method === 'POST' || method === 'GET' || method === 'PUT')) {
      const body = await readBody(req, url)

      const rawNode = String(
        body.node_id ?? body.nodeId ?? body.device_id ?? body.deviceId ?? body.id ?? 'NODE-01',
      ).trim()
      const normalizedNodeId = /^\d+$/.test(rawNode)
        ? `NODE-${rawNode.padStart(2, '0')}`
        : rawNode.toUpperCase()

      const rawDept = String(
        body.dept_id ?? body.deptId ?? body.sector_id ?? body.sector ?? '',
      ).trim().toUpperCase()
      const resolvedDeptInput = /^\d+$/.test(rawDept)
        ? `FD-SEC-${rawDept.padStart(2, '0')}`
        : rawDept

      let house = db
        .prepare('SELECT * FROM houses_citizens WHERE node_id = ? OR house_id = ?')
        .get(normalizedNodeId, rawNode)

      const deptRow = resolvedDeptInput
        ? db.prepare('SELECT dept_id FROM fire_departments WHERE dept_id = ? OR UPPER(login_id) = ?').get(resolvedDeptInput, resolvedDeptInput)
        : null
      const fallbackDept = deptRow?.dept_id || 'FD-SEC-04'
      const targetDept = house?.assigned_fire_dept_id || fallbackDept
      const nowMs = Date.now()
      const now = new Date(nowMs).toISOString()

      const tiltDeg = parseFiniteNum(body.tilt_deg ?? body.tilt ?? body.angle ?? body.pitch ?? body.imu_tilt, 1.5)
      const gasPpm = parseFiniteNum(body.gas_ppm ?? body.gas ?? body.mq2 ?? body.ppm ?? body.smoke, 110)
      const rssi = Math.round(parseFiniteNum(body.rssi ?? body.rssi_dbm ?? body.wifi_rssi, -56))
      const battery = Math.max(0, Math.min(100, Math.round(parseFiniteNum(body.battery ?? body.battery_pct ?? body.batt, 92))))
      const isTap = parseBoolFlag(body.tap ?? body.knock ?? body.victim_tap ?? body.impact)
      const acousticDb = parseFiniteNum(body.acoustic_db ?? body.db ?? body.sound ?? body.mic, isTap ? 82 : 36)
      const victimConf = parseFiniteNum(body.victim_conf ?? body.confidence ?? body.conf ?? body.ai_conf, isTap ? 0.94 : 0.04)

      const isSosFlag = parseBoolFlag(body.sos ?? body.emergency ?? body.red_alert ?? body.panic)
      const isLandslideFlag = parseBoolFlag(body.landslide ?? body.landslide_alert)
      const isCollapseFlag = parseBoolFlag(body.collapse ?? body.collapse_alert)
      const isGasFlag = parseBoolFlag(body.gas_alert ?? body.smoke_alert ?? body.fire)
      const isResetFlag = parseBoolFlag(body.reset ?? body.clear)

      const rawEvent = String(
        body.event_type ?? body.event ?? body.status ?? body.alert ?? '',
      ).trim().toUpperCase()

      const explicitSafeSet = new Set(['SAFE', 'OK', 'NORMAL', 'CLEAR', 'CLEARED', 'RESET', 'IDLE', 'NONE'])
      const explicitLandslideSet = new Set(['LANDSLIDE_LARGE_SCALE', 'LANDSLIDE', 'LANDSLIDE_ALERT', 'LANDSLIDE_WARNING'])
      const explicitCollapseSet = new Set(['COLLAPSE_ALERT', 'COLLAPSE', 'IMPACT', 'SEISMIC', 'TILT_ALERT', 'TAP_ALERT'])
      const explicitGasSet = new Set(['GAS_ALERT', 'GAS', 'SMOKE', 'FIRE', 'LPG'])
      const explicitSosSet = new Set(['CITIZEN_SOS', 'SOS', 'SOS_ALERT', 'SOS_ACTIVE', 'SOS_MODE', 'EMERGENCY', 'PANIC', 'RED', 'RED_ALERT', 'ALERT', 'DANGER'])

      const explicitClear = isResetFlag || (Boolean(rawEvent) && explicitSafeSet.has(rawEvent))
      let detectedAlert = null

      if (isLandslideFlag || explicitLandslideSet.has(rawEvent)) {
        detectedAlert = 'LANDSLIDE_LARGE_SCALE'
      } else if (isSosFlag || explicitSosSet.has(rawEvent)) {
        detectedAlert = 'CITIZEN_SOS'
      } else if (isCollapseFlag || explicitCollapseSet.has(rawEvent)) {
        detectedAlert = 'COLLAPSE_ALERT'
      } else if (isGasFlag || explicitGasSet.has(rawEvent)) {
        detectedAlert = 'GAS_ALERT'
      } else if (!explicitClear && (tiltDeg >= 28 || isTap)) {
        detectedAlert = 'COLLAPSE_ALERT'
      } else if (!explicitClear && gasPpm >= 450) {
        detectedAlert = 'GAS_ALERT'
      }

      const prevStatus = house?.sensor_status || 'SAFE'
      const prevTelemetry = safeJsonParse(house?.telemetry_json, {})
      const prevAlertAtMs = prevTelemetry.lastAlertAt ? Date.parse(prevTelemetry.lastAlertAt) : (house?.last_updated_at ? Date.parse(house.last_updated_at) : 0)
      const prevCalmStreak = Number(prevTelemetry.calmStreak) || 0

      let nextStatus = 'SAFE'
      let nextAlertAt = null
      let nextCalmStreak = 0

      if (detectedAlert) {
        nextStatus = detectedAlert
        nextAlertAt = now
        nextCalmStreak = 0
      } else if (explicitClear) {
        nextStatus = 'SAFE'
        nextAlertAt = null
        nextCalmStreak = 0
      } else if (prevStatus === 'CITIZEN_SOS' || prevStatus === 'LANDSLIDE_ALERT' || prevStatus === 'RESCUE_DISPATCHED') {
        // Never allow routine sensor heartbeats without explicit SAFE/RESET to erase active SOS, Landslide, or Rescue lock
        nextStatus = prevStatus
        nextAlertAt = prevTelemetry.lastAlertAt || house?.last_updated_at || now
        nextCalmStreak = prevCalmStreak + 1
      } else if (prevStatus === 'COLLAPSE_ALERT' || prevStatus === 'GAS_ALERT') {
        // Anti-flicker latch: block 1-2s transient calm dips, recover smoothly within ~3-4.5s of genuine return to safe
        const elapsed = Number.isFinite(prevAlertAtMs) ? (nowMs - prevAlertAtMs) : 0
        const nextStreak = prevCalmStreak + 1
        if (elapsed >= ALERT_LATCH_HOLD_MS || (elapsed >= ALERT_STREAK_HOLD_MS && nextStreak >= 2)) {
          nextStatus = 'SAFE'
          nextAlertAt = null
          nextCalmStreak = 0
        } else {
          nextStatus = prevStatus
          nextAlertAt = prevTelemetry.lastAlertAt || house?.last_updated_at || now
          nextCalmStreak = nextStreak
        }
      }

      const telemetryObj = {
        acoustic: { victim: victimConf, noise: Math.max(0, 1 - victimConf), db: acousticDb },
        seismic: { tilt: tiltDeg, tap: isTap || nextStatus === 'COLLAPSE_ALERT', conf: victimConf },
        gas: gasPpm,
        battery,
        espNowLink: 'LIVE_HARDWARE',
        ...(nextAlertAt ? { lastAlertAt: nextAlertAt, calmStreak: nextCalmStreak } : {}),
      }

      // Auto-register previously unseen hardware node into target fire sector so FIRE-04 receives it immediately
      if (!house) {
        const station = getStationForDept(targetDept)
        const hasGps = isValidCoords(body.lat, body.lng)
        const lat = hasGps ? Number(body.lat) : station.lat + 0.0014
        const lng = hasGps ? Number(body.lng) : station.lng + 0.0014
        const gpsCoords = formatGpsString(lat, lng)
        const { distanceM, angleDeg } = computeDistanceAndAngle(station.lat, station.lng, lat, lng)
        const hwHouseId = `KP-HW-${normalizedNodeId.replace(/[^A-Z0-9-]/g, '')}`
        const randPwd = hashPassword(`${Date.now()}-${Math.random()}`)
        const hwStatus = nextStatus === 'LANDSLIDE_LARGE_SCALE' ? 'LANDSLIDE_ALERT' : nextStatus

        db.prepare(`
          INSERT OR IGNORE INTO houses_citizens (
            house_id, node_id, head_of_household, phone_number, phone_hash, address_landmark,
            assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
            occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
            gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
            last_updated_at, created_at
          ) VALUES (?, ?, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 15, '', ?, ?)
        `).run(
          hwHouseId,
          normalizedNodeId,
          String(body.name || `ESP32 Unit (${normalizedNodeId})`).slice(0, 100),
          String(body.locality || body.address || `Live ESP32 Hardware · ${targetDept}`).slice(0, 200),
          targetDept,
          randPwd,
          'Auto-enrolled live ESP32 hardware sentinel node',
          'ESP32 Hardware Node',
          1,
          hwStatus,
          rssi,
          distanceM,
          angleDeg,
          gpsCoords,
          JSON.stringify(telemetryObj),
          now,
          now,
        )
        house = db.prepare('SELECT * FROM houses_citizens WHERE node_id = ?').get(normalizedNodeId)
        broadcastSse('house_registered', {
          house_id: house.house_id,
          node_id: normalizedNodeId,
          dept_id: targetDept,
          head_of_household: house.head_of_household,
          distance_m: distanceM,
        }, { deptId: targetDept })
      }

      // Optional GPS update if ESP32 includes live lat/lng
      let extraGpsSql = ''
      const extraGpsParams = []
      if (isValidCoords(body.lat, body.lng) && house) {
        const station = getStationForDept(targetDept)
        const numLat = Number(body.lat)
        const numLng = Number(body.lng)
        const { distanceM, angleDeg } = computeDistanceAndAngle(station.lat, station.lng, numLat, numLng)
        extraGpsSql = ', gps_coords = ?, distance_m = ?, angle_deg = ?'
        extraGpsParams.push(formatGpsString(numLat, numLng), distanceM, angleDeg)
      }

      db.prepare(`
        INSERT INTO esp32_packets (
          packet_id, node_id, dept_id, event_type, rssi_dbm, tilt_deg, gas_ppm, acoustic_db, victim_conf, battery_pct, raw_json, received_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `PKT-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        normalizedNodeId, targetDept, nextStatus, rssi, tiltDeg, gasPpm,
        acousticDb, victimConf, battery, JSON.stringify(body), now,
      )

      if (nextStatus === 'LANDSLIDE_LARGE_SCALE') {
        const locality = String(body.locality || house?.address_landmark || `Sector ${extractSectorCode(targetDept)}`)
        const latestLs = db.prepare(`
          SELECT alert_id, created_at FROM phone_reminders_and_alerts
          WHERE target_fire_dept_id = ? AND alert_type = 'LANDSLIDE_EVACUATION'
          ORDER BY created_at DESC LIMIT 1
        `).get(targetDept)
        const latestLsMs = latestLs?.created_at ? Date.parse(latestLs.created_at) : 0
        const alreadyActiveLandslide = prevStatus === 'LANDSLIDE_ALERT' && Number.isFinite(latestLsMs) && (nowMs - latestLsMs < LANDSLIDE_RENOTIFY_COOLDOWN_MS)

        db.prepare(`
          UPDATE houses_citizens
          SET sensor_status = 'LANDSLIDE_ALERT', last_updated_at = ?
          WHERE assigned_fire_dept_id = ?
        `).run(now, targetDept)

        if (house) {
          db.prepare(`
            UPDATE houses_citizens
            SET telemetry_json = ?, last_rssi_dbm = ?${extraGpsSql}
            WHERE house_id = ?
          `).run(JSON.stringify({ ...telemetryObj, espNowLink: 'LANDSLIDE_LOCK' }), rssi, ...extraGpsParams, house.house_id)
        }

        if (alreadyActiveLandslide) {
          broadcastSse('esp32_telemetry', {
            node_id: normalizedNodeId,
            dept_id: targetDept,
            status: 'LANDSLIDE_ALERT',
            rssi,
            telemetry: telemetryObj,
            received_at: now,
          }, { deptId: targetDept })
          return sendJson(res, 200, {
            ok: true,
            node_id: normalizedNodeId,
            dept_id: targetDept,
            status: 'LANDSLIDE_ALERT',
            alert_id: latestLs.alert_id,
            notified_count: 0,
            received_at: now,
          }, { openCors: true })
        }

        const alertId = `ALR-LS-${Date.now()}`
        const msgEn = `LARGE-SCALE LANDSLIDE ALERT (${normalizedNodeId}, ${locality}): Tilt ${tiltDeg}°. Evacuate immediately to Gov School / Community Hall Relief Shelter!`
        const msgKn = `ಬೃಹತ್ ಭೂಕುಸಿತ ಎಚ್ಚರಿಕೆ (${normalizedNodeId}, ${locality}): ${tiltDeg}° ಟಿಲ್ಟ್ ಪತ್ತೆಯಾಗಿದೆ. ತಕ್ಷಣವೇ ಸರ್ಕಾರಿ ಶಾಲೆ / ಸಮುದಾಯ ಭವನ ಪರಿಹಾರ ಕೇಂದ್ರಕ್ಕೆ ತೆರಳಿ!`
        const msgHi = `बड़े पैमाने पर भूस्खलन चेतावनी (${normalizedNodeId}, ${locality}): ${tiltDeg}° झुकाव। तुरंत सरकारी स्कूल / सामुदायिक राहत आश्रय की ओर निकलें!`
        const msgTcy = `ಮಲ್ಲ ಗುಡ್ಡೆ ಜರಿಪು ಎಚ್ಚರಿಕೆ (${normalizedNodeId}, ${locality}): ${tiltDeg}° ಟಿಲ್ಟ್ ತೋಜುದುಂಡು. ಒಟ್ಟಾರೆ ಸರ್ಕಾರಿ ಶಾಲೆ / ಸಮುದಾಯ ಭವನ ಆಶ್ರಯೊಗು ಪೋಲೆ!`

        db.prepare(`
          INSERT INTO phone_reminders_and_alerts (
            alert_id, target_fire_dept_id, target_house_ids, alert_type,
            message_en, message_kn, message_hi, message_tcy, delivery_channels, sent_by_dept, created_at, acknowledged_by_houses
          ) VALUES (?, ?, 'ALL_COVERED_HOUSES', 'LANDSLIDE_EVACUATION', ?, ?, ?, ?, ?, ?, ?, '[]')
        `).run(
          alertId, targetDept, msgEn, msgKn, msgHi, msgTcy,
          JSON.stringify(['SMS / Phone Alert', 'ESP-NOW Mesh', 'In-App Push']),
          `ESP32-${normalizedNodeId}`, now,
        )

        const dispatches = await notifyLocalityPhones(db, {
          deptId: targetDept,
          nodeId: normalizedNodeId,
          eventType: 'LANDSLIDE_LARGE_SCALE',
          title: `CRITICAL LANDSLIDE · ${locality}`,
          message: `${msgEn} Coords: ${house?.gps_coords || '12.8591° N, 74.8384° E'}`,
          severity: 'CRITICAL',
        })

        addAuditLog(db, 'LANDSLIDE_LOCALITY_ALERT', normalizedNodeId, 'esp32', `ESP32 triggered landslide; notified ${dispatches.length} phone(s).`)
        broadcastSse('landslide_alert', {
          alert_id: alertId,
          node_id: normalizedNodeId,
          dept_id: targetDept,
          tilt_deg: tiltDeg,
          locality,
          dispatches_count: dispatches.length,
          received_at: now,
          message_en: msgEn,
          message_kn: msgKn,
          message_hi: msgHi,
          message_tcy: msgTcy,
        }, { deptId: targetDept })

        return sendJson(res, 200, {
          ok: true,
          node_id: normalizedNodeId,
          dept_id: targetDept,
          status: 'LANDSLIDE_ALERT',
          alert_id: alertId,
          notified_count: dispatches.length,
          received_at: now,
        }, { openCors: true })
      }

      if (house) {
        db.prepare(`
          UPDATE houses_citizens
          SET sensor_status = ?, telemetry_json = ?, last_rssi_dbm = ?, last_updated_at = ?${extraGpsSql}
          WHERE house_id = ?
        `).run(nextStatus, JSON.stringify(telemetryObj), rssi, now, ...extraGpsParams, house.house_id)
      }

      // Emit real-time UI update BEFORE awaiting external SMS/push dispatches
      broadcastSse('esp32_telemetry', {
        node_id: normalizedNodeId,
        dept_id: targetDept,
        status: nextStatus,
        rssi,
        telemetry: telemetryObj,
        received_at: now,
      }, { deptId: targetDept })

      let dispatches = []
      const shouldNotify =
        (nextStatus === 'COLLAPSE_ALERT' || nextStatus === 'GAS_ALERT' || nextStatus === 'CITIZEN_SOS') &&
        (pathname === '/api/esp32/event' || house?.sensor_status !== nextStatus)

      if (shouldNotify) {
        dispatches = await notifyLocalityPhones(db, {
          deptId: targetDept,
          nodeId: normalizedNodeId,
          eventType: nextStatus,
          title: `${nextStatus} · ${normalizedNodeId}`,
          message: `ESP32 ${normalizedNodeId} (${house?.address_landmark || targetDept}): ${nextStatus}. Tilt ${tiltDeg}°, Gas ${gasPpm} ppm.`,
          severity: 'CRITICAL',
        })
      }

      return sendJson(res, 200, {
        ok: true,
        node_id: normalizedNodeId,
        dept_id: targetDept,
        status: nextStatus,
        tilt_deg: tiltDeg,
        gas_ppm: gasPpm,
        notified_count: dispatches.length,
        received_at: now,
      }, { openCors: true })
    }

    // 16. Alerts List
    if (pathname === '/api/alerts' && method === 'GET') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Authentication required to view sector alerts.' })
      }
      const deptId = auth.dept_id || auth.assigned_fire_dept_id || url.searchParams.get('dept_id')
      const houseId = auth.role === 'citizen' ? auth.house_id : url.searchParams.get('house_id')

      let query = 'SELECT * FROM phone_reminders_and_alerts WHERE 1=1'
      const params = []
      if (deptId) {
        query += ' AND target_fire_dept_id = ?'
        params.push(deptId)
      }
      query += ' ORDER BY created_at DESC LIMIT 30'

      const rows = db.prepare(query).all(...params)
      const alerts = rows.map((r) => {
        const item = { ...r }
        try { item.delivery_channels = JSON.parse(item.delivery_channels) } catch { item.delivery_channels = ['SMS', 'In-App'] }
        try { item.acknowledged_by_houses = JSON.parse(item.acknowledged_by_houses) } catch { item.acknowledged_by_houses = [] }
        return item
      })

      let filtered = alerts
      if (houseId) {
        filtered = alerts.filter((a) => {
          if (a.target_house_ids === 'ALL_COVERED_HOUSES') return true
          try {
            const arr = JSON.parse(a.target_house_ids)
            return Array.isArray(arr) && (arr.includes(houseId) || arr.includes('ALL'))
          } catch {
            return String(a.target_house_ids || '').includes(houseId)
          }
        })
      }
      return sendJson(res, 200, { alerts: filtered, total: filtered.length })
    }

    // 17. Send Alert / Evacuation Broadcast (Also triggers locality phone delivery)
    if (pathname === '/api/alerts' && method === 'POST') {
      if (!auth || auth.role !== 'officer') {
        return sendJson(res, 401, { error: 'Officer authentication required to transmit broadcasts.' })
      }
      const body = await readBody(req)
      const {
        target_fire_dept_id,
        target_house_ids,
        alert_type,
        message_en,
        message_kn,
        message_hi,
        message_tcy,
        delivery_channels,
        sent_by_dept,
      } = body

      const deptId = auth.dept_id || target_fire_dept_id
      if (!deptId || !alert_type || !message_en) {
        return sendJson(res, 400, { error: 'Missing required broadcast parameters.' })
      }

      const alertId = `ALR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`
      const channelsJson = JSON.stringify(delivery_channels || ['In-App Push', 'SMS / Phone Alert', 'ESP-NOW Mesh'])
      const targetHousesJson = typeof target_house_ids === 'string' ? target_house_ids : JSON.stringify(target_house_ids || 'ALL_COVERED_HOUSES')
      const now = new Date().toISOString()

      db.prepare(`
        INSERT INTO phone_reminders_and_alerts (
          alert_id, target_fire_dept_id, target_house_ids, alert_type,
          message_en, message_kn, message_hi, message_tcy, delivery_channels, sent_by_dept, created_at, acknowledged_by_houses
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]')
      `).run(
        alertId, deptId, targetHousesJson, alert_type,
        message_en, message_kn || message_en, message_hi || message_en, message_tcy || message_kn || message_en,
        channelsJson, sent_by_dept || auth.login_id, now,
      )

      if (alert_type === 'RESCUE_DISPATCHED' && target_house_ids !== 'ALL_COVERED_HOUSES') {
        const targets = Array.isArray(target_house_ids) ? target_house_ids : [target_house_ids]
        for (const tid of targets) {
          db.prepare(`
            UPDATE houses_citizens
            SET sensor_status = 'RESCUE_DISPATCHED', last_updated_at = ?
            WHERE house_id = ? OR node_id = ?
          `).run(now, tid, tid)
        }
      }

      const dispatches = await notifyLocalityPhones(db, {
        deptId,
        nodeId: target_house_ids === 'ALL_COVERED_HOUSES' ? 'ALL_LOCALITY' : String(target_house_ids),
        eventType: alert_type,
        title: `KavachPing ${alert_type}`,
        message: message_en,
        severity: alert_type === 'EVACUATION_WARNING' ? 'CRITICAL' : 'HIGH',
      })

      addAuditLog(db, 'ALERT_BROADCAST', auth.login_id, 'officer', `Broadcast [${alert_type}] sent to ${dispatches.length} phone(s)`)
      broadcastSse('alert_broadcast', { alert_id: alertId, alert_type, deptId, message_en }, { deptId })

      return sendJson(res, 201, {
        ok: true,
        alert_id: alertId,
        notified_count: dispatches.length,
        dispatches,
      })
    }

    // 18. Citizen Acknowledge Alert ("I Am Safe")
    if (pathname.startsWith('/api/alerts/') && pathname.endsWith('/acknowledge') && method === 'POST') {
      if (!auth) return sendJson(res, 401, { error: 'Authentication required.' })
      const alertId = decodeURIComponent(pathname.replace('/api/alerts/', '').replace('/acknowledge', ''))
      const body = await readBody(req)
      const houseId = auth.role === 'citizen' ? auth.house_id : body.house_id
      const citizenName = body.citizen_name || auth.name || houseId

      if (!houseId) return sendJson(res, 400, { error: 'house_id is required.' })

      const alert = db.prepare('SELECT * FROM phone_reminders_and_alerts WHERE alert_id = ?').get(alertId)
      if (!alert) return sendJson(res, 404, { error: 'Alert not found' })

      let acks = []
      try { acks = JSON.parse(alert.acknowledged_by_houses) } catch { acks = [] }
      const now = new Date().toISOString()
      if (!acks.some((a) => a.house_id === houseId)) {
        acks.push({ house_id: houseId, citizen_name: citizenName, acknowledged_at: now, status: 'SAFE_ACKNOWLEDGED' })
      }

      db.prepare('UPDATE phone_reminders_and_alerts SET acknowledged_by_houses = ? WHERE alert_id = ?').run(JSON.stringify(acks), alertId)
      db.prepare(`
        UPDATE houses_citizens
        SET sensor_status = 'SAFE', last_updated_at = ?
        WHERE house_id = ? OR node_id = ?
      `).run(now, houseId, houseId)

      addAuditLog(db, 'ACKNOWLEDGE', houseId, auth.role, `Acknowledged ${alertId} as SAFE`)
      return sendJson(res, 200, { ok: true, acknowledged_at: now })
    }

    // 19. Protected Database Inspector (Authenticated & Privacy-Masked)
    if (pathname === '/api/records/lookup' && method === 'GET') {
      if (!auth) {
        return sendJson(res, 401, { error: 'Sign in as a Citizen or Fire Officer to inspect encrypted database records.' })
      }

      const table = url.searchParams.get('table') || 'all'
      const search = url.searchParams.get('search')
      const scopedDept = auth.dept_id || auth.assigned_fire_dept_id

      const result = {
        database_file: 'kavachping.db (AES-256-GCM Phone Encryption Active)',
        persistence: getPersistenceMode(),
        retrieved_at: new Date().toISOString(),
      }

      if (table === 'all' || table === 'fire_departments') {
        result.fire_departments = db.prepare(
          'SELECT dept_id, dept_name, coverage_zone, login_id, contact_number, created_at FROM fire_departments ORDER BY dept_id ASC'
        ).all()
      }

      if (table === 'all' || table === 'houses_citizens') {
        let q = `
          SELECT house_id, node_id, head_of_household, phone_number, address_landmark,
                 assigned_fire_dept_id, vulnerability_notes, structure_type, occupants_count,
                 sensor_status, last_rssi_dbm, distance_m, angle_deg, gps_coords,
                 personal_reminder_days, personal_reminder_phone, last_updated_at, created_at
          FROM houses_citizens WHERE 1=1
        `
        const p = []
        if (auth.role === 'citizen') {
          q += ' AND house_id = ?'
          p.push(auth.house_id)
        } else if (scopedDept) {
          q += ' AND assigned_fire_dept_id = ?'
          p.push(scopedDept)
        }
        if (search) {
          q += ' AND (house_id LIKE ? OR node_id LIKE ? OR head_of_household LIKE ? OR address_landmark LIKE ?)'
          const s = `%${search}%`
          p.push(s, s, s, s)
        }
        q += ' ORDER BY node_id ASC'
        result.houses_citizens = db.prepare(q).all(...p).map(sanitizeHouseRow)
      }

      if (table === 'all' || table === 'phone_reminders_and_alerts') {
        const rows = db.prepare('SELECT * FROM phone_reminders_and_alerts WHERE target_fire_dept_id = ? ORDER BY created_at DESC LIMIT 30').all(scopedDept)
        result.phone_reminders_and_alerts = rows.map((a) => {
          try { a.delivery_channels = JSON.parse(a.delivery_channels) } catch {}
          try { a.acknowledged_by_houses = JSON.parse(a.acknowledged_by_houses) } catch {}
          return a
        })
      }

      if (auth.role === 'officer' && (table === 'all' || table === 'notification_dispatch_log')) {
        result.notification_dispatch_log = db.prepare(
          'SELECT * FROM notification_dispatch_log WHERE dept_id = ? ORDER BY created_at DESC LIMIT 30'
        ).all(scopedDept)
      }

      if (auth.role === 'officer' && (table === 'all' || table === 'audit_logs')) {
        result.audit_logs = db.prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 50').all()
      }

      return sendJson(res, 200, result)
    }

    return sendJson(res, 404, { error: `Endpoint not found: ${method} ${pathname}` })
  } catch (err) {
    console.error('API Error:', err)
    return sendJson(res, 500, { error: 'Internal Server Error' })
  }
}
