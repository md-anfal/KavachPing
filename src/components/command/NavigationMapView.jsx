import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowRight, CornerDownRight, Crosshair, Layers, MapPin, Navigation, Radar, Volume2 } from 'lucide-react'
import { SECTOR } from '../../lib/data'
import { useT } from '../../lib/settings'
import { ensureAudio, playAcknowledge } from '../../lib/audio'

const FIRE_STATION = {
  lat: SECTOR.stationCoords?.lat ?? 12.8591,
  lng: SECTOR.stationCoords?.lng ?? 74.8384,
  name: 'Fire Station · Pandeshwar',
  sub: 'Near Forum Fiza Mall (Nexus Mall), Mangaluru',
}

const NEARBY_MALL = {
  lat: SECTOR.mallCoords?.lat ?? 12.8577,
  lng: SECTOR.mallCoords?.lng ?? 74.8383,
  name: 'Forum Fiza Mall (Nexus Mall)',
}

const FALLBACK_NODE_COORDS = {
  'NODE-01': { lat: 12.8608, lng: 74.8404, label: 'House #14 — Pandeshwar Temple Rd' },
  'NODE-02': { lat: 12.8582, lng: 74.8415, label: 'House #16 — Rosary Church Rd' },
  'NODE-03': { lat: 12.8615, lng: 74.8432, label: 'House #08 — Attavar / Cantonment Rd' },
  'NODE-04': { lat: 12.8558, lng: 74.8364, label: 'House #22 — Bolar / Hoige Bazar Rd' },
  'NODE-05': { lat: 12.8626, lng: 74.8396, label: 'House #31 — Railway Station Rd' },
  'NODE-06': { lat: 12.8569, lng: 74.8428, label: 'Gov School Relief Shelter — Pandeshwar' },
}

function parseGpsString(gps, fallbackId) {
  if (typeof gps === 'string') {
    const match = gps.match(/([-+]?\d+(?:\.\d+)?)\s*°?\s*([NS])?,\s*([-+]?\d+(?:\.\d+)?)\s*°?\s*([EW])?/i)
    if (match) {
      let lat = parseFloat(match[1])
      let lng = parseFloat(match[3])
      if (match[2]?.toUpperCase() === 'S') lat = -lat
      if (match[4]?.toUpperCase() === 'W') lng = -lng
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) return { lat, lng }
    }
  }
  return FALLBACK_NODE_COORDS[fallbackId] || { lat: 12.8605, lng: 74.8402 }
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function getNodeStatusTheme(node) {
  const st = node?.sensor_status || 'SAFE'
  if (st === 'LANDSLIDE_ALERT' || st === 'COLLAPSE_ALERT' || st === 'CITIZEN_SOS') {
    return { color: '#EF4444', bg: '#FEF2F2', text: '#930013', tag: `${node.id} · SOS`, pulsing: true }
  }
  if (st === 'GAS_ALERT') {
    return { color: '#F59E0B', bg: '#FFFBEB', text: '#784B00', tag: `${node.id} · GAS`, pulsing: true }
  }
  if (st === 'RESCUE_DISPATCHED') {
    return { color: '#2563EB', bg: '#DBE1FF', text: '#002A78', tag: `${node.id} · LOCK`, pulsing: false }
  }
  return { color: '#10B981', bg: '#ECFDF5', text: '#005236', tag: node.id, pulsing: false }
}

