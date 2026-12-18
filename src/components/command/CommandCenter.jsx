import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, Send, Trash2, X } from 'lucide-react'
import MissionHeader from './MissionHeader'
import NodeRail from './NodeRail'
import RadarPanel from './RadarPanel'
import TelemetryStrip from './TelemetryStrip'
import DispatchCard from './DispatchCard'
import BroadcastCard from './BroadcastCard'
import NavigationMapView from './NavigationMapView'
import LocalityPhonesCard from './LocalityPhonesCard'
import Esp32GuideModal from './Esp32GuideModal'
import HouseManageModal from './HouseManageModal'
import CitizenPortal from '../CitizenPortal'
import StoredRecordsModal from '../StoredRecordsModal'
import { Modal } from '../ui'
import { INITIAL_NODES } from '../../lib/data'
import { jitterRssi, rssiFromDistance } from '../../lib/sim'
import { playAcknowledge, playAlarm, playBroadcast, playDispatch, playPing } from '../../lib/audio'
import { pingInterval } from '../../lib/sim'
import { api, subscribeStream } from '../../lib/api'

const TOAST_STYLE = {
  info: { border: 'border-telemetry-ring', icon: 'bg-telemetry-soft text-telemetry-deep', Icon: Info },
  safe: { border: 'border-safe-ring', icon: 'bg-safe-soft text-safe-deep', Icon: CheckCircle2 },
  warn: { border: 'border-warn-ring', icon: 'bg-warn-soft text-warn-deep', Icon: AlertTriangle },
  critical: { border: 'border-critical-ring', icon: 'bg-critical-soft text-critical-deep', Icon: AlertTriangle },
}

function mapHouseToNode(house) {
  const st = house.sensor_status || 'SAFE'
  return {
    id: house.node_id || house.house_id,
    house_id: house.house_id,
    node_id: house.node_id,
    ordinal: (house.node_id || '01').replace('NODE-', ''),
    name: `${house.head_of_household}`,
    head_of_household: house.head_of_household,
    phone_masked: house.phone_masked,
    address_landmark: house.address_landmark,
    occupants: `${house.occupants_count || 2} occupants`,
    vulnerability: house.vulnerability_notes || 'Standard residential structure',
    structure: house.structure_type || 'Load-bearing masonry',
    gps: house.gps_coords || '12.8700° N, 74.8500° E',
    landmark: house.address_landmark || 'Local ward area',
    mac: `24:6F:28:A1:0E:${(house.node_id || '11').slice(-2)}`,
    firmware: 'v2.0.0',
    battery: house.telemetry?.battery || 92,
    distance: Math.round(house.distance_m || 120),
    angle: house.angle_deg || 0,
    baseRssi: house.last_rssi_dbm || -65,
    sensor_status: st,
    hazard:
      st === 'COLLAPSE_ALERT' || st === 'CITIZEN_SOS' || st === 'LANDSLIDE_ALERT'
        ? 'collapse'
        : st === 'GAS_ALERT'
        ? 'gas'
        : 'none',
    locked: st === 'RESCUE_DISPATCHED',
    alerted: st === 'LANDSLIDE_ALERT',
    telemetry: {
      acoustic: house.telemetry?.acoustic || { victim: 0.03, noise: 0.97, db: 35 },
      seismic: house.telemetry?.seismic || { tilt: 1.5, tap: false, conf: 0.05 },
      gas: house.telemetry?.gas || 110,
    },
    last_updated_at: house.last_updated_at || house.created_at || '',
    lastUpdatedMs: Date.parse(house.last_updated_at || house.created_at || '') || 0,
  }
}

