import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Lock, Phone, Plus, Send, Settings2, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useT } from '../../lib/settings'

export default function LocalityPhonesCard({ deptId, onNotify }) {
  const t = useT()
  const [recipients, setRecipients] = useState([])
  const [logs, setLogs] = useState([])
  const [providers, setProviders] = useState({ liveCarrierEnabled: false, providers: [], configured: {} })
  const [label, setLabel] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Live gateway setup form
  const [showGatewaySetup, setShowGatewaySetup] = useState(false)
  const [ntfyTopic, setNtfyTopic] = useState('')
  const [fast2SmsKey, setFast2SmsKey] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [gatewaySaved, setGatewaySaved] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [recRes, logRes] = await Promise.all([
        api.getRecipients(deptId),
        api.getNotificationLogs(),
      ])
      if (recRes?.recipients) setRecipients(recRes.recipients)
      if (recRes?.providers) {
        setProviders(recRes.providers)
        setNtfyTopic(recRes.providers.configured?.ntfyTopic || '')
        setWebhookUrl(recRes.providers.configured?.webhookUrl || '')
      }
      if (logRes?.logs) setLogs(logRes.logs.slice(0, 4))
    } catch {
      /* ignore when unauthenticated */
    }
  }, [deptId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleAdd = async (e) => {
    e.preventDefault()
    setError('')
    if (!phone.trim()) return
    setBusy(true)
    try {
      await api.addRecipient({ label: label.trim() || 'Locality Resident', phone: phone.trim() })
      setLabel('')
      setPhone('')
      await loadData()
      onNotify?.('Encrypted phone number added to locality landslide alerts.', 'safe', 'RECIPIENT ADDED')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async (id) => {
    await api.deleteRecipient(id)
    loadData()
  }

  const handleSaveGateway = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const patch = {
        NTFY_TOPIC: ntfyTopic.trim(),
        ALERT_WEBHOOK_URL: webhookUrl.trim(),
      }
      if (fast2SmsKey.trim()) {
        patch.FAST2SMS_API_KEY = fast2SmsKey.trim()
      }
      const res = await api.saveNotificationConfig(patch)
      if (res?.providers) setProviders(res.providers)
      setFast2SmsKey('')
      setGatewaySaved(true)
      setTimeout(() => setGatewaySaved(false), 3000)
      onNotify?.(`Live gateway saved: ${res.providers?.providers?.join(', ')}`, 'safe', 'GATEWAY UPDATED')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleTestAll = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await api.testRecipients()
      await loadData()
      if ((res.live_delivered_count || 0) > 0) {
        onNotify?.(
          `Delivered live alert to ${res.live_delivered_count}/${res.count} phone(s) via ${res.providers?.providers?.join(', ')}.`,
          'safe',
          'PHONE NOTIFIED',
        )
      } else {
        const failedDetail = res.dispatches?.find((d) => d.delivery_status === 'EXTERNAL_FAILED_LOGGED_LOCAL')?.detail
        setShowGatewaySetup(true)
        if (failedDetail) {
          setError(`Gateway rejected SMS: ${failedDetail} (Tip: use free ntfy.sh push in Step 1 above for instant alerts without recharge.)`)
          onNotify?.(
            `Gateway rejected delivery: ${failedDetail}`,
            'warn',
            'GATEWAY REJECTED',
          )
        } else {
          onNotify?.(
            'Logged in local offline queue only (no live SMS/Push gateway configured yet). Add ntfy topic or Fast2SMS key below.',
            'warn',
            'OFFLINE QUEUE ONLY',
          )
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3.5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-base font-bold text-light-on-surface flex items-center gap-2">
            <Phone className="w-4 h-4 text-light-primary" />
            <span>{t('cmd.phonesTitle')}</span>
          </h2>
          <p className="text-xs text-light-on-surface-variant mt-0.5">{t('cmd.phonesSubtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-safe-tint text-on-safe-tint font-mono text-[10px] font-semibold shrink-0">
          <Lock className="w-3 h-3" /> AES-256-GCM
        </span>
      </header>

      {/* Honest Gateway Status Banner */}
      {!providers.liveCarrierEnabled ? (
        <div className="rounded-xl border border-caution-amber bg-caution-tint p-3 text-xs text-on-caution-tint flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Local Offline Queue Only — Phone Won&apos;t Ring Yet</p>
              <p className="mt-0.5 opacity-90">
                Laptops need an SMS/Push gateway to notify physical phones. Click Setup to connect free <strong>ntfy</strong> push or <strong>Fast2SMS</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGatewaySetup((v) => !v)}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-light-on-surface text-white font-semibold text-[11px]"
          >
            Setup
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-safe-emerald bg-safe-tint px-3 py-2 text-xs text-on-safe-tint flex items-center justify-between gap-2">
          <span className="font-semibold">
            Live Gateway Active: {providers.providers?.join(', ')}
          </span>
          <button
            type="button"
            onClick={() => setShowGatewaySetup((v) => !v)}
            className="underline font-semibold text-[11px]"
          >
            Configure
          </button>
        </div>
      )}

      {/* Expandable Live Phone Gateway Configuration */}
      {showGatewaySetup && (
        <form onSubmit={handleSaveGateway} className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-headline font-bold text-light-on-surface flex items-center gap-1.5">
              <Settings2 className="w-3.5 h-3.5 text-light-primary" /> Live Phone Delivery Setup (Saved in .env)
            </span>
          </div>

          <label className="block">
            <span className="font-semibold text-light-on-surface">
              1. Free Instant Phone Push (ntfy.sh topic — install ntfy app on your phone &amp; subscribe)
            </span>
            <input
              type="text"
              value={ntfyTopic}
              onChange={(e) => setNtfyTopic(e.target.value)}
              placeholder="e.g. kavachping-anfal-7338656151"
              className="mt-1 w-full min-h-[36px] px-3 rounded-lg border border-light-outline-variant bg-white font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="font-semibold text-light-on-surface">
              2. Real India SMS via Fast2SMS API Key {providers.configured?.hasFast2Sms ? '(Configured)' : '(Optional)'}
            </span>
            <input
              type="password"
              value={fast2SmsKey}
              onChange={(e) => setFast2SmsKey(e.target.value)}
              placeholder={providers.configured?.hasFast2Sms ? 'Leave blank to keep existing key' : 'Paste Fast2SMS API key'}
              className="mt-1 w-full min-h-[36px] px-3 rounded-lg border border-light-outline-variant bg-white font-mono text-xs"
            />
          </label>

          <label className="block">
            <span className="font-semibold text-light-on-surface">
              3. Local Android SMS Gateway / Webhook URL (Optional)
            </span>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="http://192.168.1.50:8080/send-sms"
              className="mt-1 w-full min-h-[36px] px-3 rounded-lg border border-light-outline-variant bg-white font-mono text-xs"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            {gatewaySaved ? (
              <span className="text-on-safe-tint font-semibold">Saved to .env! Now click Send Test Alert.</span>
            ) : (
              <span className="text-light-on-surface-variant text-[11px]">Keys are stored only on your local server (.env).</span>
            )}
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-1.5 rounded-lg bg-light-primary text-light-on-primary font-semibold"
            >
              Save Gateway
            </button>
          </div>
        </form>
      )}

      {/* Active Masked Phone Numbers */}
      <div className="space-y-1.5">
        {recipients.map((rec) => (
          <div
            key={rec.recipient_id}
            className="flex items-center justify-between gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-xs"
          >
            <div className="min-w-0">
              <p className="font-semibold text-light-on-surface truncate">{rec.label}</p>
              <p className="font-mono text-[11px] text-light-primary tabular-nums">{rec.phone_masked}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-safe-tint text-on-safe-tint font-mono text-[10px] font-semibold">
                ACTIVE
              </span>
              {rec.recipient_id !== 'REC-PRIMARY-01' && (
                <button
                  type="button"
                  onClick={() => handleRemove(rec.recipient_id)}
                  className="p-1 text-light-outline hover:text-critical-red"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add 2-3 Additional Real Numbers */}
      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t('cmd.addPhoneLabelPh')}
          className="sm:col-span-2 min-h-[38px] px-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-xs focus:border-light-primary focus:outline-none"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 98XXXXXXXX"
          className="sm:col-span-2 min-h-[38px] px-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-xs font-mono focus:border-light-primary focus:outline-none"
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[38px] px-3 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1 hover:opacity-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('cmd.addPhoneBtn')}</span>
        </button>
      </form>

      {error && <p className="text-xs font-semibold text-on-critical-tint">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-light-outline-variant">
        <span className="font-mono text-[10px] text-light-on-surface-variant">
          {providers.providers?.join(', ') || 'Offline Mesh Queue'}
        </span>
        <button
          type="button"
          onClick={handleTestAll}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-secondary text-light-on-secondary text-xs font-semibold hover:opacity-95"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{t('cmd.testPhonesBtn')}</span>
        </button>
      </div>

      {/* Latest Dispatches */}
      {logs.length > 0 && (
        <div className="space-y-1 pt-1">
          {logs.map((l) => (
            <div key={l.dispatch_id} className="flex flex-col gap-0.5 text-[10.5px] font-mono text-light-on-surface-variant bg-light-surface-container-low px-2.5 py-1.5 rounded-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-light-on-surface">
                  <CheckCircle2 className={`w-3 h-3 shrink-0 ${l.delivery_status === 'DELIVERED_EXTERNAL' ? 'text-safe-emerald' : 'text-caution-amber'}`} />
                  {l.recipient_masked}
                </span>
                <span className={`shrink-0 text-[9.5px] font-semibold ${l.delivery_status === 'DELIVERED_EXTERNAL' ? 'text-on-safe-tint' : 'text-on-caution-tint'}`}>
                  {l.delivery_status}
                </span>
              </div>
              <span className="text-[10px] opacity-85 break-words">{l.provider}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  )
}
