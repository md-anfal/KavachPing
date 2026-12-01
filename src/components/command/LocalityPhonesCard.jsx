import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Lock, Phone, Plus, Send, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useT } from '../../lib/settings'

export default function LocalityPhonesCard({ deptId, onNotify }) {
  const t = useT()
  const [recipients, setRecipients] = useState([])
  const [logs, setLogs] = useState([])
  const [providers, setProviders] = useState({ liveCarrierEnabled: false, providers: [] })
  const [label, setLabel] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [recRes, logRes] = await Promise.all([
        api.getRecipients(deptId),
        api.getNotificationLogs(),
      ])
      if (recRes?.recipients) setRecipients(recRes.recipients)
      if (recRes?.providers) setProviders(recRes.providers)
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

  const handleTestAll = async () => {
    setBusy(true)
    try {
      const res = await api.testRecipients()
      await loadData()
      onNotify?.(`Test alert dispatched to ${res.count} locality phone(s).`, 'safe', 'PHONE TEST SENT')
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
          Gateway: {providers.providers?.join(', ') || 'Offline Mesh Queue'}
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
            <div key={l.dispatch_id} className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-light-on-surface-variant bg-light-surface-container-low px-2.5 py-1.5 rounded-lg">
              <span className="inline-flex items-center gap-1 truncate">
                <CheckCircle2 className="w-3 h-3 text-safe-emerald shrink-0" />
                {l.recipient_masked} · {l.event_type}
              </span>
              <span className="shrink-0 text-[9.5px] font-semibold text-light-primary">{l.delivery_status}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  )
}
