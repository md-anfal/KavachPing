import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPin } from 'lucide-react'
import { computeDistanceAndAngle, formatGpsString, getStationForDept } from '../../shared/geo'

/**
 * Privacy-preserving interactive OpenStreetMap picker for pinning a single household.
 * Displays ONLY the covering Fire Station landmark and the registrant/edited house marker —
 * never fetches or reveals other citizens' houses.
 */
export default function HouseLocationPicker({
  deptId = 'FD-SEC-04',
  value = null,
  onChange,
  heightClass = 'h-56',
  gpsButtonLabel = 'Use My GPS',
  confirmedTemplate = 'Pinned at {coords} · ~{dist}m from station',
  emptyPrompt = 'Tap on the map to pin the house location',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const stationMarkerRef = useRef(null)
  const houseMarkerRef = useRef(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const [gpsError, setGpsError] = useState('')
  const [locating, setLocating] = useState(false)

  const station = getStationForDept(deptId)

  const emitCoords = (lat, lng) => {
    const numLat = Number(lat)
    const numLng = Number(lng)
    const { distanceM, angleDeg } = computeDistanceAndAngle(station.lat, station.lng, numLat, numLng)
    const gps = formatGpsString(numLat, numLng)
    onChangeRef.current?.({ lat: numLat, lng: numLng, gps, distanceM, angleDeg })
  }

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const initialCenter = value?.lat && value?.lng ? [value.lat, value.lng] : [station.lat, station.lng]
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 15,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    map.on('click', (e) => {
      setGpsError('')
      emitCoords(e.latlng.lat, e.latlng.lng)
    })

    mapRef.current = map
    const timer = setTimeout(() => map.invalidateSize(), 120)

    return () => {
      clearTimeout(timer)
      map.remove()
      mapRef.current = null
      stationMarkerRef.current = null
      houseMarkerRef.current = null
    }
  }, [])

  // Update Fire Station marker and recenter when sector changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (stationMarkerRef.current) {
      stationMarkerRef.current.remove()
      stationMarkerRef.current = null
    }

    const stationIcon = L.divIcon({
      className: 'kp-picker-station',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
        <div style="width:26px;height:26px;border-radius:9999px;background:#EF4444;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:10px;font-family:monospace;">FD</div>
        <span style="margin-top:2px;background:#0F172A;color:#fff;padding:1px 6px;border-radius:9999px;font-size:9px;font-weight:700;white-space:nowrap;">${station.name}</span>
      </div>`,
      iconSize: [140, 44],
      iconAnchor: [70, 22],
    })

    stationMarkerRef.current = L.marker([station.lat, station.lng], {
      icon: stationIcon,
      interactive: false,
      zIndexOffset: 200,
    }).addTo(map)

    if (!value?.lat || !value?.lng) {
      map.flyTo([station.lat, station.lng], 15, { duration: 0.45 })
    }
  }, [deptId, station.lat, station.lng, station.name])

  // Render or move the single registrant house marker
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!value?.lat || !value?.lng) {
      if (houseMarkerRef.current) {
        houseMarkerRef.current.remove()
        houseMarkerRef.current = null
      }
      return
    }

    const houseIcon = L.divIcon({
      className: 'kp-picker-house',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="width:28px;height:28px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 3px 10px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:11px;">★</div>
        <span style="margin-top:2px;background:#2563EB;color:#fff;padding:1px 7px;border-radius:9999px;font-size:9.5px;font-weight:700;white-space:nowrap;">Pinned House</span>
      </div>`,
      iconSize: [110, 46],
      iconAnchor: [55, 46],
    })

    if (!houseMarkerRef.current) {
      const marker = L.marker([value.lat, value.lng], {
        icon: houseIcon,
        draggable: true,
        zIndexOffset: 600,
      }).addTo(map)
      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        emitCoords(pos.lat, pos.lng)
      })
      houseMarkerRef.current = marker
    } else {
      houseMarkerRef.current.setLatLng([value.lat, value.lng])
    }
  }, [value?.lat, value?.lng])

  const handleUseGps = () => {
    setGpsError('')
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('GPS unavailable in this browser — tap directly on the map.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const { latitude, longitude } = pos.coords
        emitCoords(latitude, longitude)
        mapRef.current?.flyTo([latitude, longitude], 17, { duration: 0.6 })
      },
      () => {
        setLocating(false)
        setGpsError('Location permission denied — tap directly on the map.')
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  const metrics =
    value?.lat && value?.lng
      ? computeDistanceAndAngle(station.lat, station.lng, value.lat, value.lng)
      : null
  const coordsLabel = value?.lat && value?.lng ? formatGpsString(value.lat, value.lng) : null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-light-on-surface-variant">
          <MapPin className="w-3.5 h-3.5 text-light-primary shrink-0" />
          <span>
            {coordsLabel && metrics
              ? confirmedTemplate.replace('{coords}', coordsLabel).replace('{dist}', String(metrics.distanceM))
              : emptyPrompt}
          </span>
        </span>
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary text-[11px] font-semibold text-light-on-surface"
        >
          <LocateFixed className="w-3.5 h-3.5 text-light-primary" />
          <span>{locating ? 'Locating...' : gpsButtonLabel}</span>
        </button>
      </div>

      <div className={`w-full ${heightClass} rounded-xl border border-light-outline-variant overflow-hidden relative z-0`}>
        <div ref={containerRef} className="w-full h-full cursor-crosshair" />
      </div>

      {gpsError && <p className="text-[11px] font-medium text-on-caution-tint">{gpsError}</p>}
    </div>
  )
}
