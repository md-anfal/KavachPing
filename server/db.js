import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import {
  blindIndex,
  decryptPII,
  encryptPII,
  hashPassword,
  maskPhone,
  normalizePhone,
  verifyPassword,
} from './security.js'

export { hashPassword, verifyPassword }

const DB_DIR = process.env.VERCEL ? '/tmp' : process.cwd()
const DB_PATH = join(DB_DIR, 'kavachping.db')
let dbInstance = null
let localSnapshotVersion = 0
let lastSyncCheckAt = 0

const SNAPSHOT_KEY = 'kavachping:db:snapshot:v2'

function getRemoteStoreConfig() {
  const fbUrl = (process.env.FIREBASE_DATABASE_URL || '').trim().replace(/\/+$/, '')
  const fbAuth = (process.env.FIREBASE_DATABASE_SECRET || '').trim()
  if (fbUrl) {
    return { type: 'firebase', url: fbUrl, token: fbAuth }
  }
  const kvUrl = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '')
  const kvToken = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()
  if (kvUrl && kvToken) {
    return { type: 'kv', url: kvUrl, token: kvToken }
  }
  return null
}

export function isRemoteKvEnabled() {
  return Boolean(getRemoteStoreConfig())
}

export function getPersistenceMode() {
  const store = getRemoteStoreConfig()
  if (store?.type === 'firebase') return 'firebase-rtdb-sync'
  if (store?.type === 'kv') return 'vercel-kv-sync'
  if (process.env.VERCEL) return 'ephemeral-vercel-tmp'
  return 'local-sqlite'
}

function exportSnapshotObject(db, version) {
  return {
    version,
    savedAt: new Date().toISOString(),
    tables: {
      fire_departments: db.prepare('SELECT * FROM fire_departments').all(),
      houses_citizens: db.prepare('SELECT * FROM houses_citizens').all(),
      phone_reminders_and_alerts: db.prepare('SELECT * FROM phone_reminders_and_alerts').all(),
      locality_recipients: db.prepare('SELECT * FROM locality_recipients').all(),
      notification_dispatch_log: db.prepare('SELECT * FROM notification_dispatch_log ORDER BY created_at DESC LIMIT 200').all(),
      esp32_packets: db.prepare('SELECT * FROM esp32_packets ORDER BY received_at DESC LIMIT 200').all(),
      audit_logs: db.prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 200').all(),
    },
  }
}

