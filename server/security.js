/**
 * KavachPing Security & Citizen Privacy Layer
 * - scrypt password hashing with per-record random salt (migrates legacy SHA-256 on login)
 * - AES-256-GCM authenticated encryption at rest for citizen phone numbers
 * - HMAC-SHA256 blind indexing for secure phone lookup without plaintext exposure
 * - HMAC-SHA256 signed session tokens with timing-safe verification
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'

const KEY_FILE = join(process.env.VERCEL ? '/tmp' : process.cwd(), 'kavachping.key')

function loadOrCreateMasterKey() {
  if (process.env.KAVACHPING_SECRET && process.env.KAVACHPING_SECRET.length >= 32) {
    return crypto.createHash('sha256').update(process.env.KAVACHPING_SECRET).digest()
  }
  try {
    if (fs.existsSync(KEY_FILE)) {
      const hex = fs.readFileSync(KEY_FILE, 'utf8').trim()
      if (/^[0-9a-f]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex')
      }
    }
  } catch {
    /* fallback to create */
  }
  const key = crypto.randomBytes(32)
  try {
    fs.writeFileSync(KEY_FILE, key.toString('hex'), { mode: 0o600 })
  } catch {
    /* ignore write error on read-only FS */
  }
  return key
}

const MASTER_KEY = loadOrCreateMasterKey()

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10) return `+91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
  if (String(raw).trim().startsWith('+')) return `+${digits}`
  return `+${digits}`
}

export function extractTenDigitIndian(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (digits.length === 10) return digits
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  return digits.slice(-10)
}

export function maskPhone(raw) {
  const normalized = normalizePhone(raw)
  if (!normalized) return '—'
  const last4 = normalized.slice(-4)
  if (normalized.startsWith('+91')) {
    return `+91 ******${last4}`
  }
  return `${normalized.slice(0, 3)}****${last4}`
}

export function hashPassword(plainText) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(plainText).trim(), salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyPassword(plainText, storedHash) {
  if (!storedHash || !plainText) return false
  const clean = String(plainText).trim()
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':')
    if (parts.length !== 3) return false
    const [, salt, hex] = parts
    const derived = crypto.scryptSync(clean, salt, 64)
    const expected = Buffer.from(hex, 'hex')
    if (derived.length !== expected.length) return false
    return crypto.timingSafeEqual(derived, expected)
  }
  // Legacy SHA-256 compatibility check
  const legacy = crypto.createHash('sha256').update(clean).digest('hex')
  const a = Buffer.from(legacy, 'hex')
  const b = Buffer.from(storedHash, 'hex')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export function isLegacyHash(storedHash) {
  return Boolean(storedHash && !storedHash.startsWith('scrypt:'))
}

export function encryptPII(plainText) {
  if (!plainText) return ''
  const str = String(plainText)
  if (str.startsWith('enc:')) return str
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv)
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decryptPII(stored) {
  if (!stored) return ''
  const str = String(stored)
  if (!str.startsWith('enc:')) return str
  const parts = str.split(':')
  if (parts.length !== 4) return ''
  try {
    const [, ivHex, tagHex, dataHex] = parts
    const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, Buffer.from(ivHex, 'hex'))
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()])
    return decrypted.toString('utf8')
  } catch {
    return ''
  }
}

export function blindIndex(value) {
  const norm = normalizePhone(value) || String(value || '').trim().toLowerCase()
  return crypto.createHmac('sha256', MASTER_KEY).update(norm).digest('hex')
}

export function signSessionToken(payload) {
  const body = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  }
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', MASTER_KEY).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifySessionToken(req, urlObj = null) {
  let token = ''
  const authHeader = req.headers?.authorization || ''
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim()
  } else if (urlObj) {
    token = urlObj.searchParams.get('token') || ''
  }
  if (!token || !token.includes('.')) return null

  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expectedSig = crypto.createHmac('sha256', MASTER_KEY).update(encoded).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (!payload.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function verifyEsp32Key(req, body = {}) {
  const configured = process.env.ESP32_DEVICE_KEY || 'KAVACH-ESP32-SEC04'
  const provided = String(req.headers?.['x-esp32-key'] || body.device_key || '').trim()
  if (!provided) return false
  const a = Buffer.from(provided)
  const b = Buffer.from(configured)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
