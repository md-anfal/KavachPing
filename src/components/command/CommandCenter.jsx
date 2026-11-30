import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, Send, X } from 'lucide-react'
import MissionHeader from './MissionHeader'
import NodeRail from './NodeRail'
import RadarPanel from './RadarPanel'
import TelemetryStrip from './TelemetryStrip'
import DispatchCard from './DispatchCard'
import BroadcastCard from './BroadcastCard'
import CitizenPortal from '../CitizenPortal'
import StoredRecordsModal from '../StoredRecordsModal'
import { Modal } from '../ui'
import { ALERT_TYPES, INITIAL_NODES, RADIUS_OPTIONS, SECTOR } from '../../lib/data'
import {
  fmtTime,
  jitterRssi,
  makeFrame,
  nodeStatus,
  pingInterval,
  rssiFromDistance,
  seedPackets,
} from '../../lib/sim'
import {
  playAcknowledge,
  playAlarm,
  playBroadcast,
  playDispatch,
  playPing,
} from '../../lib/audio'
import { api } from '../../lib/api'

const TOAST_STYLE = {
  info: { border: 'border-telemetry-ring', icon: 'bg-telemetry-soft text-telemetry-deep', Icon: Info },
  safe: { border: 'border-safe-ring', icon: 'bg-safe-soft text-safe-deep', Icon: CheckCircle2 },
  warn: { border: 'border-warn-ring', icon: 'bg-warn-soft text-warn-deep', Icon: AlertTriangle },
  critical: { border: 'border-critical-ring', icon: 'bg-critical-soft text-critical-deep', Icon: AlertTriangle },
}

function mapHouseToNode(house) {
  return {
    id: house.node_id || house.house_id,
    house_id: house.house_id,
    node_id: house.node_id,
    ordinal: (house.node_id || '01').replace('NODE-', ''),
    name: `${house.head_of_household} (${house.house_id})`,
    head_of_household: house.head_of_household,
    phone_number: house.phone_number,
    address_landmark: house.address_landmark,
    occupants: `${house.occupants_count || 2} occupants`,
    vulnerability: house.vulnerability_notes || 'Standard residential structure',
    structure: house.structure_type || 'Load-bearing masonry',
    gps: house.gps_coords || '12.8700° N, 74.8500° E',
    landmark: house.address_landmark || 'Local ward area',
    mac: `24:6F:28:A1:0E:${(house.node_id || '11').slice(-2)}`,
    firmware: 'v1.4.2',
    battery: house.telemetry?.battery || 92,
    distance: Math.round(house.distance_m || 120),
    angle: house.angle_deg || 0,
    baseRssi: house.last_rssi_dbm || -65,
    sensor_status: house.sensor_status || 'SAFE',
    hazard:
      house.sensor_status === 'COLLAPSE_ALERT' || house.sensor_status === 'CITIZEN_SOS'
        ? 'collapse'
        : house.sensor_status === 'GAS_ALERT'
        ? 'gas'
        : 'none',
    locked: house.sensor_status === 'RESCUE_DISPATCHED',
    alerted: false,
    telemetry: {
      acoustic: house.telemetry?.acoustic || { victim: 0.03, noise: 0.97, db: 35 },
      seismic: house.telemetry?.seismic || { tilt: 1.5, tap: false, conf: 0.05 },
      gas: house.telemetry?.gas || 110,
    },
  }
}