function applySnapshotObject(db, snapshot) {
  const t = snapshot?.tables
  if (!t) return
  db.exec('BEGIN')
  try {
    if (Array.isArray(t.fire_departments) && t.fire_departments.length > 0) {
      db.prepare('DELETE FROM houses_citizens').run()
      db.prepare('DELETE FROM fire_departments').run()
      const insDept = db.prepare(`
        INSERT INTO fire_departments (dept_id, dept_name, coverage_zone, login_id, password_hash, contact_number, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of t.fire_departments) {
        insDept.run(r.dept_id, r.dept_name, r.coverage_zone, r.login_id, r.password_hash, r.contact_number, r.created_at)
      }
    } else {
      db.prepare('DELETE FROM houses_citizens').run()
    }

    if (Array.isArray(t.houses_citizens)) {
      const insHouse = db.prepare(`
        INSERT INTO houses_citizens (
          house_id, node_id, head_of_household, phone_number, phone_hash, address_landmark,
          assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
          occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
          gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
          last_updated_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of t.houses_citizens) {
        insHouse.run(
          r.house_id, r.node_id, r.head_of_household, r.phone_number, r.phone_hash, r.address_landmark,
          r.assigned_fire_dept_id, r.password_hash, r.vulnerability_notes, r.structure_type,
          r.occupants_count, r.sensor_status, r.last_rssi_dbm, r.distance_m, r.angle_deg,
          r.gps_coords, r.telemetry_json, r.personal_reminder_days, r.personal_reminder_phone,
          r.last_updated_at, r.created_at,
        )
      }
    }

    const replaceSimple = (table, cols, rows) => {
      if (!Array.isArray(rows)) return
      db.prepare(`DELETE FROM ${table}`).run()
      const stmt = db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      for (const r of rows) {
        stmt.run(...cols.map((c) => (r[c] === undefined ? null : r[c])))
      }
    }

    replaceSimple(
      'phone_reminders_and_alerts',
      ['alert_id', 'target_fire_dept_id', 'target_house_ids', 'alert_type', 'message_en', 'message_kn', 'message_hi', 'message_tcy', 'delivery_channels', 'sent_by_dept', 'created_at', 'acknowledged_by_houses'],
      t.phone_reminders_and_alerts,
    )
    replaceSimple(
      'locality_recipients',
      ['recipient_id', 'dept_id', 'label', 'phone_enc', 'phone_masked', 'phone_hash', 'language', 'role_tag', 'active', 'created_at'],
      t.locality_recipients,
    )
    replaceSimple(
      'notification_dispatch_log',
      ['dispatch_id', 'event_type', 'dept_id', 'node_id', 'recipient_masked', 'channel', 'provider', 'delivery_status', 'message_preview', 'created_at'],
      t.notification_dispatch_log,
    )
    replaceSimple(
      'esp32_packets',
      ['packet_id', 'node_id', 'dept_id', 'event_type', 'rssi_dbm', 'tilt_deg', 'gas_ppm', 'acoustic_db', 'victim_conf', 'battery_pct', 'raw_json', 'received_at'],
      t.esp32_packets,
    )
    replaceSimple(
      'audit_logs',
      ['log_id', 'event_type', 'actor_id', 'actor_role', 'details', 'timestamp'],
      t.audit_logs,
    )

    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export async function syncDbBeforeRead(force = false) {
  const store = getRemoteStoreConfig()
  if (!store) return
  const now = Date.now()
  if (!force && now - lastSyncCheckAt < 200) return
  lastSyncCheckAt = now
  try {
    let snapshot = null
    if (store.type === 'firebase') {
      const authQs = store.token ? `?auth=${encodeURIComponent(store.token)}` : ''
      const resp = await fetch(`${store.url}/kavachping_snapshot.json${authQs}`)
      if (!resp.ok) return
      snapshot = await resp.json()
    } else {
      const resp = await fetch(`${store.url}/get/${encodeURIComponent(SNAPSHOT_KEY)}`, {
        headers: { Authorization: `Bearer ${store.token}` },
      })
      if (!resp.ok) return
      const json = await resp.json()
      if (!json?.result) return
      snapshot = typeof json.result === 'string' ? JSON.parse(json.result) : json.result
    }
    if (snapshot?.version && snapshot.version > localSnapshotVersion) {
      const db = getDb()
      applySnapshotObject(db, snapshot)
      localSnapshotVersion = snapshot.version
    }
  } catch {
    /* ignore transient remote read errors and keep serving local SQLite */
  }
}

export async function syncDbAfterWrite() {
  const store = getRemoteStoreConfig()
  if (!store) return
  try {
    const db = getDb()
    localSnapshotVersion = Math.max(localSnapshotVersion + 1, Date.now())
    const snapshot = exportSnapshotObject(db, localSnapshotVersion)
    if (store.type === 'firebase') {
      const authQs = store.token ? `?auth=${encodeURIComponent(store.token)}` : ''
      await fetch(`${store.url}/kavachping_snapshot.json${authQs}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      })
    } else {
      await fetch(store.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${store.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', SNAPSHOT_KEY, JSON.stringify(snapshot)]),
      })
    }
    lastSyncCheckAt = Date.now()
  } catch {
    /* ignore remote write failures */
  }
}

function getInitialSeedPassword() {
  const envPwd = String(process.env.KAVACHPING_SEED_PASSWORD || '').trim()
  if (envPwd.length >= 8) return envPwd
  return crypto.randomBytes(16).toString('base64url')
}

function removeBlockedDefaultAccounts(db) {
  db.prepare("DELETE FROM fire_departments WHERE LOWER(login_id) IN ('admin', 'root', 'administrator')").run()
  db.prepare("DELETE FROM houses_citizens WHERE LOWER(house_id) IN ('admin', 'root') OR LOWER(node_id) IN ('admin', 'root')").run()
}

export function getDb() {
  if (dbInstance) return dbInstance

  dbInstance = new DatabaseSync(DB_PATH)
  dbInstance.exec('PRAGMA journal_mode = WAL;')
  dbInstance.exec('PRAGMA foreign_keys = ON;')

  initTables(dbInstance)
  migrateColumns(dbInstance)
  removeBlockedDefaultAccounts(dbInstance)
  seedInitialData(dbInstance)
  syncMangalorePandeshwarCoords(dbInstance)
  encryptExistingPii(dbInstance)

  return dbInstance
}

function initTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS fire_departments (
      dept_id TEXT PRIMARY KEY,
      dept_name TEXT NOT NULL,
      coverage_zone TEXT NOT NULL,
      login_id TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS houses_citizens (
      house_id TEXT PRIMARY KEY,
      node_id TEXT NOT NULL,
      head_of_household TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      phone_hash TEXT,
      address_landmark TEXT NOT NULL,
      assigned_fire_dept_id TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      vulnerability_notes TEXT,
      structure_type TEXT,
      occupants_count INTEGER DEFAULT 2,
      sensor_status TEXT NOT NULL DEFAULT 'SAFE',
      last_rssi_dbm INTEGER DEFAULT -65,
      distance_m REAL DEFAULT 120.0,
      angle_deg REAL DEFAULT 0.0,
      gps_coords TEXT DEFAULT '12.8700° N, 74.8500° E',
      telemetry_json TEXT NOT NULL,
      personal_reminder_days INTEGER DEFAULT 15,
      personal_reminder_phone TEXT,
      last_updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (assigned_fire_dept_id) REFERENCES fire_departments(dept_id)
    );

    CREATE TABLE IF NOT EXISTS phone_reminders_and_alerts (
      alert_id TEXT PRIMARY KEY,
      target_fire_dept_id TEXT NOT NULL,
      target_house_ids TEXT NOT NULL,
      alert_type TEXT NOT NULL,
      message_en TEXT NOT NULL,
      message_kn TEXT NOT NULL,
      message_hi TEXT,
      message_tcy TEXT,
      delivery_channels TEXT NOT NULL,
      sent_by_dept TEXT NOT NULL,
      created_at TEXT NOT NULL,
      acknowledged_by_houses TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS locality_recipients (
      recipient_id TEXT PRIMARY KEY,
      dept_id TEXT NOT NULL,
      label TEXT NOT NULL,
      phone_enc TEXT NOT NULL,
      phone_masked TEXT NOT NULL,
      phone_hash TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      role_tag TEXT NOT NULL DEFAULT 'LOCAL_RESIDENT',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_dispatch_log (
      dispatch_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      dept_id TEXT NOT NULL,
      node_id TEXT,
      recipient_masked TEXT NOT NULL,
      channel TEXT NOT NULL,
      provider TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      message_preview TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS esp32_packets (
      packet_id TEXT PRIMARY KEY,
      node_id TEXT NOT NULL,
      dept_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      rssi_dbm INTEGER,
      tilt_deg REAL,
      gas_ppm REAL,
      acoustic_db REAL,
      victim_conf REAL,
      battery_pct INTEGER,
      raw_json TEXT NOT NULL,
      received_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      log_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      details TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );
  `)
}

function hasColumn(db, table, column) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all()
  return cols.some((c) => c.name === column)
}

function migrateColumns(db) {
  if (!hasColumn(db, 'houses_citizens', 'phone_hash')) {
    db.exec('ALTER TABLE houses_citizens ADD COLUMN phone_hash TEXT;')
  }
  if (!hasColumn(db, 'phone_reminders_and_alerts', 'message_hi')) {
    db.exec('ALTER TABLE phone_reminders_and_alerts ADD COLUMN message_hi TEXT;')
  }
  if (!hasColumn(db, 'phone_reminders_and_alerts', 'message_tcy')) {
    db.exec('ALTER TABLE phone_reminders_and_alerts ADD COLUMN message_tcy TEXT;')
  }
}

function syncMangalorePandeshwarCoords(db) {
  db.prepare(`
    UPDATE fire_departments
    SET dept_name = ?, coverage_zone = ?
    WHERE dept_id = 'FD-SEC-04'
  `).run(
    'Pandeshwar Fire Station (Near Forum Fiza Mall)',
    'Sector 04 - Pandeshwar & Mangalore Central',
  )

  const coordsMap = [
    ['KP-HOUSE-101', 'House #14 — Pandeshwar Temple Rd', '12.8608° N, 74.8404° E', 280.0],
    ['KP-HOUSE-102', 'House #16 — Rosary Church Rd, Pandeshwar', '12.8582° N, 74.8415° E', 350.0],
    ['KP-HOUSE-103', 'House #08 — Attavar / Cantonment Rd', '12.8615° N, 74.8432° E', 580.0],
    ['KP-HOUSE-104', 'House #22 — Bolar / Hoige Bazar Rd', '12.8558° N, 74.8364° E', 425.0],
    ['KP-HOUSE-105', 'House #31 — Railway Station Rd, Hampankatta', '12.8626° N, 74.8396° E', 410.0],
    ['KP-HOUSE-106', 'Gov School Relief Shelter — Pandeshwar', '12.8569° N, 74.8428° E', 535.0],
  ]

  const upd = db.prepare(`
    UPDATE houses_citizens
    SET address_landmark = ?, gps_coords = ?, distance_m = ?
    WHERE house_id = ? AND (gps_coords LIKE '12.87%' OR gps_coords LIKE '12.86%')
  `)
  for (const [hid, addr, gps, dist] of coordsMap) {
    upd.run(addr, gps, dist, hid)
  }
}

function encryptExistingPii(db) {
  const rows = db.prepare('SELECT house_id, phone_number, phone_hash, personal_reminder_phone FROM houses_citizens').all()
  const upd = db.prepare(`
    UPDATE houses_citizens
    SET phone_number = ?, phone_hash = ?, personal_reminder_phone = ?
    WHERE house_id = ?
  `)

  for (const row of rows) {
    const plainPhone = decryptPII(row.phone_number)
    const plainRem = decryptPII(row.personal_reminder_phone || plainPhone)
    const needsEncPhone = !String(row.phone_number || '').startsWith('enc:')
    const needsEncRem = Boolean(row.personal_reminder_phone && !String(row.personal_reminder_phone).startsWith('enc:'))
    const hash = row.phone_hash || blindIndex(plainPhone)

    if (needsEncPhone || needsEncRem || !row.phone_hash) {
      upd.run(encryptPII(plainPhone), hash, encryptPII(plainRem), row.house_id)
    }
  }
}

function seedInitialData(db) {
  const countDepts = db.prepare('SELECT COUNT(*) as count FROM fire_departments').get().count
  const now = new Date().toISOString()
  const seedPassword = getInitialSeedPassword()

  if (countDepts === 0) {
    const insertDept = db.prepare(`
      INSERT INTO fire_departments (dept_id, dept_name, coverage_zone, login_id, password_hash, contact_number, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    insertDept.run(
      'FD-SEC-04',
      'Sector 04 — Mangaluru Fire & Rescue',
      'Sector 04 - Hillside & Coastal Ward',
      'FIRE-04',
      hashPassword(seedPassword),
      '+91 824 2220101 / 101',
      now,
    )

    insertDept.run(
      'FD-SEC-07',
      'Bantwal / Panemangaluru Fire & Rescue Station',
      'Sector 07 - River Basin & Valley Ward',
      'FIRE-07',
      hashPassword(seedPassword),
      '+91 825 5231101 / 101',
      now,
    )

    insertDept.run(
      'FD-SEC-01',
      'Kadri Central Command & Rescue HQ',
      'Sector 01 - Urban Center & Port Line',
      'FIRE-01',
      hashPassword(seedPassword),
      '+91 824 2420101 / 101',
      now,
    )
  }

  const countHouses = db.prepare('SELECT COUNT(*) as count FROM houses_citizens').get().count
  if (countHouses === 0) {
    // Fixed historical timestamp so cold serverless containers never look newer than live ESP32 updates
    const seedEpoch = '2026-01-01T00:00:00.000Z'
    const insertHouse = db.prepare(`
      INSERT INTO houses_citizens (
        house_id, node_id, head_of_household, phone_number, phone_hash, address_landmark,
        assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
        occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
        gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
        last_updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const defaultTelemetry = (gas, tilt, battery = 92) =>
      JSON.stringify({
        acoustic: { victim: 0.03, noise: 0.97, db: 35 },
        seismic: { tilt, tap: false, conf: 0.05 },
        gas,
        battery,
        espNowLink: 'ACTIVE',
      })

    const seededHouses = [
      [
        'KP-HOUSE-101', 'NODE-01', 'Lakshmi Hegde (House #14)', '+91 98451 23414',
        'House #14 — Hillside Lane', 'FD-SEC-04', seedPassword,
        'Elderly couple · Ground floor slope-facing wall',
        'Load-bearing masonry · tiled roof · 1998 build', 2, -42, 12.0, -38.0,
        '12.8721° N, 74.8483° E', defaultTelemetry(118, 2.1, 87),
      ],
      [
        'KP-HOUSE-102', 'NODE-02', 'Sujatha Rao (House #16)', '+91 98452 87622',
        'House #16 — Hillside Lane', 'FD-SEC-04', seedPassword,
        '4 residents · adjacent to hillside turn',
        'RCC frame · 2016 construction', 4, -56, 48.0, 74.0,
        '12.8694° N, 74.8512° E', defaultTelemetry(96, 1.4, 92),
      ],
      [
        'KP-HOUSE-103', 'NODE-03', 'Abdul & Fatima Rahiman (House #08)', '+91 98453 54333',
        'House #08 — Temple Road', 'FD-SEC-04', seedPassword,
        'Family of 5 · LPG cylinder stored under stair',
        'Laterite masonry · tiled roof', 5, -64, 95.0, 158.0,
        '12.8667° N, 74.8541° E', defaultTelemetry(142, 1.8, 64),
      ],
      [
        'KP-HOUSE-104', 'NODE-04', 'Raghavendra Bhat (House #22)', '+91 98454 99104',
        'House #22 — River View Rd', 'FD-SEC-04', seedPassword,
        '2 adults, 1 child · river view bend',
        'RCC ground floor · elevated plinth', 3, -71, 140.0, -132.0,
        '12.8688° N, 74.8476° E', defaultTelemetry(88, 0.8, 100),
      ],
      [
        'KP-HOUSE-105', 'NODE-05', 'Meenakshi Shetty (House #31)', '+91 98455 44510',
        'House #31 — School Cross', 'FD-SEC-04', seedPassword,
        '3 residents · mesh relay repeater active',
        'Brick masonry · RCC slab', 3, -78, 210.0, 192.0,
        '12.8641° N, 74.8563° E', defaultTelemetry(104, 2.6, 71),
      ],
      [
        'KP-HOUSE-106', 'NODE-06', 'Venkatesh Rao (Relief Shelter)', '+91 98456 77880',
        'Gov School Relief Shelter — Ward 04', 'FD-SEC-04', seedPassword,
        'Primary relief shelter · 42 capacity · backup generator',
        'RCC hall · wide-span roof · wheelchair accessible', 6, -74, 180.0, 28.0,
        '12.8709° N, 74.8438° E', defaultTelemetry(92, 0.9, 98),
      ],
      [
        'KP-HOUSE-201', 'NODE-07', 'Chandrashekhar Gowda', '+91 98455 11205',
        'House #22, Netravati River Bank, Panemangaluru', 'FD-SEC-07', seedPassword,
        'Flood-prone riverbank · ground floor',
        'Laterite brick · tiled roof', 4, -68, 145.0, 45.0,
        '12.8790° N, 75.0210° E', defaultTelemetry(110, 1.5, 85),
      ],
    ]

    for (const h of seededHouses) {
      const [houseId, nodeId, name, phone, addr, deptId, pwd, notes, struct, occ, rssi, dist, angle, gps, tel] = h
      insertHouse.run(
        houseId, nodeId, name, encryptPII(phone), blindIndex(phone), addr, deptId,
        hashPassword(pwd), notes, struct, occ, 'SAFE', rssi, dist, angle, gps, tel,
        15, encryptPII(phone), seedEpoch, seedEpoch,
      )
    }
  }

  // Pre-seed user's real phone number (+91 7338656151) in locality_recipients
  const primaryPhone = normalizePhone('7338656151')
  const primaryHash = blindIndex(primaryPhone)
  const existingPrimary = db
    .prepare('SELECT recipient_id FROM locality_recipients WHERE phone_hash = ? AND dept_id = ?')
    .get(primaryHash, 'FD-SEC-04')

  if (!existingPrimary) {
    db.prepare(`
      INSERT INTO locality_recipients (
        recipient_id, dept_id, label, phone_enc, phone_masked, phone_hash, language, role_tag, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'REC-PRIMARY-01',
      'FD-SEC-04',
      'Primary Locality Contact',
      encryptPII(primaryPhone),
      maskPhone(primaryPhone),
      primaryHash,
      'en',
      'LOCAL_RESIDENT',
      1,
      now,
    )
  }

  const countAlerts = db.prepare('SELECT COUNT(*) as count FROM phone_reminders_and_alerts').get().count
  if (countAlerts === 0) {
    db.prepare(`
      INSERT INTO phone_reminders_and_alerts (
        alert_id, target_fire_dept_id, target_house_ids, alert_type,
        message_en, message_kn, message_hi, message_tcy, delivery_channels, sent_by_dept, created_at, acknowledged_by_houses
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'ALR-2026-1001',
      'FD-SEC-04',
      'ALL_COVERED_HOUSES',
      'DRILL_REMINDER',
      'Ward 04 Advisory: Heavy rain & slope monitoring active near Hillside Lane. Stay alert and keep your KavachPing Sentinel powered.',
      'ವಾರ್ಡ್ 04 ಸೂಚನೆ: ಹಿಲ್‌ಸೈಡ್ ಲೇನ್ ಬಳಿ ಭಾರೀ ಮಳೆ ಮತ್ತು ಭೂಕುಸಿತ ನಿಗಾ ಸಕ್ರಿಯವಾಗಿದೆ. ಎಚ್ಚರದಿಂದಿರಿ ಮತ್ತು ಕವಚ್‌ಪಿಂಗ್ ಸಾಧನವನ್ನು ಆನ್‌ನಲ್ಲಿಡಿ.',
      'वार्ड 04 सलाह: हिलसाइड लेन के पास भारी बारिश और भूस्खलन निगरानी सक्रिय है। सतर्क रहें और अपना कवचपिंग उपकरण चालू रखें।',
      'ವಾರ್ಡ್ 04 ಸೂಚನೆ: ಹಿಲ್‌ಸೈಡ್ ಲೇನ್‌ದಲ್ಪ ಬಾರೀ ಬರ್ಸ ಬೊಕ್ಕ ಗುಡ್ಡೆ ಜರಿಪು ನಿಗಾ ಸಕ್ರಿಯ ಉಂಡು. ಜಾಗ್ರತೆಡ್ ಇಪ್ಪುಲೆ ಬೊಕ್ಕ ಕವಚ್‌ಪಿಂಗ್ ಸಾಧನೊನು ಚಾಲೂಡ್ ದೀಲೆ.',
      JSON.stringify(['In-App Push', 'SMS / Phone Alert', 'ESP-NOW Mesh']),
      'FIRE-04',
      new Date(Date.now() - 3600000 * 2).toISOString(),
      JSON.stringify([]),
    )
  }

  const countLogs = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get().count
  if (countLogs === 0) {
    db.prepare(`
      INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'LOG-BOOT-01',
      'SYSTEM_INIT',
      'SYSTEM',
      'system',
      'KavachPing SQLite WAL initialized with AES-256-GCM phone encryption, scrypt auth, ESP32 ingestion & locality SMS dispatch.',
      now,
    )
  }
}