export default function NavigationMapView({ nodes, selectedId, onSelect, rssiFor }) {
  const t = useT()
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const tileLayerRef = useRef(null)
  const layersRef = useRef({ mesh: null, route: null, markers: null })

  const [meshVisible, setMeshVisible] = useState(true)
  const [mapStyle, setMapStyle] = useState('osm') // 'osm' | 'clean'
  const [voiceActive, setVoiceActive] = useState(false)
  const [routeState, setRouteState] = useState({
    loading: false,
    source: 'offline',
    distanceM: 280,
    durationMin: 1,
    coords: [],
    steps: [],
  })

  const mappedNodes = useMemo(
    () =>
      nodes.map((n) => {
        const pos = parseGpsString(n.gps, n.id)
        return { ...n, lat: pos.lat, lng: pos.lng }
      }),
    [nodes],
  )

  const targetNode = useMemo(
    () => mappedNodes.find((n) => n.id === selectedId) || mappedNodes[0],
    [mappedNodes, selectedId],
  )

  const currentId = targetNode?.id || 'NODE-01'
  const rssiVal = targetNode ? rssiFor(targetNode) : -42

  // 1. Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined

    const map = L.map(mapContainerRef.current, {
      center: [FIRE_STATION.lat, FIRE_STATION.lng],
      zoom: 16,
      zoomControl: true,
    })

    const meshGroup = L.layerGroup().addTo(map)
    const routeGroup = L.layerGroup().addTo(map)
    const markersGroup = L.layerGroup().addTo(map)

    layersRef.current = { mesh: meshGroup, route: routeGroup, markers: markersGroup }
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      layersRef.current = { mesh: null, route: null, markers: null }
    }
  }, [])

  // 2. Switch Tile Layer (OpenStreetMap Real Street Map vs Carto Positron Clean)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current)
    }

    const url =
      mapStyle === 'clean'
        ? 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'

    const attr =
      mapStyle === 'clean'
        ? '&copy; OpenStreetMap &copy; CARTO'
        : '&copy; OpenStreetMap contributors'

    const layer = L.tileLayer(url, { maxZoom: 19, attribution: attr })
    layer.addTo(map)
    tileLayerRef.current = layer
  }, [mapStyle])

  // 3. Fetch real OSRM street route whenever selected node changes
  useEffect(() => {
    if (!targetNode) return undefined
    const controller = new AbortController()

    const fallbackDist = haversineMeters(FIRE_STATION.lat, FIRE_STATION.lng, targetNode.lat, targetNode.lng)
    const fallbackSteps = [
      { text: `Depart Pandeshwar Fire Station (near Forum Fiza Mall)`, dist: `${Math.round(fallbackDist * 0.35)}m` },
      { text: `Proceed along Pandeshwar / Mangaladevi Rd`, dist: `${Math.round(fallbackDist * 0.45)}m` },
      { text: `Arrive at ${targetNode.address_landmark || targetNode.id}`, dist: `${Math.round(fallbackDist * 0.2)}m`, dest: true },
    ]

    setRouteState((prev) => ({ ...prev, loading: true }))

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${FIRE_STATION.lng},${FIRE_STATION.lat};${targetNode.lng},${targetNode.lat}?overview=full&geometries=geojson&steps=true`

    fetch(osrmUrl, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('OSRM unavailable'))))
      .then((data) => {
        const route = data?.routes?.[0]
        if (!route) throw new Error('No route found')

        const coords = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng])
        const leg = route.legs?.[0]
        const rawSteps = (leg?.steps || []).map((s, idx, arr) => {
          const road = s.name ? ` onto ${s.name}` : ''
          const instr =
            s.maneuver?.type === 'depart'
              ? `Depart Pandeshwar Fire Station${road}`
              : s.maneuver?.type === 'arrive'
              ? `Arrive at ${targetNode.address_landmark || targetNode.id}`
              : `${(s.maneuver?.modifier || 'Continue').replace(/^\w/, (c) => c.toUpperCase())}${road}`
          return {
            text: instr,
            dist: `${Math.max(5, Math.round(s.distance || 0))}m`,
            dest: idx === arr.length - 1,
          }
        })

        setRouteState({
          loading: false,
          source: 'osrm',
          distanceM: Math.round(route.distance || fallbackDist),
          durationMin: Math.max(1, Math.round((route.duration || 60) / 60)),
          coords,
          steps: rawSteps.length > 0 ? rawSteps : fallbackSteps,
        })
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setRouteState({
          loading: false,
          source: 'offline',
          distanceM: fallbackDist,
          durationMin: Math.max(1, Math.round(fallbackDist / 250)),
          coords: [
            [FIRE_STATION.lat, FIRE_STATION.lng],
            [targetNode.lat, targetNode.lng],
          ],
          steps: fallbackSteps,
        })
      })

    return () => controller.abort()
  }, [targetNode?.id, targetNode?.lat, targetNode?.lng])

  // 4. Render Markers (Pandeshwar Fire Station, Forum Fiza Mall, ESP32 Nodes) & Mesh / Route Layers
  useEffect(() => {
    const map = mapRef.current
    const { mesh, route, markers } = layersRef.current
    if (!map || !mesh || !route || !markers) return

    mesh.clearLayers()
    route.clearLayers()
    markers.clearLayers()

    // A. ESP-NOW Mesh Links
    if (meshVisible) {
      for (const n of mappedNodes) {
        L.polyline(
          [
            [FIRE_STATION.lat, FIRE_STATION.lng],
            [n.lat, n.lng],
          ],
          { color: '#64748B', weight: 1.5, dashArray: '5 6', opacity: 0.65 },
        ).addTo(mesh)
      }
    }

    // B. Active Road Route
    if (routeState.coords.length >= 2) {
      L.polyline(routeState.coords, {
        color: '#2563EB',
        weight: 6,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(route)

      L.polyline(routeState.coords, {
        color: '#FFFFFF',
        weight: 2,
        dashArray: '6 8',
        opacity: 0.9,
      }).addTo(route)
    }

    // C. Forum Fiza Mall (Nexus Mall) Landmark Reference Marker
    const mallIcon = L.divIcon({
      className: 'kavach-div-icon',
      html: `<div style="display:flex;align-items:center;gap:5px;background:#FFFBEB;border:1.5px solid #F59E0B;color:#784B00;padding:3px 8px;border-radius:999px;font-family:'Instrument Sans',sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(15,23,42,0.12);">
        <span>🏬</span><span>Forum Fiza Mall</span>
      </div>`,
      iconSize: [130, 26],
      iconAnchor: [65, 13],
    })
    L.marker([NEARBY_MALL.lat, NEARBY_MALL.lng], { icon: mallIcon, interactive: true })
      .bindPopup(`<strong>${NEARBY_MALL.name}</strong><br/>Pandeshwar Rd, Mangaluru<br/>~150m south of Fire Station`)
      .addTo(markers)

    // D. Pandeshwar Fire Station Marker (Marked clearly as Fire Station near the Mall!)
    const fireStationIcon = L.divIcon({
      className: 'kavach-div-icon',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
        <div style="width:38px;height:38px;border-radius:12px;background:#DC2626;border:3px solid #FFFFFF;color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:800;box-shadow:0 8px 20px rgba(220,38,38,0.45);">
          🚒
        </div>
        <div style="margin-top:4px;background:#0F172A;color:#FFFFFF;padding:3px 9px;border-radius:999px;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.3);border:1.5px solid #FFFFFF;">
          FIRE STATION · Pandeshwar
        </div>
      </div>`,
      iconSize: [160, 62],
      iconAnchor: [80, 22],
    })

    L.marker([FIRE_STATION.lat, FIRE_STATION.lng], { icon: fireStationIcon, zIndexOffset: 900 })
      .bindPopup(
        `<strong>${FIRE_STATION.name}</strong><br/>${FIRE_STATION.sub}<br/><span style="font-family:monospace;font-size:11px;">12.8591° N, 74.8384° E</span>`,
      )
      .addTo(markers)

    // E. ESP32 Sentinel Node Markers
    for (const node of mappedNodes) {
      const theme = getNodeStatusTheme(node)
      const isSelected = node.id === currentId
      const num = node.id.replace('NODE-', '')

      const nodeIcon = L.divIcon({
        className: 'kavach-div-icon',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
          <div style="width:${isSelected ? 32 : 26}px;height:${isSelected ? 32 : 26}px;border-radius:999px;background:${theme.color};border:${isSelected ? '3px solid #0F172A' : '2.5px solid #FFFFFF'};color:${theme.color === '#F59E0B' ? '#0F172A' : '#FFFFFF'};display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:800;box-shadow:0 4px 12px rgba(15,23,42,0.28);">
            ${num}
          </div>
          <div style="margin-top:3px;background:${theme.bg};border:1.5px solid ${theme.color};color:${theme.text};padding:1px 7px;border-radius:999px;font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.1);">
            ${theme.tag}
          </div>
        </div>`,
        iconSize: [100, 52],
        iconAnchor: [50, 16],
      })

      const marker = L.marker([node.lat, node.lng], {
        icon: nodeIcon,
        zIndexOffset: isSelected ? 700 : 400,
      })

      marker.on('click', () => onSelect(node.id))
      marker.bindPopup(
        `<strong>${node.id} · ${node.head_of_household || node.name}</strong><br/>${node.address_landmark || ''}<br/>Status: <strong>${node.sensor_status || 'SAFE'}</strong> · ${rssiFor(node)} dBm`,
      )
      marker.addTo(markers)
    }
  }, [mappedNodes, currentId, meshVisible, routeState.coords, onSelect, rssiFor])

  const recenterFireStation = () => {
    mapRef.current?.flyTo([FIRE_STATION.lat, FIRE_STATION.lng], 16, { duration: 0.6 })
  }

  const handleVoiceToggle = () => {
    const next = !voiceActive
    setVoiceActive(next)
    ensureAudio()
    playAcknowledge()
    if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        const firstTurn = routeState.steps[1]?.text || routeState.steps[0]?.text || 'Proceed from Pandeshwar Fire Station'
        const utter = new SpeechSynthesisUtterance(
          `Navigation started from Pandeshwar Fire Station near Forum Fiza Mall. ${firstTurn}. Total distance ${routeState.distanceM} meters.`
        )
        window.speechSynthesis.speak(utter)
      } catch {
        /* ignore speech error */
      }
    }
  }

  const nextStepText = routeState.steps[1]?.text || routeState.steps[0]?.text || 'Depart Pandeshwar Fire Station'

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT (8 cols): Real OpenStreetMap Leaflet Map of Pandeshwar, Mangaluru */}
      <section className="lg:col-span-8 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-headline text-lg font-bold text-light-on-surface">
              {t('map.liveTitle')}
            </h2>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-semibold">
              {t('map.pandeshwarBadge')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={recenterFireStation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary"
            >
              <Crosshair className="w-3.5 h-3.5 text-critical-red" />
              <span>{t('map.centerStation')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMapStyle((s) => (s === 'osm' ? 'clean' : 'osm'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary"
            >
              <Layers className="w-3.5 h-3.5 text-light-primary" />
              <span>{mapStyle === 'osm' ? t('map.osmStreets') : t('map.cleanLight')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMeshVisible((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                meshVisible
                  ? 'bg-light-primary-container text-light-on-primary-container border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
              }`}
            >
              <Radar className="w-3.5 h-3.5" />
              <span>{meshVisible ? t('map.meshLinksOn') : t('map.meshLinksOff')}</span>
            </button>
          </div>
        </div>

        {/* Real Interactive Leaflet Map */}
        <div className="w-full h-[500px] rounded-xl border border-light-outline-variant overflow-hidden relative z-0">
          <div ref={mapContainerRef} className="w-full h-full" />
        </div>

        {/* Map Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-light-on-surface-variant">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-light-on-surface">
              <span className="w-3 h-3 rounded-full bg-critical-red" /> {t('map.legendFirePandeshwar')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-caution-amber" /> {t('map.legendGas')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-safe-emerald" /> {t('map.legendSafe')}
            </span>
          </div>
          <span className="font-mono text-[11px]">{t('map.tapHint')}</span>
        </div>
      </section>

      {/* RIGHT (4 cols): Real Turn-by-Turn Navigation & Destination Switcher */}
      <section className="lg:col-span-4 flex flex-col gap-5">
        <article className="rounded-2xl bg-light-primary text-light-on-primary p-5 shadow-[0_12px_28px_-6px_rgba(37,99,235,0.28)] flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-light-on-primary text-light-primary flex items-center justify-center shrink-0">
              <CornerDownRight className="w-7 h-7" />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-xs opacity-90">
                {t('map.routeSummary', {
                  dist: routeState.distanceM,
                  min: routeState.durationMin,
                  mode: routeState.source === 'osrm' ? t('map.modeOsrm') : t('map.modeOffline'),
                })}
              </span>
              <h2 className="font-headline text-lg font-bold leading-snug">{nextStepText}</h2>
            </div>
          </div>

          <div className="pt-3 border-t border-light-on-primary/25 flex items-center justify-between gap-2">
            <span className="text-xs font-medium truncate">
              {t('map.targetLabel', { id: currentId, house: targetNode?.address_landmark || currentId })}
            </span>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-light-on-primary text-light-primary font-bold tabular-nums shrink-0">
              {rssiVal} dBm
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-base font-bold text-light-on-surface">{t('map.directionsTitle')}</h2>
            <span className="font-mono text-xs text-light-primary font-semibold">
              {routeState.source === 'osrm' ? t('map.osrmStreets') : t('map.offlineRoute')}
            </span>
          </header>

          <ol className="flex flex-col gap-2 max-h-[260px] overflow-y-auto scroll-thin pr-1">
            {routeState.steps.map((step, i) => (
              <li
                key={i}
                className={`flex items-start gap-3 p-3 rounded-xl ${
                  step.dest
                    ? 'bg-critical-tint border border-critical-red text-on-critical-tint'
                    : 'bg-light-surface-container-low text-light-on-surface'
                }`}
              >
                {step.dest ? (
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-light-primary shrink-0 mt-0.5" />
                )}
                <div className="flex-1 flex items-center justify-between gap-2 text-xs font-medium">
                  <span>{step.text}</span>
                  <span className="font-mono tabular-nums opacity-80 shrink-0">{step.dist}</span>
                </div>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={handleVoiceToggle}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-light-primary text-light-on-primary text-sm font-semibold shadow-sm hover:opacity-95"
          >
            {voiceActive ? <Volume2 className="w-4 h-4" /> : <Navigation className="w-4 h-4" />}
            <span>{voiceActive ? t('map.voiceActive') : t('map.startVoice')}</span>
          </button>
        </article>

        <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3">
          <h2 className="font-headline text-sm font-bold text-light-on-surface">{t('map.switchDest')}</h2>
          <div className="grid grid-cols-3 gap-2">
            {mappedNodes.map((n) => {
              const active = n.id === currentId
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelect(n.id)}
                  className={`px-2.5 py-2 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  {n.id}
                </button>
              )
            })}
          </div>
        </article>
      </section>
    </div>
  )
}