export default function CommandCenter({
  session,
  audioOn,
  onToggleAudio,
  mode: modeProp,
  onModeChange: onModeChangeProp,
  sosSignal,
  onOpenSettings,
}) {
  const deptId = session?.dept_id || 'FD-SEC-04'
  const deptName = session?.dept_name || 'Mangaluru / Kairangala Station'

  const [dbHouses, setDbHouses] = useState([])
  const [nodes, setNodes] = useState(() => INITIAL_NODES.map((n) => ({ ...n })))
  const [selectedId, setSelectedId] = useState('NODE-01')
  const [rescuerDistance, setRescuerDistance] = useState(128)
  const [tick, setTick] = useState(0)
  const [localMode, setLocalMode] = useState('sim')
  const mode = modeProp ?? localMode
  const [linkState, setLinkState] = useState('sim')
  const [linkAttempt, setLinkAttempt] = useState(0)
  const [packets, setPackets] = useState(seedPackets)
  const [radius, setRadius] = useState('250')
  const [alertType, setAlertType] = useState('EVACUATION_WARNING')
  const [messages, setMessages] = useState({
    en: 'EMERGENCY EVACUATION ORDER: Immediate structural or hillside risk detected in your area. Evacuate calmly to designated community shelter immediately.',
    kn: 'ತುರ್ತು ಸ್ಥಳಾಂತರ ಆದೇಶ: ನಿಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ತಕ್ಷಣದ ಅಪಾಯ ಪತ್ತೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣವೇ ಗೊತ್ತುಪಡಿಸಿದ ಸಮುದಾಯ ಆಶ್ರಯ ತಾಣಕ್ಕೆ ತೆರಳಿ.',
  })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [lastBroadcast, setLastBroadcast] = useState(null)
  const [ack, setAck] = useState(false)
  const [dispatchFeed, setDispatchFeed] = useState([])
  const [toast, setToast] = useState(null)
  const [dbModalOpen, setDbModalOpen] = useState(false)
  const [pendingBroadcastTargets, setPendingBroadcastTargets] = useState('ALL_COVERED_HOUSES')

  // Fetch houses scoped to this specific Fire Department from backend database
  const loadDeptHouses = useCallback(async () => {
    try {
      const res = await api.getHouses({ dept_id: deptId })
      if (res && Array.isArray(res.houses) && res.houses.length > 0) {
        setDbHouses(res.houses)
        const mapped = res.houses.map(mapHouseToNode)
        setNodes(mapped)
        if (!mapped.some((m) => m.id === selectedId)) {
          setSelectedId(mapped[0]?.id || 'NODE-01')
        }
      }
    } catch (err) {
      console.log('Using local fallback nodes:', err.message)
    }
  }, [deptId, selectedId])

  useEffect(() => {
    loadDeptHouses()
    const interval = setInterval(loadDeptHouses, 3500)
    return () => clearInterval(interval)
  }, [loadDeptHouses])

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

  const notify = (message, tone = 'info', title = 'STATION ALERT') => setToast({ id: Date.now(), message, tone, title })

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 4400)
    return () => clearInterval(id)
  }, [toast])

  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 1300)
    return () => clearInterval(id)
  }, [])

  // Audio loop for sonar ping when incident is active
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

  /* ------------------- STAGE DEMO CONTROLS (PERSISTED TO DB) ------------------- */
  const triggerCollapse = async () => {
    const target = selectedNode || nodes[0]
    notify(`Structural Collapse & Knock simulated on ${target.id}`, 'critical', 'SEISMIC / TILT ALERT')
    playAlarm('collapse')
    setNodes((prev) =>
      prev.map((n) =>
        n.id === target.id
          ? {
              ...n,
              hazard: 'collapse',
              sensor_status: 'COLLAPSE_ALERT',
              telemetry: {
                ...n.telemetry,
                seismic: { tilt: 32.4, tap: true, conf: 0.94 },
                acoustic: { victim: 0.89, noise: 0.11, db: 78 },
              },
            }
          : n,
      ),
    )
    try {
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
    } catch (err) {
      console.error(err)
    }
  }

  const triggerGas = async () => {
    const target = selectedNode || nodes[0]
    notify(`LPG Combustible Gas spike (680 PPM) simulated on ${target.id}`, 'warn', 'MQ-2 GAS ALERT')
    playAlarm('gas')
    setNodes((prev) =>
      prev.map((n) =>
        n.id === target.id
          ? {
              ...n,
              hazard: 'gas',
              sensor_status: 'GAS_ALERT',
              telemetry: { ...n.telemetry, gas: 680 },
            }
          : n,
      ),
    )
    try {
      await api.updateHouseStatus(target.house_id || target.id, {
        status: 'GAS_ALERT',
        telemetry: {
          ...target.telemetry,
          gas: 680,
        },
        actor_id: session?.login_id || 'FIRE-COMMAND',
        actor_role: 'officer',
      })
      loadDeptHouses()
    } catch (err) {
      console.error(err)
    }
  }

  const resetAll = async () => {
    notify('All covered houses reset to SAFE baseline state in database.', 'safe', 'SYSTEM RESET')
    playAcknowledge()
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        hazard: 'none',
        locked: false,
        alerted: false,
        sensor_status: 'SAFE',
        telemetry: {
          acoustic: { victim: 0.03, noise: 0.97, db: 35 },
          seismic: { tilt: 1.5, tap: false, conf: 0.04 },
          gas: 110,
        },
      })),
    )
    try {
      for (const node of nodes) {
        await api.updateHouseStatus(node.house_id || node.id, {
          status: 'SAFE',
          actor_id: session?.login_id || 'FIRE-COMMAND',
          actor_role: 'officer',
        })
      }
      loadDeptHouses()
    } catch (err) {
      console.error(err)
    }
  }

  /* ------------------- RESCUE DISPATCH HANDLER ------------------- */
  const handleDispatch = async () => {
    if (!selectedNode) return
    playDispatch()
    notify(`Rescue Team dispatched & Sonar Ping locked to ${selectedNode.name}`, 'safe', 'RESCUE DISPATCHED')

    setNodes((prev) =>
      prev.map((n) => (n.id === selectedNode.id ? { ...n, locked: !n.locked, sensor_status: 'RESCUE_DISPATCHED' } : n)),
    )

    setDispatchFeed((prev) => [
      { id: Date.now(), nodeId: selectedNode.id, time: fmtTime(Date.now()), label: 'Sonar locator & LED locked' },
      ...prev,
    ])

    try {
      await api.sendAlert({
        target_fire_dept_id: deptId,
        target_house_ids: [selectedNode.house_id || selectedNode.id],
        alert_type: 'RESCUE_DISPATCHED',
        message_en: `RESCUE TEAM EN ROUTE: Station unit dispatched to ${selectedNode.name}. Sonar ping locked.`,
        message_kn: `ರಕ್ಷಣಾ ತಂಡ ಆಗಮಿಸುತ್ತಿದೆ: ನಿಮ್ಮ ಮನೆಗೆ ಅಗ್ನಿಶಾಮಕ ತಂಡ ರವಾನೆಯಾಗಿದೆ. ಶಾಂತರಾಗಿರಿ.`,
        delivery_channels: ['In-App Push', 'SMS / Phone Alert', 'Web Push'],
        sent_by_dept: session?.login_id || 'FIRE-COMMAND',
      })
      await api.updateHouseStatus(selectedNode.house_id || selectedNode.id, {
        status: 'RESCUE_DISPATCHED',
        actor_id: session?.login_id || 'FIRE-COMMAND',
        actor_role: 'officer',
      })
      loadDeptHouses()
    } catch (err) {
      console.error(err)
    }
  }

  /* ------------------- BROADCAST / PHONE REMINDER ------------------- */
  const openBroadcast = (targetHouses) => {
    setPendingBroadcastTargets(targetHouses)
    setConfirmOpen(true)
  }

  const executeBroadcast = async () => {
    setConfirmOpen(false)
    playBroadcast()

    const targetList = pendingBroadcastTargets === 'ALL_COVERED_HOUSES'
      ? nodes.map((n) => n.house_id || n.id)
      : Array.isArray(pendingBroadcastTargets)
      ? pendingBroadcastTargets
      : [pendingBroadcastTargets]

    try {
      await api.sendAlert({
        target_fire_dept_id: deptId,
        target_house_ids: pendingBroadcastTargets,
        alert_type: alertType,
        message_en: messages.en,
        message_kn: messages.kn,
        delivery_channels: ['In-App Push', 'SMS / Phone Alert', 'Web Push'],
        sent_by_dept: session?.login_id || 'FIRE-COMMAND',
      })

      setLastBroadcast({
        ts: Date.now(),
        alertType,
        messageEn: messages.en,
        messageKn: messages.kn,
        targetCount: targetList.length,
        acked: 0,
      })

      notify(
        `Dispatched phone reminder / emergency alert to ${targetList.length} covered household(s). Saved in database.`,
        'critical',
        'BROADCAST DELIVERED',
      )

      loadDeptHouses()
    } catch (err) {
      console.error('Failed to send broadcast alert:', err)
      notify('Failed to broadcast alert: ' + err.message, 'critical', 'DISPATCH ERROR')
    }
  }

  const handleAcknowledge = () => {
    playAcknowledge()
    setAck(true)
    notify('Citizen acknowledgment recorded on local receiver gateway', 'safe', 'ACKNOWLEDGED')
  }

  const ToastStyle = toast ? TOAST_STYLE[toast.tone] ?? TOAST_STYLE.info : null

  return (
    <div className="space-y-3">
      {/* Station Mission Header */}
      <MissionHeader
        nodes={nodes}
        mode={mode}
        onModeChange={(next) => {
          setLocalMode(next)
          onModeChangeProp?.(next)
          if (next === 'sim') setLinkAttempt((attempt) => attempt + 1)
        }}
        linkState={linkState}
        onRetryLink={() => setLinkAttempt((attempt) => attempt + 1)}
        onTriggerCollapse={triggerCollapse}
        onTriggerGas={triggerGas}
        onReset={resetAll}
        onOpenSettings={onOpenSettings}
        onOpenDbInspector={() => setDbModalOpen(true)}
        session={session}
      />

      {/* Main Command Center Layout */}
      <div className="grid items-start gap-3 lg:grid-cols-2 xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)_minmax(0,410px)]">
        {/* Coverage-Scoped Node Rail */}
        <div className="min-w-0">
          <NodeRail
            nodes={nodes}
            selectedId={selectedId}
            onSelect={setSelectedId}
            rssiFor={rssiFor}
            deptId={deptId}
          />
        </div>

        {/* 300m Tactical Radar & RSSI Proximity */}
        <div className="min-w-0 space-y-3">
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

        {/* Dispatch & Targeted Broadcast Cards */}
        <div className="min-w-0 space-y-3 lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0 xl:col-span-1 xl:block xl:space-y-3">
          <DispatchCard
            node={selectedNode}
            onDispatch={handleDispatch}
            feed={dispatchFeed}
            liveRssi={selectedRssi}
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
            lastBroadcast={lastBroadcast}
            ack={ack}
            onAck={handleAcknowledge}
            deptId={deptId}
            zoneName={session?.coverage_zone}
          />
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-safe" />
          KavachPing Station Database: SQLite WAL Durable Engine · {deptId} Active
        </span>
        <button
          type="button"
          onClick={() => setDbModalOpen(true)}
          className="text-telemetry-deep font-bold hover:underline"
        >
          View Database Stored Records &amp; Logs →
        </button>
      </div>

      {/* Confirm Broadcast Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow={`STATION BROADCAST · ${deptId}`}
        title="Confirm Phone Reminder & Evacuation Alert Dispatch"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className="btn btn-ghost">
              Cancel
            </button>
            <button type="button" onClick={executeBroadcast} className="btn btn-critical">
              <Send className="h-3.5 w-3.5" /> Transmit &amp; Log to Database
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="rounded border border-slate-200 bg-canvas-sunken p-2.5 font-mono text-[11px]">
            <p className="text-ink-400">Target Fire Department: <strong className="text-ink-900">{deptId} ({deptName})</strong></p>
            <p className="text-ink-400 mt-1">Scope: <strong className="text-ink-900">{pendingBroadcastTargets === 'ALL_COVERED_HOUSES' ? `All ${nodes.length} Covered Houses in Zone` : JSON.stringify(pendingBroadcastTargets)}</strong></p>
            <p className="text-ink-400 mt-1">Channels: <strong className="text-telemetry-deep">In-App Push, SMS / Phone Alert, Web Push</strong></p>
          </div>

          <div className="space-y-2">
            <div className="rounded border border-slate-200 p-2.5">
              <p className="stat-label">English Message</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-800">{messages.en}</p>
            </div>
            <div className="rounded border border-slate-200 p-2.5">
              <p className="stat-label">Kannada Regional Translation</p>
              <p className="font-kn mt-1 text-[12px] leading-relaxed text-ink-800">{messages.kn}</p>
            </div>
          </div>

          <p className="flex items-start gap-1.5 rounded border border-warn-ring bg-warn-soft p-2.5 text-[10px] leading-relaxed text-warn-deep">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            This will immediately trigger phone reminder notifications and browser chimes on targeted households covered by this station.
          </p>
        </div>
      </Modal>

      {/* Preview Modal */}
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
              lastBroadcast || {
                ts: Date.now(),
                alertType,
                messageEn: messages.en,
                messageKn: messages.kn,
              }
            }
            compact
            acked={ack}
            onAcknowledge={handleAcknowledge}
          />
        </div>
      </Modal>

      {/* Stored Records & Live Data Lookup Inspector Modal */}
      <StoredRecordsModal
        open={dbModalOpen}
        onClose={() => setDbModalOpen(false)}
        defaultTable="houses_citizens"
        deptId={deptId}
        role="officer"
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 animate-rise sm:left-auto sm:right-4 sm:translate-x-0">
          <div className={`flex items-start gap-2.5 rounded-lg border bg-white p-3 shadow-lift ${ToastStyle.border}`}>
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded ${ToastStyle.icon}`}>
              <ToastStyle.Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-400">{toast.title}</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-ink-800">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-1 text-ink-300 transition-colors hover:bg-slate-50 hover:text-ink-600"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
