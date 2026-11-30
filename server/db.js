import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import crypto from 'node:crypto'

const DB_PATH = join(process.cwd(), 'kavachping.db')
let dbInstance = null

export function hashPassword(plainText) {
  return crypto.createHash('sha256').update(plainText.trim()).digest('hex')
}

export function verifyPassword(plainText, storedHash) {
  return hashPassword(plainText) === storedHash
}

export function getDb() {
  if (dbInstance) return dbInstance

  dbInstance = new DatabaseSync(DB_PATH)
  dbInstance.exec('PRAGMA journal_mode = WAL;')
  dbInstance.exec('PRAGMA foreign_keys = ON;')

  initTables(dbInstance)
  seedInitialData(dbInstance)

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
      delivery_channels TEXT NOT NULL,
      sent_by_dept TEXT NOT NULL,
      created_at TEXT NOT NULL,
      acknowledged_by_houses TEXT NOT NULL DEFAULT '[]'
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

function seedInitialData(db) {
  const countDepts = db.prepare('SELECT COUNT(*) as count FROM fire_departments').get().count
  const now = new Date().toISOString()

  if (countDepts === 0) {
    const insertDept = db.prepare(`
      INSERT INTO fire_departments (dept_id, dept_name, coverage_zone, login_id, password_hash, contact_number, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    insertDept.run(
      'FD-SEC-04',
      'Mangaluru / Kairangala Fire & Emergency Station',
      'Sector 04 - Hillside & Coastal Ward',
      'FIRE-04',
      hashPassword('KavachFire#04'),
      '+91 824 2220101 / 101',
      now
    )

    insertDept.run(
      'FD-SEC-07',
      'Bantwal / Panemangaluru Fire & Rescue Station',
      'Sector 07 - River Basin & Valley Ward',
      'FIRE-07',
      hashPassword('KavachFire#07'),
      '+91 825 5231101 / 101',
      now
    )

    insertDept.run(
      'FD-SEC-01',
      'Kadri Central Command & Rescue HQ',
      'Sector 01 - Urban Center & Port Line',
      'FIRE-01',
      hashPassword('KavachFire#01'),
      '+91 824 2420101 / 101',
      now
    )
  }

  const countHouses = db.prepare('SELECT COUNT(*) as count FROM houses_citizens').get().count
  if (countHouses === 0) {
    const insertHouse = db.prepare(`
      INSERT INTO houses_citizens (
        house_id, node_id, head_of_household, phone_number, address_landmark,
        assigned_fire_dept_id, password_hash, vulnerability_notes, structure_type,
        occupants_count, sensor_status, last_rssi_dbm, distance_m, angle_deg,
        gps_coords, telemetry_json, personal_reminder_days, personal_reminder_phone,
        last_updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const defaultTelemetry = (gas, tilt) =>
      JSON.stringify({
        acoustic: { victim: 0.03, noise: 0.97, db: 35 },
        seismic: { tilt, tap: false, conf: 0.05 },
        gas,
        battery: 92,
        espNowLink: 'ACTIVE',
      })

    // Sector 04 Houses
    insertHouse.run(
      'KP-HOUSE-101',
      'NODE-01',
      'Babu & Kalyani Poojary',
      '+91 98451 23414',
      'House #14, Hillside Slope Lane, 180 m above Kairangala junction',
      'FD-SEC-04',
      hashPassword('Citizen#101'),
      'Elderly couple — low mobility, age-related hearing impairment, single bedroom on slope-facing wall',
      'Load-bearing masonry · tiled roof · 1998 build',
      2,
      'SAFE',
      -61,
      128.0,
      -38.0,
      '12.8721° N, 74.8483° E',
      defaultTelemetry(118, 2.1),
      15,
      '+91 98451 23414',
      now,
      now
    )

    insertHouse.run(
      'KP-HOUSE-102',
      'NODE-02',
      'Sujatha Teacher (Anganwadi Head)',
      '+91 98452 87622',
      'Anganwadi & Primary School Block B, Adjacent to Kairangala Gram Panchayat',
      'FD-SEC-04',
      hashPassword('Citizen#102'),
      'Day-care — 18 children + 3 staff, single stairwell exit, no ramped evacuation route',
      'RCC frame · 2016 construction · asbestos-free',
      21,
      'SAFE',
      -74,
      214.0,
      74.0,
      '12.8694° N, 74.8512° E',
      defaultTelemetry(96, 1.4),
      15,
      '+91 98452 87622',
      now,
      now
    )

    insertHouse.run(
      'KP-HOUSE-103',
      'NODE-03',
      'Abdul & Fatima Rahiman',
      '+91 98453 54333',
      'House #08, Lower Valley Street, Opposite Lower Valley hand-pump, blue gate',
      'FD-SEC-04',
      hashPassword('Citizen#103'),
      'Family of 5 — newborn baby, LPG cylinder stored under the stair, infant in rear room',
      'Laterite masonry · tiled roof · retrofitted lintel',
      5,
      'SAFE',
      -57,
      92.0,
      158.0,
      '12.8667° N, 74.8541° E',
      defaultTelemetry(142, 1.8),
      30,
      '+91 98453 54333',
      now,
      now
    )

    insertHouse.run(
      'KP-HOUSE-104',
      'NODE-04',
      'Venkatesh Rao (Shelter Warden)',
      '+91 98454 99104',
      'Community Hall & Relief Shelter, beside Kairangala playground',
      'FD-SEC-04',
      hashPassword('Citizen#104'),
      'Primary evacuation point · 40-bed capacity · generator-backed lighting · wheelchair accessible',
      'RCC hall · wide-span roof · elevated plinth',
      6,
      'SAFE',
      -84,
      264.0,
      -132.0,
      '12.8688° N, 74.8476° E',
      defaultTelemetry(88, 0.8),
      15,
      '+91 98454 99104',
      now,
      now
    )

    // Sector 07 Houses (Demonstrating department isolation)
    insertHouse.run(
      'KP-HOUSE-201',
      'NODE-05',
      'Chandrashekhar Gowda',
      '+91 98455 11205',
      'House #22, Netravati River Bank, Panemangaluru Old Bridge',
      'FD-SEC-07',
      hashPassword('Citizen#201'),
      'Flood-prone riverbank, ground floor livestock shed',
      'Laterite brick · tiled roof',
      4,
      'SAFE',
      -68,
      145.0,
      45.0,
      '12.8790° N, 75.0210° E',
      defaultTelemetry(110, 1.5),
      15,
      '+91 98455 11205',
      now,
      now
    )

    insertHouse.run(
      'KP-HOUSE-202',
      'NODE-06',
      'Anusuya Rai',
      '+91 98456 33206',
      'Plot 5, Panemangaluru Bridge Road, Behind Shanti Clinic',
      'FD-SEC-07',
      hashPassword('Citizen#202'),
      'Elderly widow, single resident, heart patient',
      'RCC ground floor construction',
      1,
      'SAFE',
      -78,
      190.0,
      -80.0,
      '12.8812° N, 75.0234° E',
      defaultTelemetry(102, 1.2),
      15,
      '+91 98456 33206',
      now,
      now
    )
  }

  const countAlerts = db.prepare('SELECT COUNT(*) as count FROM phone_reminders_and_alerts').get().count
  if (countAlerts === 0) {
    const insertAlert = db.prepare(`
      INSERT INTO phone_reminders_and_alerts (
        alert_id, target_fire_dept_id, target_house_ids, alert_type,
        message_en, message_kn, delivery_channels, sent_by_dept, created_at, acknowledged_by_houses
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    insertAlert.run(
      'ALR-2026-1001',
      'FD-SEC-04',
      'ALL_COVERED_HOUSES',
      'DRILL_REMINDER',
      'MONSOON SAFETY DRILL: Fire Safety Dept Sector 04 reminder. Check LPG regulators and verify your KavachPing Sentinel is blinking green.',
      'ಮಾನ್ಸೂನ್ ಸುರಕ್ಷತಾ ಜಾಗೃತಿ: ಅಗ್ನಿಶಾಮಕ ಇಲಾಖೆ ಸೆಕ್ಟರ್ 04 ಸೂಚನೆ. ನಿಮ್ಮ ಎಲ್‌ಪಿಜಿ ಸಿಲಿಂಡರ್ ಪರೀಕ್ಷಿಸಿ ಮತ್ತು ಕವಚ್‌ಪಿಂಗ್ ಸೆಂಟಿನೆಲ್ ಹಸಿರು ಬಣ್ಣದಲ್ಲಿರುವುದನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
      JSON.stringify(['In-App Push', 'SMS / Phone Alert', 'Web Push']),
      'FIRE-04',
      new Date(Date.now() - 3600000 * 4).toISOString(),
      JSON.stringify([
        { house_id: 'KP-HOUSE-104', acknowledged_at: new Date(Date.now() - 3600000 * 3).toISOString(), status: 'SAFE_ACKNOWLEDGED' }
      ])
    )
  }

  const countLogs = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get().count
  if (countLogs === 0) {
    const insertLog = db.prepare(`
      INSERT INTO audit_logs (log_id, event_type, actor_id, actor_role, details, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    insertLog.run(
      'LOG-BOOT-01',
      'SYSTEM_INIT',
      'SYSTEM',
      'system',
      'KavachPing SQLite Database initialized with WAL durability and pre-seeded Fire Departments & Houses.',
      now
    )
  }
}
