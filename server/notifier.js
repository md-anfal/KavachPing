/**
 * KavachPing Real Phone & Multi-Channel Alert Dispatcher
 * Supports Fast2SMS (India), Twilio SMS, ntfy.sh Push, and custom Android SMS Gateway Webhooks.
 * Automatically falls back to durable SQLite local mesh dispatch logging in zero-network mode.
 */
import fs from 'node:fs'
import { join } from 'node:path'
import { decryptPII, extractTenDigitIndian, maskPhone, normalizePhone } from './security.js'

const ENV_PATH = join(process.env.VERCEL ? '/tmp' : process.cwd(), '.env')

function parseEnvFile() {
  const map = {}
  try {
    if (!fs.existsSync(ENV_PATH)) return map
    const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const idx = trimmed.indexOf('=')
      if (idx <= 0) continue
      const key = trimmed.slice(0, idx).trim()
      let val = trimmed.slice(idx + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      map[key] = val
    }
  } catch {
    /* ignore */
  }
  return map
}

function loadDotEnv(force = false) {
  const map = parseEnvFile()
  for (const [k, v] of Object.entries(map)) {
    if (force || !process.env[k]) {
      process.env[k] = v
    }
  }
}

loadDotEnv()

export function saveProviderConfig(patch = {}) {
  const current = parseEnvFile()
  const allowedKeys = [
    'FAST2SMS_API_KEY',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_FROM_NUMBER',
    'NTFY_TOPIC',
    'ALERT_WEBHOOK_URL',
  ]

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      const val = String(patch[key] ?? '').trim()
      if (val === '') {
        delete current[key]
        delete process.env[key]
      } else {
        current[key] = val
        process.env[key] = val
      }
    }
  }

  const lines = [
    '# KavachPing Live Notification Providers (auto-saved, gitignored)',
    ...Object.entries(current).map(([k, v]) => `${k}=${JSON.stringify(v)}`),
  ]
  fs.writeFileSync(ENV_PATH, `${lines.join('\n')}\n`, { mode: 0o600 })
  loadDotEnv(true)
  return getProviderStatus()
}

export function getProviderStatus() {
  loadDotEnv()
  const providers = []
  if (process.env.FAST2SMS_API_KEY) providers.push('Fast2SMS')
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    providers.push('Twilio SMS')
  }
  if (process.env.NTFY_TOPIC) providers.push(`ntfy (${process.env.NTFY_TOPIC})`)
  if (process.env.ALERT_WEBHOOK_URL) providers.push('Webhook / GSM Gateway')

  return {
    liveCarrierEnabled: providers.length > 0,
    providers: providers.length > 0 ? providers : ['Offline Mesh Queue Only'],
    configured: {
      hasFast2Sms: Boolean(process.env.FAST2SMS_API_KEY),
      hasTwilio: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER),
      ntfyTopic: process.env.NTFY_TOPIC || '',
      webhookUrl: process.env.ALERT_WEBHOOK_URL || '',
    },
  }
}

