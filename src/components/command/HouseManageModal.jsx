import { useEffect, useState } from 'react'
import { AlertCircle, Save } from 'lucide-react'
import { Modal } from '../ui'
import HouseLocationPicker from '../HouseLocationPicker'
import { api } from '../../lib/api'
import { parseGpsString } from '../../../shared/geo'

export default function HouseManageModal({ open, house, deptId, onClose, onSaved }) {
  const [form, setForm] = useState({
    head_of_household: '',
    address_landmark: '',
    occupants_count: 2,
    structure_type: '',
    vulnerability_notes: '',
    phone_number: '',
  })
  const [location, setLocation] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !house) return
    setError('')
    const occMatch = String(house.occupants || '').match(/\d+/)
    setForm({
      head_of_household: house.head_of_household || house.name || '',
      address_landmark: house.address_landmark || house.landmark || '',
      occupants_count: occMatch ? Number(occMatch[0]) : 2,
      structure_type: house.structure || 'Masonry residential',
      vulnerability_notes: house.vulnerability || '',
      phone_number: '',
    })
    const parsed = parseGpsString(house.gps)
    setLocation(parsed ? { lat: parsed.lat, lng: parsed.lng, gps: house.gps } : null)
  }, [open, house])

  if (!open || !house) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.head_of_household.trim() || !form.address_landmark.trim()) {
      setError('Resident name and address/landmark are required.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        head_of_household: form.head_of_household.trim(),
        address_landmark: form.address_landmark.trim(),
        occupants_count: Math.max(1, Math.min(50, Number(form.occupants_count) || 2)),
        structure_type: form.structure_type.trim() || 'Masonry residential',
        vulnerability_notes: form.vulnerability_notes.trim() || 'Standard residential household',
      }
      if (form.phone_number.trim()) {
        payload.phone_number = form.phone_number.trim()
      }
      if (location?.lat && location?.lng) {
        payload.lat = location.lat
        payload.lng = location.lng
      }
      const res = await api.updateHouse(house.house_id || house.id, payload)
      onSaved?.(res.house)
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={`EDIT HOUSEHOLD · ${house.id} (${house.house_id || house.id})`}
      title="Update Registered House Details & Map Pin"
      width="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">Head of Household</span>
            <input
              type="text"
              value={form.head_of_household}
              onChange={(e) => setForm({ ...form, head_of_household: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">New Phone Number (Optional)</span>
            <input
              type="tel"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              placeholder={`Leave blank to keep ${house.phone_masked || 'current'}`}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">Address &amp; Landmark</span>
            <input
              type="text"
              value={form.address_landmark}
              onChange={(e) => setForm({ ...form, address_landmark: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">Occupants</span>
            <input
              type="number"
              min={1}
              max={50}
              value={form.occupants_count}
              onChange={(e) => setForm({ ...form, occupants_count: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">Structure Type</span>
            <input
              type="text"
              value={form.structure_type}
              onChange={(e) => setForm({ ...form, structure_type: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-xs"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold text-light-on-surface">Vulnerability Notes</span>
            <input
              type="text"
              value={form.vulnerability_notes}
              onChange={(e) => setForm({ ...form, vulnerability_notes: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-white text-xs"
            />
          </label>
        </div>

        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3">
          <p className="font-semibold text-light-on-surface mb-1.5">House Map Coordinates</p>
          <HouseLocationPicker
            deptId={deptId}
            value={location}
            onChange={setLocation}
            heightClass="h-48"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-critical-red bg-critical-tint px-3 py-2 text-xs font-semibold text-on-critical-tint">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary text-xs font-semibold hover:opacity-95 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}