export default function CommandCenter({
  session,
  audioOn,
  onToggleAudio,
  onOpenSettings,
}) {
  const deptId = session?.dept_id || 'FD-SEC-04'
  const deptName = session?.dept_name || 'Sector 04 — Mangaluru Fire & Rescue'

  const [subView, setSubView] = useState('radar') // 'radar' | 'map'
  const [nodes, setNodes] = useState(() => INITIAL_NODES.map((n) => ({ ...n })))
  const [selectedId, setSelectedId] = useState('NODE-01')
  const [rescuerDistance, setRescuerDistance] = useState(128)
  const [tick, setTick] = useState(0)
  const [radius, setRadius] = useState('250')
  const [alertType, setAlertType] = useState('EVACUATION_WARNING')
  const [messages, setMessages] = useState({
    en: 'Please move calmly to Gov School Relief Shelter (180m). Rescue teams are on site.',
    kn: 'ದಯವಿಟ್ಟು ಸರ್ಕಾರಿ ಶಾಲೆಯ ಪರಿಹಾರ ಕೇಂದ್ರಕ್ಕೆ (180ಮೀ) ಶಾಂತವಾಗಿ ತೆರಳಿ. ರಕ್ಷಣಾ ತಂಡಗಳು ಸ್ಥಳದಲ್ಲಿವೆ.',
    hi: 'कृपया शांति से सरकारी स्कूल राहत आश्रय (180 मी) की ओर जाएँ। बचाव दल मौके पर हैं।',
    tcy: 'ದಯಮಲ್ತ್‌ದ್ ಸರ್ಕಾರಿ ಶಾಲೆದ ಪರಿಹಾರ ಕೇಂದ್ರೊಗು (180ಮೀ) ಶಾಂತವಾದ್ ಪೋಲೆ. ರಕ್ಷಣಾ ತಂಡೊಲು ಅಲ್ಪ ಉಲ್ಲ.',
  })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [espModalOpen, setEspModalOpen] = useState(false)
  const [dbModalOpen, setDbModalOpen] = useState(false)
  const [lastBroadcast, setLastBroadcast] = useState(null)
  const [ack, setAck] = useState(false)
  const [toast, setToast] = useState(null)
  const [pendingBroadcastTargets, setPendingBroadcastTargets] = useState('ALL_COVERED_HOUSES')
  const [phoneRefreshKey, setPhoneRefreshKey] = useState(0)
  const [editingHouse, setEditingHouse] = useState(null)
  const [deletingHouse, setDeletingHouse] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const selectedIdRef = useRef(selectedId)
  selectedIdRef.current = selectedId
  const fetchSeqRef = useRef(0)
  const inFlightRef = useRef(false)

  const notify = useCallback((message, tone = 'info', title = 'STATION ALERT') => {
    setToast({ id: Date.now(), message, tone, title })
  }, [])

  const applyNodePatch = useCallback((nodeId, nextStatus, telemetryPatch = null, rssi = null, eventTimeIso = null) => {
    if (!nodeId || !nextStatus) return
    const eventMs = (eventTimeIso ? Date.parse(eventTimeIso) : NaN) || Date.now()
    setNodes((prev) =>
      prev.map((node) => {
        if (node.id !== nodeId && node.house_id !== nodeId) return node
        if ((node.lastUpdatedMs || 0) > eventMs) return node
        return {
          ...node,
          sensor_status: nextStatus,
          hazard:
            nextStatus === 'COLLAPSE_ALERT' || nextStatus === 'CITIZEN_SOS' || nextStatus === 'LANDSLIDE_ALERT'
              ? 'collapse'
              : nextStatus === 'GAS_ALERT'
              ? 'gas'
              : 'none',
          locked: nextStatus === 'RESCUE_DISPATCHED',
          alerted: nextStatus === 'LANDSLIDE_ALERT',
          baseRssi: Number.isFinite(Number(rssi)) ? Number(rssi) : node.baseRssi,
          telemetry: telemetryPatch ? { ...node.telemetry, ...telemetryPatch } : node.telemetry,
          last_updated_at: eventTimeIso || new Date(eventMs).toISOString(),
          lastUpdatedMs: eventMs,
        }
      }),
    )
  }, [])

  const loadDeptHouses = useCallback(async ({ force = false } = {}) => {
    if (!force && inFlightRef.current) return
    inFlightRef.current = true
    const reqSeq = ++fetchSeqRef.current
    try {
      const res = await api.getHouses({ dept_id: deptId })
      if (reqSeq !== fetchSeqRef.current) return
      if (Array.isArray(res?.houses)) {
        const mapped = res.houses.map(mapHouseToNode)
        // Monotonic merge: never let an older stale container response overwrite a newer state on a house
        setNodes((prev) => {
          const prevByKey = new Map(prev.map((n) => [n.house_id || n.id, n]))
          return mapped.map((incoming) => {
            const existing = prevByKey.get(incoming.house_id || incoming.id) || prev.find((n) => n.id === incoming.id)
            if (existing && (existing.lastUpdatedMs || 0) > incoming.lastUpdatedMs) {
              return existing
            }
            return incoming
          })
        })
        if (mapped.length > 0 && !mapped.some((m) => m.id === selectedIdRef.current)) {
          setSelectedId(mapped[0].id)
        }
      }
    } catch {
      /* fallback retained */
    } finally {
      if (reqSeq === fetchSeqRef.current) inFlightRef.current = false
    }
  }, [deptId])

  useEffect(() => {
    loadDeptHouses({ force: true })
    const unsub = subscribeStream(deptId, {
      esp32_telemetry: (evt) => {
        fetchSeqRef.current += 1
        applyNodePatch(evt.node_id, evt.status, evt.telemetry, evt.rssi, evt.received_at)
        loadDeptHouses({ force: true })
      },
      house_status: (evt) => {
        fetchSeqRef.current += 1
        applyNodePatch(evt.house_id || evt.node_id, evt.status, null, null, evt.updated_at)
        loadDeptHouses({ force: true })
      },
      house_registered: (evt) => {
        playAcknowledge()
        notify(
          `New home registered in ${deptId}: ${evt.node_id} · ${evt.head_of_household} (~${evt.distance_m}m)`,
          'safe',
          'NEW CITIZEN HOUSEHOLD',
        )
        loadDeptHouses()
        setPhoneRefreshKey((k) => k + 1)
      },
      house_updated: () => {
        loadDeptHouses()
        setPhoneRefreshKey((k) => k + 1)
      },
      house_deleted: () => {
        loadDeptHouses()
        setPhoneRefreshKey((k) => k + 1)
      },
      landslide_alert: (evt) => {
        fetchSeqRef.current += 1
        playAlarm('collapse')
        notify(
          `ESP32 Large-Scale Landslide (${evt.node_id}): Notified ${evt.dispatches_count} locality phone(s)!`,
          'critical',
          'LANDSLIDE LOCALITY ALERT',
        )
        loadDeptHouses()
        setPhoneRefreshKey((k) => k + 1)
      },
      phone_dispatch: () => setPhoneRefreshKey((k) => k + 1),
    })
    const interval = setInterval(() => loadDeptHouses(), 1500)
    return () => {
      unsub()
      clearInterval(interval)
    }
  }, [deptId, loadDeptHouses, applyNodePatch, notify])

  const selectedNode = nodes.find((node) => node.id === selectedId) ?? nodes[0]
  const activeNode = useMemo(() => {
    if (selectedNode && selectedNode.hazard !== 'none') return selectedNode
    return nodes.find((node) => node.hazard !== 'none') ?? null
  }, [nodes, selectedNode])

  const incidentActive = Boolean(activeNode)
  const activeId = activeNode?.id ?? null

  const liveRssi = activeNode
    ? rssiFromDistance(rescuerDistance) + Math.sin(tick / 2.1) * 0.8
    : jitterRssi(selectedNode?.baseRssi || -65, tick, Number(selectedNode?.ordinal || 1))
  const selectedRssi = activeId === selectedNode?.id ? liveRssi : jitterRssi(selectedNode?.baseRssi || -65, tick, Number(selectedNode?.ordinal || 1))
  const rssiFor = (node) => (activeId === node.id ? Math.round(liveRssi) : jitterRssi(node.baseRssi, tick, Number(node.ordinal || 1)))

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 4600)
    return () => clearTimeout(id)
  }, [toast])

  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 1300)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!audioOn || !activeId) return undefined
    let timer
    const beat = () => {
      playPing(rescuerDistance)
      timer = setTimeout(beat, pingInterval(rescuerDistance))
    }
    beat()
    return () => clearTimeout(timer)
  }, [audioOn, activeId, rescuerDistance])

  const triggerLandslide = async () => {
    const target = selectedNode || nodes[0]
    playAlarm('collapse')
    try {
      const res = await api.triggerEsp32Event({
        node_id: target.id,
        dept_id: deptId,
        event_type: 'LANDSLIDE_LARGE_SCALE',
        tilt_deg: 38.6,
        victim_conf: 0.94,
        rssi: -42,
        locality: target.address_landmark || 'Hillside Lane · Sector 04',
      })
      notify(
        `Large-Scale Landslide triggered! Sent alerts to ${res.notified_count || 1} locality phone(s).`,
        'critical',
        'LANDSLIDE BROADCAST',
      )
      await loadDeptHouses()
      setPhoneRefreshKey((k) => k + 1)
    } catch (err) {
      notify(err.message, 'critical', 'ERROR')
    }
  }

  const triggerCollapse = async () => {
    const target = selectedNode || nodes[0]
    playAlarm('collapse')
    notify(`Structural Collapse & Knock simulated on ${target.id}`, 'critical', 'SEISMIC / TILT ALERT')
    await api.updateHouseStatus(target.house_id || target.id, {
      status: 'COLLAPSE_ALERT',
      telemetry: {
        seismic: { tilt: 32.4, tap: true, conf: 0.94 },
        acoustic: { victim: 0.89, noise: 0.11, db: 78 },
        gas: target.telemetry.gas,
      },
      actor_id: session?.login_id || 'FIRE-COMMAND',
      actor_role: 'officer',
    })
    loadDeptHouses()
  }

  const triggerGas = async () => {
    const target = selectedNode || nodes[0]
    playAlarm('gas')
    notify(`LPG Gas spike (680 PPM) simulated on ${target.id}`, 'warn', 'MQ-2 GAS ALERT')
    await api.updateHouseStatus(target.house_id || target.id, {
      status: 'GAS_ALERT',
      telemetry: { ...target.telemetry, gas: 680 },
      actor_id: session?.login_id || 'FIRE-COMMAND',
      actor_role: 'officer',
    })
    loadDeptHouses()
  }

  const resetAll = async () => {
    playAcknowledge()
    const resetMs = Date.now()
    const resetIso = new Date(resetMs).toISOString()
    notify('All covered houses reset to SAFE in encrypted SQLite database.', 'safe', 'SYSTEM RESET')
    fetchSeqRef.current += 1
    setNodes((prev) =>
      prev.map((node) => ({
        ...node,
        sensor_status: 'SAFE',
        hazard: 'none',
        locked: false,
        alerted: false,
        last_updated_at: resetIso,
        lastUpdatedMs: resetMs,
        telemetry: {
          acoustic: { victim: 0.03, noise: 0.97, db: 35 },
          seismic: { tilt: 1.5, tap: false, conf: 0.04 },
          gas: 110,
          battery: node.battery || 92,
        },
      })),
    )
    await Promise.all(
      nodes.map((node) =>
        api.updateHouseStatus(node.house_id || node.id, {
          status: 'SAFE',
          telemetry: {
            acoustic: { victim: 0.03, noise: 0.97, db: 35 },
            seismic: { tilt: 1.5, tap: false, conf: 0.04 },
            gas: 110,
            battery: node.battery || 92,
          },
          actor_id: session?.login_id || 'FIRE-COMMAND',
          actor_role: 'officer',
        }),
      ),
    )
    loadDeptHouses({ force: true })
  }

  const handleDispatch = async () => {
    if (!selectedNode) return
    playDispatch()
    notify(`Rescue Team dispatched & 'We Found You' LED locked on ${selectedNode.id}`, 'safe', 'RESCUE DISPATCHED')
    await api.sendAlert({
      target_fire_dept_id: deptId,
      target_house_ids: [selectedNode.house_id || selectedNode.id],
      alert_type: 'RESCUE_DISPATCHED',
      message_en: `RESCUE TEAM EN ROUTE: Fire Station unit dispatched to ${selectedNode.name}.`,
      message_kn: `ರಕ್ಷಣಾ ತಂಡ ಆಗಮಿಸುತ್ತಿದೆ: ನಿಮ್ಮ ಮನೆಗೆ ಅಗ್ನಿಶಾಮಕ ತಂಡ ರವಾನೆಯಾಗಿದೆ.`,
      message_hi: `बचाव दल रास्ते में है: आपके घर के लिए दमकल दल रवाना हो चुका है।`,
      message_tcy: `ರಕ್ಷಣಾ ತಂಡ ಬರ್ಪುಂಡು: ಈರೆನ ಇಲ್ಲಗ್ ಅಗ್ನಿಶಾಮಕ ತಂಡ ಬತ್ತೊಂದುಂಡು.`,
      sent_by_dept: session?.login_id || 'FIRE-COMMAND',
    })
    await api.updateHouseStatus(selectedNode.house_id || selectedNode.id, {
      status: 'RESCUE_DISPATCHED',
      actor_id: session?.login_id || 'FIRE-COMMAND',
      actor_role: 'officer',
    })
    loadDeptHouses()
    setPhoneRefreshKey((k) => k + 1)
  }

  const openBroadcast = (targetHouses) => {
    setPendingBroadcastTargets(targetHouses)
    setConfirmOpen(true)
  }

  const executeBroadcast = async () => {
    setConfirmOpen(false)
    playBroadcast()
    try {
      const res = await api.sendAlert({
        target_fire_dept_id: deptId,
        target_house_ids: pendingBroadcastTargets,
        alert_type: alertType,
        message_en: messages.en,
        message_kn: messages.kn,
        message_hi: messages.hi,
        message_tcy: messages.tcy,
        sent_by_dept: session?.login_id || 'FIRE-COMMAND',
      })
      setLastBroadcast({
        ts: Date.now(),
        alertType,
        messageEn: messages.en,
        messageKn: messages.kn,
        targetCount: res.notified_count || nodes.length,
        acked: 0,
      })
      notify(
        `Broadcast & SMS delivered to ${res.notified_count || 0} locality phone(s)!`,
        'critical',
        'BROADCAST DELIVERED',
      )
      loadDeptHouses()
      setPhoneRefreshKey((k) => k + 1)
    } catch (err) {
      notify(err.message, 'critical', 'DISPATCH ERROR')
    }
  }

  const executeDeleteHouse = async () => {
    if (!deletingHouse) return
    setDeleteBusy(true)
    try {
      const targetId = deletingHouse.house_id || deletingHouse.id
      const res = await api.deleteHouse(targetId)
      notify(`Deleted ${res.node_id || deletingHouse.id} (${deletingHouse.head_of_household || deletingHouse.name}) from ${deptId}.`, 'warn', 'HOUSE DELETED')
      setDeletingHouse(null)
      fetchSeqRef.current += 1
      setNodes((prev) => prev.filter((n) => n.house_id !== targetId && n.id !== targetId))
      await loadDeptHouses({ force: true })
      setPhoneRefreshKey((k) => k + 1)
    } catch (err) {
      notify(err.message, 'critical', 'DELETE ERROR')
    } finally {
      setDeleteBusy(false)
    }
  }

  const ToastStyle = toast ? TOAST_STYLE[toast.tone] ?? TOAST_STYLE.info : null

  return (
    <div className="space-y-4">
      <MissionHeader
        nodes={nodes}
        subView={subView}
        onToggleSubView={setSubView}
        onTriggerLandslide={triggerLandslide}
        onTriggerCollapse={triggerCollapse}
        onTriggerGas={triggerGas}
        onReset={resetAll}
        onOpenSettings={onOpenSettings}
        onOpenDbInspector={() => setDbModalOpen(true)}
        onOpenEspGuide={() => setEspModalOpen(true)}
        session={session}
      />

      {subView === 'map' ? (
        <NavigationMapView
          deptId={deptId}
          nodes={nodes}
          selectedId={selectedId}
          onSelect={setSelectedId}
          rssiFor={rssiFor}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT (4 cols): Registered Homes & Nodes */}
          <div className="lg:col-span-4 min-w-0">
            <NodeRail
              nodes={nodes}
              selectedId={selectedId}
              onSelect={setSelectedId}
              rssiFor={rssiFor}
              onEditHouse={setEditingHouse}
              onDeleteHouse={setDeletingHouse}
            />
          </div>

          {/* CENTER (4 cols): 300m Tactical Radar & Proof-of-Life Telemetry */}
          <div className="lg:col-span-4 min-w-0 space-y-4">
            <RadarPanel
              nodes={nodes}
              selectedId={selectedId}
              onSelect={setSelectedId}
              activeNode={activeNode}
              rescuerDistance={rescuerDistance}
              onRescuerDistance={setRescuerDistance}
              liveRssi={activeId ? liveRssi : selectedRssi}
              incidentActive={incidentActive}
              audioOn={audioOn}
              onToggleAudio={onToggleAudio}
            />
            <TelemetryStrip node={selectedNode} tick={tick} />
          </div>

          {/* RIGHT (4 cols): Dispatch, Broadcast & Real Locality Phone Recipients */}
          <div className="lg:col-span-4 min-w-0 space-y-4">
            <DispatchCard
              node={selectedNode}
              onDispatch={handleDispatch}
              onEdit={setEditingHouse}
              onDelete={setDeletingHouse}
            />

            <BroadcastCard
              nodes={nodes}
              selectedNode={selectedNode}
              radius={radius}
              onRadius={setRadius}
              alertType={alertType}
              onAlertType={setAlertType}
              messages={messages}
              onMessages={setMessages}
              onBroadcast={openBroadcast}
              onPreview={() => setPreviewOpen(true)}
            />

            <LocalityPhonesCard key={phoneRefreshKey} deptId={deptId} onNotify={notify} />
          </div>
        </div>
      )}

      {/* Confirm Broadcast Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow={`STATION BROADCAST · ${deptId}`}
        title="Confirm Phone & Mesh Evacuation Dispatch"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className="btn btn-ghost">
              Cancel
            </button>
            <button type="button" onClick={executeBroadcast} className="btn btn-critical">
              <Send className="h-3.5 w-3.5" /> Transmit to Locality Phones
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3 font-mono">
            <p>Station: <strong>{deptId} ({deptName})</strong></p>
            <p className="mt-1">Scope: <strong>{pendingBroadcastTargets === 'ALL_COVERED_HOUSES' ? `All ${nodes.length} Covered Houses + Locality Phones` : JSON.stringify(pendingBroadcastTargets)}</strong></p>
          </div>
          <div className="space-y-2 rounded-xl border border-light-outline-variant p-3">
            <p><strong>EN:</strong> {messages.en}</p>
            <p className="font-kn"><strong>KN:</strong> {messages.kn}</p>
            <p className="font-kn"><strong>HI:</strong> {messages.hi}</p>
            <p className="font-kn"><strong>TCY:</strong> {messages.tcy}</p>
          </div>
        </div>
      </Modal>

      {/* Citizen Mobile Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        eyebrow="CITIZEN PHONE ADVISORY PREVIEW"
        title="What Residents See on Their Phones"
        width="max-w-md"
      >
        <div className="pb-1">
          <CitizenPortal
            broadcast={
              lastBroadcast
                ? { ts: lastBroadcast.ts, type: alertType, en: lastBroadcast.messageEn, kn: lastBroadcast.messageKn }
                : { ts: Date.now(), type: 'collapse', en: messages.en, kn: messages.kn }
            }
            compact
            acked={ack}
            onAcknowledge={() => {
              playAcknowledge()
              setAck(true)
            }}
          />
        </div>
      </Modal>

      {/* ESP32 Plug & Play Modal */}
      <Esp32GuideModal
        open={espModalOpen}
        onClose={() => setEspModalOpen(false)}
        onTriggered={() => {
          loadDeptHouses()
          setPhoneRefreshKey((k) => k + 1)
        }}
      />

      {/* Stored Records Modal */}
      <StoredRecordsModal
        open={dbModalOpen}
        onClose={() => setDbModalOpen(false)}
        defaultTable="houses_citizens"
        deptId={deptId}
        role="officer"
      />

      {/* Officer Edit House Modal */}
      <HouseManageModal
        open={Boolean(editingHouse)}
        house={editingHouse}
        deptId={deptId}
        onClose={() => setEditingHouse(null)}
        onSaved={(updated) => {
          notify(`Updated ${updated?.node_id || editingHouse?.id} details in ${deptId}.`, 'safe', 'HOUSE UPDATED')
          loadDeptHouses()
          setPhoneRefreshKey((k) => k + 1)
        }}
      />

      {/* Officer Confirm Delete House Modal */}
      <Modal
        open={Boolean(deletingHouse)}
        onClose={() => !deleteBusy && setDeletingHouse(null)}
        eyebrow={`CONFIRM DELETION · ${deptId}`}
        title={`Delete ${deletingHouse?.id || ''} (${deletingHouse?.house_id || ''})?`}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => setDeletingHouse(null)}
              className="btn btn-ghost"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleteBusy}
              onClick={executeDeleteHouse}
              className="btn btn-critical"
            >
              <Trash2 className="h-3.5 w-3.5" /> {deleteBusy ? 'Deleting...' : 'Delete House'}
            </button>
          </div>
        }
      >
        {deletingHouse && (
          <div className="space-y-2 text-xs text-light-on-surface-variant">
            <p>
              This permanently removes <strong>{deletingHouse.head_of_household || deletingHouse.name}</strong> ({deletingHouse.address_landmark}) from sector <strong>{deptId}</strong> and unlinks their emergency phone recipient.
            </p>
          </div>
        )}
      </Modal>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 animate-rise sm:left-auto sm:right-4 sm:translate-x-0">
          <div className={`flex items-start gap-2.5 rounded-xl border bg-white p-3.5 shadow-lift ${ToastStyle.border}`}>
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${ToastStyle.icon}`}>
              <ToastStyle.Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-400">{toast.title}</p>
              <p className="mt-0.5 text-xs leading-snug text-ink-800">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-1 text-ink-300 hover:bg-slate-50 hover:text-ink-600"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
