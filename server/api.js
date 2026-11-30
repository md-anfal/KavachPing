import { getDb, hashPassword, verifyPassword } from './db.js'
import crypto from 'node:crypto'

export async function handleApiRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method

  // Helper to send JSON responses
  const sendJson = (status, data) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    res.end(JSON.stringify(data))
  }

  if (method === 'OPTIONS') {
    return sendJson(200, { ok: true })
  }

  // Parse JSON body for POST/PUT requests
  const readBody = () =>
    new Promise((resolve) => {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {})
        } catch {
          resolve({})
        }
      })
    })

  const db = getDb()

  try {
    // 1. Health check
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(200, {
        status: 'ok',
        engine: 'KavachPing Persistent Engine (SQLite + Node 24)',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      })
    }

    // 2. Fire Departments List
    if (pathname === '/api/fire-depts' && method === 'GET') {
      const depts = db.prepare(`
        SELECT dept_id, dept_name, coverage_zone, login_id, contact_number, created_at
        FROM fire_departments
        ORDER BY dept_id ASC
      `).all()
      return sendJson(200, { depts })
    }

    // 3. Fire Safety Department Strict Login (No Self-Registration)
    if (pathname === '/api/auth/fire-dept/login' && method === 'POST') {
      const { login_id, password } = await readBody()

      if (!login_id || !password) {
        return sendJson(400, { error: 'Please provide both Badge / Login ID and Password.' })
      }

      const dept = db.prepare('SELECT * FROM fire_departments WHERE login_id = ?').get(login_id.trim().toUpperCase())

      if (!dept) {
        return sendJson(401, {
          error: 'Unauthorized: Fire Safety Department access is restricted to verified station credentials only.',
          code: 'UNAUTHORIZED_STATION_ID',
        })
      }

      if (!verifyPassword(password, dept.password_hash)) {
        return sendJson(401, {
          error: 'Invalid password for this Fire Safety Department account. Check station credentials or contact HQ.',
          code: 'INVALID_STATION_PASSWORD',
        })
      }

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'LOGIN',
        dept.dept_id,
        'officer',
        `Fire Officer authenticated at ${dept.dept_name} (${dept.coverage_zone})`,
        new Date().toISOString()
      )

      return sendJson(200, {
        ok: true,
        session: {
          role: 'officer',
          dept_id: dept.dept_id,
          dept_name: dept.dept_name,
          coverage_zone: dept.coverage_zone,
          login_id: dept.login_id,
          contact_number: dept.contact_number,
          officerId: dept.login_id,
          sector: dept.coverage_zone,
        },
      })
    }

    // 4. Citizen / House Registration
    if (pathname === '/api/auth/citizen/register' && method === 'POST') {
      const body = await readBody()
      const {
        house_id,
        head_of_household,
        phone_number,
        address_landmark,
        assigned_fire_dept_id,
        password,
        vulnerability_notes,
        structure_type,
        occupants_count,
      } = body

      if (!head_of_household || !phone_number || !address_landmark || !assigned_fire_dept_id || !password) {
        return sendJson(400, { error: 'Please fill in all required fields (Name, Phone, Address, Covering Fire Dept, Password).' })
      }

      // Check if fire department exists
      const dept = db.prepare('SELECT * FROM fire_departments WHERE dept_id = ?').get(assigned_fire_dept_id)
      if (!dept) {
        return sendJson(400, { error: 'Selected Fire Safety Department does not exist.' })
      }

      const finalHouseId = (house_id && house_id.trim()) || `KP-HOUSE-${Math.floor(100 + Math.random() * 900)}`
      const finalNodeId = `NODE-${Math.floor(10 + Math.random() * 90)}`

      // Check unique
      const existing = db.prepare('SELECT house_id FROM houses_citizens WHERE house_id = ? OR phone_number = ?').get(finalHouseId, phone_number.trim())
      if (existing) {
        return sendJson(409, { error: 'A house with this ID or Phone Number is already registered. Please log in instead.' })
      }

      const now = new Date().toISOString()
      const defaultTelemetry = JSON.stringify({
        acoustic: { victim: 0.02, noise: 0.98, db: 32 },
        seismic: { tilt: 1.2, tap: false, conf: 0.04 },
        gas: 105,
        battery: 95,
        espNowLink: 'ACTIVE',
      })

      db.prepare(`
        INSERT INTO houses_citizens (
          house_id, node_id, head_of_household, phone_number, address_landmark,
          assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
          occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
          gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
          last_updated_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        finalHouseId,
        finalNodeId,
        head_of_household.trim(),
        phone_number.trim(),
        address_landmark.trim(),
        assigned_fire_dept_id,
        hashPassword(password),
        vulnerability_notes ? vulnerability_notes.trim() : 'Standard residential household',
        structure_type ? structure_type.trim() : 'Masonry residential',
        Number(occupants_count) || 2,
        'SAFE',
        -62,
        Math.floor(80 + Math.random() * 150),
        Math.floor(-180 + Math.random() * 360),
        '12.8715° N, 74.8492° E',
        defaultTelemetry,
        15,
        phone_number.trim(),
        now,
        now
      )

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'REGISTRATION',
        finalHouseId,
        'citizen',
        `Registered citizen: ${head_of_household.trim()} (${finalHouseId}) assigned to ${dept.dept_name}`,
        now
      )

      const savedHouse = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ?').get(finalHouseId)
      delete savedHouse.password_hash

      return sendJson(201, {
        ok: true,
        message: 'House registration successful! Welcome to KavachPing.',
        session: {
          role: 'citizen',
          house_id: savedHouse.house_id,
          node_id: savedHouse.node_id,
          name: savedHouse.head_of_household,
          phone_number: savedHouse.phone_number,
          address_landmark: savedHouse.address_landmark,
          ward: dept.coverage_zone,
          assigned_fire_dept_id: dept.dept_id,
          dept_name: dept.dept_name,
          dept_contact: dept.contact_number,
          sensor_status: savedHouse.sensor_status,
          vulnerability_notes: savedHouse.vulnerability_notes,
          personal_reminder_days: savedHouse.personal_reminder_days,
          personal_reminder_phone: savedHouse.personal_reminder_phone,
        },
      })
    }

    // 5. Citizen / House Login
    if (pathname === '/api/auth/citizen/login' && method === 'POST') {
      const { identifier, password } = await readBody()

      if (!identifier || !password) {
        return sendJson(400, { error: 'Please enter your House/Node ID or Phone Number and Password.' })
      }

      const idClean = identifier.trim()
      const house = db.prepare(`
        SELECT * FROM houses_citizens
        WHERE house_id = ? OR node_id = ? OR phone_number = ?
      `).get(idClean, idClean, idClean)

      if (!house) {
        return sendJson(401, { error: 'No registered house found with that ID or Phone Number.' })
      }

      if (!verifyPassword(password, house.password_hash)) {
        return sendJson(401, { error: 'Incorrect password for this house account.' })
      }

      const dept = db.prepare('SELECT * FROM fire_departments WHERE dept_id = ?').get(house.assigned_fire_dept_id)

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'LOGIN',
        house.house_id,
        'citizen',
        `Citizen logged in: ${house.head_of_household} (${house.house_id})`,
        new Date().toISOString()
      )

      return sendJson(200, {
        ok: true,
        session: {
          role: 'citizen',
          house_id: house.house_id,
          node_id: house.node_id,
          name: house.head_of_household,
          phone_number: house.phone_number,
          address_landmark: house.address_landmark,
          ward: dept ? dept.coverage_zone : 'Local Ward',
          assigned_fire_dept_id: house.assigned_fire_dept_id,
          dept_name: dept ? dept.dept_name : 'Local Fire Station',
          dept_contact: dept ? dept.contact_number : '101',
          sensor_status: house.sensor_status,
          vulnerability_notes: house.vulnerability_notes,
          personal_reminder_days: house.personal_reminder_days,
          personal_reminder_phone: house.personal_reminder_phone,
        },
      })
    }

    // 6. Houses List (Scoped by Department for Fire Officer)
    if (pathname === '/api/houses' && method === 'GET') {
      const deptId = url.searchParams.get('dept_id')
      const statusFilter = url.searchParams.get('status')
      const search = url.searchParams.get('search')

      let query = `
        SELECT h.*, f.dept_name, f.coverage_zone, f.contact_number as dept_contact
        FROM houses_citizens h
        LEFT JOIN fire_departments f ON h.assigned_fire_dept_id = f.dept_id
        WHERE 1=1
      `
      const params = []

      // Strict department scoping
      if (deptId) {
        query += ' AND h.assigned_fire_dept_id = ?'
        params.push(deptId)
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

      query += ' ORDER BY h.house_id ASC'

      const rows = db.prepare(query).all(...params)
      const houses = rows.map((r) => {
        const copy = { ...r }
        delete copy.password_hash
        try {
          copy.telemetry = JSON.parse(copy.telemetry_json)
        } catch {
          copy.telemetry = {}
        }
        return copy
      })

      return sendJson(200, { houses, count: houses.length, scopedDeptId: deptId || null })
    }

    // 7. Single House Details
    if (pathname.startsWith('/api/houses/') && !pathname.endsWith('/status') && !pathname.endsWith('/reminder-settings') && method === 'GET') {
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', ''))
      const house = db.prepare(`
        SELECT h.*, f.dept_name, f.coverage_zone, f.contact_number as dept_contact
        FROM houses_citizens h
        LEFT JOIN fire_departments f ON h.assigned_fire_dept_id = f.dept_id
        WHERE h.house_id = ? OR h.node_id = ?
      `).get(houseId, houseId)

      if (!house) {
        return sendJson(404, { error: 'House not found' })
      }

      delete house.password_hash
      try {
        house.telemetry = JSON.parse(house.telemetry_json)
      } catch {
        house.telemetry = {}
      }
      return sendJson(200, { house })
    }

    // 8. Update House Sensor / Emergency Status (SOS, Collapse, Gas, Dispatch, Safe)
    if (pathname.startsWith('/api/houses/') && pathname.endsWith('/status') && method === 'POST') {
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', '').replace('/status', ''))
      const body = await readBody()
      const { status, telemetry, rssi, actor_id, actor_role } = body

      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) {
        return sendJson(404, { error: 'House not found' })
      }

      const newStatus = status || existing.sensor_status
      let newTelemetry = existing.telemetry_json
      if (telemetry) {
        newTelemetry = JSON.stringify(telemetry)
      }
      const newRssi = rssi !== undefined ? Number(rssi) : existing.last_rssi_dbm
      const now = new Date().toISOString()

      db.prepare(`
        UPDATE houses_citizens
        SET sensor_status = ?, telemetry_json = ?, last_rssi_dbm = ?, last_updated_at = ?
        WHERE house_id = ?
      `).run(newStatus, newTelemetry, newRssi, now, existing.house_id)

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'STATUS_CHANGE',
        actor_id || existing.house_id,
        actor_role || 'system',
        `House ${existing.house_id} status changed from ${existing.sensor_status} to ${newStatus}`,
        now
      )

      return sendJson(200, {
        ok: true,
        house_id: existing.house_id,
        status: newStatus,
        last_updated_at: now,
      })
    }

    // 9. Update Citizen Personal Reminder Settings
    if (pathname.startsWith('/api/houses/') && pathname.endsWith('/reminder-settings') && method === 'POST') {
      const houseId = decodeURIComponent(pathname.replace('/api/houses/', '').replace('/reminder-settings', ''))
      const body = await readBody()
      const { days, phone } = body

      const existing = db.prepare('SELECT * FROM houses_citizens WHERE house_id = ? OR node_id = ?').get(houseId, houseId)
      if (!existing) {
        return sendJson(404, { error: 'House not found' })
      }

      const now = new Date().toISOString()
      db.prepare(`
        UPDATE houses_citizens
        SET personal_reminder_days = ?, personal_reminder_phone = ?, last_updated_at = ?
        WHERE house_id = ?
      `).run(Number(days) || 15, (phone || existing.phone_number).trim(), now, existing.house_id)

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'REMINDER_SETTINGS',
        existing.house_id,
        'citizen',
        `Personal safety reminder configured every ${days || 15} days for ${phone || existing.phone_number}`,
        now
      )

      return sendJson(200, { ok: true, message: 'Personal reminder preferences saved to database.' })
    }

    // 10. Phone Reminders and Alerts: List
    if (pathname === '/api/alerts' && method === 'GET') {
      const deptId = url.searchParams.get('dept_id')
      const houseId = url.searchParams.get('house_id')

      let query = 'SELECT * FROM phone_reminders_and_alerts WHERE 1=1'
      const params = []

      if (deptId) {
        query += ' AND target_fire_dept_id = ?'
        params.push(deptId)
      }

      query += ' ORDER BY created_at DESC'

      const rows = db.prepare(query).all(...params)
      const alerts = rows.map((r) => {
        const item = { ...r }
        try {
          item.delivery_channels = JSON.parse(item.delivery_channels)
        } catch {
          item.delivery_channels = ['SMS', 'In-App']
        }
        try {
          item.acknowledged_by_houses = JSON.parse(item.acknowledged_by_houses)
        } catch {
          item.acknowledged_by_houses = []
        }
        return item
      })

      // If houseId is supplied, filter alerts that target this house or ALL_COVERED_HOUSES
      let filtered = alerts
      if (houseId) {
        filtered = alerts.filter((a) => {
          if (a.target_house_ids === 'ALL_COVERED_HOUSES') return true
          try {
            const arr = JSON.parse(a.target_house_ids)
            return Array.isArray(arr) && (arr.includes(houseId) || arr.includes('ALL'))
          } catch {
            return a.target_house_ids.includes(houseId)
          }
        })
      }

      return sendJson(200, { alerts: filtered, total: filtered.length })
    }

    // 11. Phone Reminders and Alerts: Send (Targeted or Broadcast)
    if (pathname === '/api/alerts' && method === 'POST') {
      const body = await readBody()
      const {
        target_fire_dept_id,
        target_house_ids, // "ALL_COVERED_HOUSES" or ["KP-HOUSE-101"]
        alert_type,
        message_en,
        message_kn,
        delivery_channels,
        sent_by_dept,
      } = body

      if (!target_fire_dept_id || !alert_type || !message_en) {
        return sendJson(400, { error: 'Missing required broadcast/reminder parameters.' })
      }

      const alertId = `ALR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`
      const channelsJson = JSON.stringify(delivery_channels || ['In-App Push', 'SMS / Phone Alert', 'Web Push'])
      const targetHousesJson = typeof target_house_ids === 'string' ? target_house_ids : JSON.stringify(target_house_ids || 'ALL_COVERED_HOUSES')
      const now = new Date().toISOString()

      db.prepare(`
        INSERT INTO phone_reminders_and_alerts (
          alert_id, target_fire_dept_id, target_house_ids, alert_type,
          message_en, message_kn, delivery_channels, sent_by_dept, created_at, acknowledged_by_houses
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        alertId,
        target_fire_dept_id,
        targetHousesJson,
        alert_type,
        message_en,
        message_kn || message_en,
        channelsJson,
        sent_by_dept || 'FIRE-COMMAND',
        now,
        '[]'
      )

      // If alert_type is RESCUE_DISPATCHED, update target house state
      if (alert_type === 'RESCUE_DISPATCHED') {
        let targets = []
        if (target_house_ids !== 'ALL_COVERED_HOUSES') {
          targets = Array.isArray(target_house_ids) ? target_house_ids : [target_house_ids]
        }
        for (const tid of targets) {
          db.prepare(`
            UPDATE houses_citizens
            SET sensor_status = 'RESCUE_DISPATCHED', last_updated_at = ?
            WHERE house_id = ? OR node_id = ?
          `).run(now, tid, tid)
        }
      }

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'ALERT_BROADCAST',
        sent_by_dept || 'FIRE-COMMAND',
        'officer',
        `Broadcast alert [${alert_type}] sent to ${targetHousesJson} under ${target_fire_dept_id}`,
        now
      )

      return sendJson(201, {
        ok: true,
        alert_id: alertId,
        message: 'Phone reminder and emergency broadcast logged and delivered successfully.',
      })
    }

    // 12. Citizen Acknowledge Alert ("I Am Safe")
    if (pathname.startsWith('/api/alerts/') && pathname.endsWith('/acknowledge') && method === 'POST') {
      const alertId = decodeURIComponent(pathname.replace('/api/alerts/', '').replace('/acknowledge', ''))
      const body = await readBody()
      const { house_id, citizen_name } = body

      if (!house_id) {
        return sendJson(400, { error: 'house_id is required to acknowledge an alert.' })
      }

      const alert = db.prepare('SELECT * FROM phone_reminders_and_alerts WHERE alert_id = ?').get(alertId)
      if (!alert) {
        return sendJson(404, { error: 'Alert not found' })
      }

      let acks = []
      try {
        acks = JSON.parse(alert.acknowledged_by_houses)
      } catch {
        acks = []
      }

      const now = new Date().toISOString()
      const existingAck = acks.find((a) => a.house_id === house_id)
      if (!existingAck) {
        acks.push({
          house_id,
          citizen_name: citizen_name || house_id,
          acknowledged_at: now,
          status: 'SAFE_ACKNOWLEDGED',
        })
      }

      db.prepare(`
        UPDATE phone_reminders_and_alerts
        SET acknowledged_by_houses = ?
        WHERE alert_id = ?
      `).run(JSON.stringify(acks), alertId)

      // Also ensure the house is recorded as SAFE in houses_citizens if it was not under rescue
      db.prepare(`
        UPDATE houses_citizens
        SET sensor_status = 'SAFE', last_updated_at = ?
        WHERE house_id = ? OR node_id = ?
      `).run(now, house_id, house_id)

      const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      db.prepare(`
        INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        logId,
        'ACKNOWLEDGE',
        house_id,
        'citizen',
        `Citizen ${house_id} acknowledged alert ${alertId} as SAFE`,
        now
      )

      return sendJson(200, {
        ok: true,
        message: 'Acknowledgment recorded. Fire Safety Command updated.',
        acknowledged_at: now,
      })
    }

    // 13. Stored Records & Live Data Lookup Inspector
    if (pathname === '/api/records/lookup' && method === 'GET') {
      const table = url.searchParams.get('table') || 'all'
      const deptId = url.searchParams.get('dept_id')
      const search = url.searchParams.get('search')

      const result = {
        database_file: 'kavachping.db',
        retrieved_at: new Date().toISOString(),
      }

      if (table === 'all' || table === 'fire_departments') {
        let q = 'SELECT dept_id, dept_name, coverage_zone, login_id, contact_number, created_at FROM fire_departments WHERE 1=1'
        const p = []
        if (deptId) {
          q += ' AND dept_id = ?'
          p.push(deptId)
        }
        if (search) {
          q += ' AND (dept_id LIKE ? OR dept_name LIKE ? OR coverage_zone LIKE ? OR login_id LIKE ?)'
          const s = `%${search}%`
          p.push(s, s, s, s)
        }
        result.fire_departments = db.prepare(q).all(...p)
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
        if (deptId) {
          q += ' AND assigned_fire_dept_id = ?'
          p.push(deptId)
        }
        if (search) {
          q += ' AND (house_id LIKE ? OR node_id LIKE ? OR head_of_household LIKE ? OR phone_number LIKE ? OR address_landmark LIKE ?)'
          const s = `%${search}%`
          p.push(s, s, s, s, s)
        }
        q += ' ORDER BY house_id ASC'
        result.houses_citizens = db.prepare(q).all(...p)
      }

      if (table === 'all' || table === 'phone_reminders_and_alerts') {
        let q = 'SELECT * FROM phone_reminders_and_alerts WHERE 1=1'
        const p = []
        if (deptId) {
          q += ' AND target_fire_dept_id = ?'
          p.push(deptId)
        }
        if (search) {
          q += ' AND (alert_id LIKE ? OR alert_type LIKE ? OR message_en LIKE ?)'
          const s = `%${search}%`
          p.push(s, s, s)
        }
        q += ' ORDER BY created_at DESC'
        const alerts = db.prepare(q).all(...p)
        result.phone_reminders_and_alerts = alerts.map((a) => {
          try {
            a.delivery_channels = JSON.parse(a.delivery_channels)
          } catch {}
          try {
            a.acknowledged_by_houses = JSON.parse(a.acknowledged_by_houses)
          } catch {}
          return a
        })
      }

      if (table === 'all' || table === 'audit_logs') {
        let q = 'SELECT * FROM audit_logs WHERE 1=1'
        const p = []
        if (search) {
          q += ' AND (event_type LIKE ? OR actor_id LIKE ? OR details LIKE ?)'
          const s = `%${search}%`
          p.push(s, s, s)
        }
        q += ' ORDER BY timestamp DESC LIMIT 50'
        result.audit_logs = db.prepare(q).all(...p)
      }

      return sendJson(200, result)
    }

    return sendJson(404, { error: `Endpoint not found: ${method} ${pathname}` })
  } catch (err) {
    console.error('API Error:', err)
    return sendJson(500, { error: 'Internal Server Error', details: err.message })
  }
}
