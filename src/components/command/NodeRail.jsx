import { useMemo, useState } from 'react'
import { Pencil, Search, Trash2 } from 'lucide-react'
import { useT } from '../../lib/settings'

export default function NodeRail({ nodes, selectedId, onSelect, rssiFor, onEditHouse, onDeleteHouse }) {
  const t = useT()
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  const filteredNodes = useMemo(() => {
    return nodes.filter((node) => {
      const st = node.sensor_status || 'SAFE'
      if (filter === 'CRITICAL' && !['COLLAPSE_ALERT', 'CITIZEN_SOS', 'LANDSLIDE_ALERT'].includes(st) && node.hazard !== 'collapse') {
        return false
      }
      if (filter === 'GAS' && st !== 'GAS_ALERT' && node.hazard !== 'gas') {
        return false
      }
      if (filter === 'SAFE' && st !== 'SAFE') {
        return false
      }
      if (search.trim()) {
        const s = search.toLowerCase()
        const hay = `${node.id} ${node.house_id || ''} ${node.name || ''} ${node.address_landmark || ''}`.toLowerCase()
        if (!hay.includes(s)) return false
      }
      return true
    })
  }, [nodes, filter, search])

  return (
    <section className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-panel flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-lg font-bold text-light-on-surface">{t('rail.title')}</h2>
        <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-light-surface-container-low text-light-on-surface-variant tabular-nums font-semibold">
          {nodes.length} / {nodes.length}
        </span>
      </div>

      {/* Search + Quick Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-light-outline" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('rail.search')}
            className="w-full rounded-xl border border-light-outline-variant bg-light-surface-container-low py-1.5 pl-8 pr-3 text-xs text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            { id: 'ALL', label: t('rail.all', { count: nodes.length }) },
            { id: 'CRITICAL', label: t('rail.critical') },
            { id: 'GAS', label: t('rail.gas') },
            { id: 'SAFE', label: t('rail.safe') },
          ].map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Node Cards */}
      <div className="flex flex-col gap-2 max-h-[540px] overflow-y-auto scroll-thin pr-0.5">
        {filteredNodes.map((node) => {
          const st = node.sensor_status || 'SAFE'
          const isCrit = ['COLLAPSE_ALERT', 'CITIZEN_SOS', 'LANDSLIDE_ALERT'].includes(st) || node.hazard === 'collapse'
          const isGas = st === 'GAS_ALERT' || node.hazard === 'gas'
          const isLocked = st === 'RESCUE_DISPATCHED' || node.locked
          const selected = node.id === selectedId

          const cardTone = isCrit
            ? 'bg-critical-tint border-critical-red'
            : isGas
            ? 'bg-caution-tint border-caution-amber'
            : isLocked
            ? 'bg-light-primary-container/50 border-light-primary'
            : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'

          const badgeTone = isCrit
            ? 'bg-light-error text-light-on-error'
            : isGas
            ? 'bg-caution-amber text-light-on-surface'
            : isLocked
            ? 'bg-light-primary text-light-on-primary'
            : 'bg-safe-tint text-on-safe-tint'

          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelect(node.id)}
              className={`rounded-xl border p-3.5 text-left flex flex-col gap-1.5 transition-all ${cardTone} ${
                selected ? 'ring-2 ring-light-primary/40 shadow-sm' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface">
                    {node.id}
                  </span>
                  <span className="font-headline text-sm font-bold text-light-on-surface truncate">
                    {node.head_of_household || node.name}
                  </span>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${badgeTone}`}>
                  {st}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-light-on-surface-variant truncate">{node.address_landmark || node.vulnerability}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                    {rssiFor(node)} dBm
                  </span>
                  {onEditHouse && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        onEditHouse(node)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation()
                          onEditHouse(node)
                        }
                      }}
                      title="Edit house"
                      className="p-1 rounded-md hover:bg-white/80 text-light-primary"
                    >
                      <Pencil className="w-3 h-3" />
                    </span>
                  )}
                  {onDeleteHouse && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteHouse(node)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation()
                          onDeleteHouse(node)
                        }
                      }}
                      title="Delete house"
                      className="p-1 rounded-md hover:bg-critical-tint text-critical-red"
                    >
                      <Trash2 className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