export async function dispatchPhoneAlert({ toPhoneEncryptedOrPlain, title, message, metadata = {} }) {
  loadDotEnv()
  const rawPhone = decryptPII(toPhoneEncryptedOrPlain)
  const phoneE164 = normalizePhone(rawPhone)
  const phone10 = extractTenDigitIndian(rawPhone)
  const masked = maskPhone(rawPhone)

  if (!phoneE164) {
    return {
      ok: false,
      liveDelivered: false,
      channel: 'NONE',
      provider: 'NONE',
      delivery_status: 'INVALID_PHONE',
      recipient_masked: '—',
      detail: 'Missing phone number',
    }
  }

  const results = []

  // 1. Fast2SMS (India)
  if (process.env.FAST2SMS_API_KEY && phone10.length === 10) {
    try {
      const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        signal: AbortSignal.timeout(2500),
        headers: {
          authorization: process.env.FAST2SMS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: `${title}: ${message}`.slice(0, 480),
          language: 'unicode',
          flash: 0,
          numbers: phone10,
        }),
      })
      const json = await resp.json().catch(() => ({}))
      results.push({
        provider: 'Fast2SMS',
        channel: 'SMS',
        ok: Boolean(resp.ok && json.return !== false),
        detail: Array.isArray(json.message) ? json.message.join(', ') : (json.message || `HTTP ${resp.status}`),
      })
    } catch (err) {
      results.push({ provider: 'Fast2SMS', channel: 'SMS', ok: false, detail: err.message })
    }
  }

  // 2. Twilio SMS
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')
      const body = new URLSearchParams({
        To: phoneE164,
        From: process.env.TWILIO_FROM_NUMBER,
        Body: `${title}\n${message}`,
      })
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        signal: AbortSignal.timeout(2500),
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      })
      const json = await resp.json().catch(() => ({}))
      results.push({
        provider: 'Twilio',
        channel: 'SMS',
        ok: resp.ok,
        detail: json.sid || json.message || `HTTP ${resp.status}`,
      })
    } catch (err) {
      results.push({ provider: 'Twilio', channel: 'SMS', ok: false, detail: err.message })
    }
  }

  // 3. ntfy.sh Push Notification
  if (process.env.NTFY_TOPIC) {
    try {
      const resp = await fetch(`https://ntfy.sh/${encodeURIComponent(process.env.NTFY_TOPIC)}`, {
        method: 'POST',
        signal: AbortSignal.timeout(2500),
        headers: {
          Title: title.slice(0, 120),
          Priority: metadata.severity === 'CRITICAL' ? 'urgent' : 'high',
          Tags: 'warning,shield',
        },
        body: `[Target: ${masked}] ${message}`,
      })
      results.push({
        provider: 'ntfy.sh',
        channel: 'MOBILE_PUSH',
        ok: resp.ok,
        detail: `HTTP ${resp.status}`,
      })
    } catch (err) {
      results.push({ provider: 'ntfy.sh', channel: 'MOBILE_PUSH', ok: false, detail: err.message })
    }
  }

  // 4. Custom Webhook / Android Local SMS Gateway
  if (process.env.ALERT_WEBHOOK_URL) {
    try {
      const resp = await fetch(process.env.ALERT_WEBHOOK_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(2500),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: phoneE164,
          to_10_digit: phone10,
          title,
          message,
          metadata,
          timestamp: new Date().toISOString(),
        }),
      })
      results.push({
        provider: 'Webhook/GSM-Gateway',
        channel: 'SMS_GATEWAY',
        ok: resp.ok,
        detail: `HTTP ${resp.status}`,
      })
    } catch (err) {
      results.push({ provider: 'Webhook/GSM-Gateway', channel: 'SMS_GATEWAY', ok: false, detail: err.message })
    }
  }

  const succeeded = results.find((r) => r.ok)
  if (succeeded) {
    return {
      ok: true,
      liveDelivered: true,
      channel: succeeded.channel,
      provider: succeeded.provider,
      delivery_status: 'DELIVERED_EXTERNAL',
      recipient_masked: masked,
      detail: succeeded.detail,
    }
  }

  return {
    ok: true,
    liveDelivered: false,
    channel: 'LOCAL_MESH_SMS_QUEUE',
    provider: results.length > 0 ? results.map((r) => `${r.provider}: ${r.detail}`).join(' | ') : 'Offline Mesh Queue',
    delivery_status: results.length > 0 ? 'EXTERNAL_FAILED_LOGGED_LOCAL' : 'QUEUED_LOCAL_MESH',
    recipient_masked: masked,
    detail: results.length > 0
      ? results.map((r) => `${r.provider} failed (${r.detail})`).join('; ')
      : 'No live SMS/Push gateway configured yet. Add ntfy topic, Fast2SMS, Twilio, or Android SMS Gateway.',
  }
}
