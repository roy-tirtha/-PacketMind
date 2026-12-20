import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  CircleHelp,
  Crosshair,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import {
  api,
  FEATURES,
  type BatchJobPreviewRow,
  type DatasetRecord,
  type Experiment,
  type FeatureName,
  type FeatureValues,
  type ModelId,
  type Prediction,
  type PredictionExplanation,
} from './api'

const modelNames: Record<ModelId, string> = {
  logreg: 'Logistic Regression',
  dtree: 'Decision Tree',
  rforest: 'Random Forest',
}

export const VIZ_AXES: FeatureName[] = [
  'Flow Duration',
  'Total Fwd Packets',
  'Total Length of Fwd Packets',
  'Flow IAT Mean',
  'SYN Flag Count',
  'ACK Flag Count',
]

type ClassFilter = 'All' | 'Normal' | 'Malicious' | 'Review'

type VisualFlowItem = {
  key: string
  rowId: number
  sourceLabel: string | null
  sourceBinary: 'Normal' | 'Malicious' | null
  destinationPort: number | null
  features: FeatureValues
  prediction: Prediction | null
}

const formatCompact = (value: number | null): string => {
  if (value === null || Number.isNaN(value)) return 'Missing'
  const abs = Math.abs(value)
  if (abs === 0) return '0'
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2)
}

const formatSigned = (value: number, unit: string): string => {
  if (unit === 'probability') {
    const pct = value * 100
    const sign = pct > 0 ? '+' : ''
    return `${sign}${pct.toFixed(2)}%`
  }
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(3)}`
}

const formatScoreValue = (value: number, unit: string): string => {
  if (unit === 'probability') return `${(value * 100).toFixed(1)}%`
  return `${value >= 0 ? '+' : ''}${value.toFixed(3)} log-odds`
}

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))))

const errorText = (error: unknown): string => (error instanceof Error ? error.message : 'Unexpected error.')

/* ==========================================================================
   1. Interactive SVG Feature Attribution Chart
   ========================================================================== */

export function FeatureAttributionChart({
  explanation,
  predictionLabel,
  probMalicious,
  title = 'FEATURE ATTRIBUTION (EXPLAINABLE AI)',
}: {
  explanation: PredictionExplanation
  predictionLabel?: 'Normal' | 'Malicious'
  probMalicious?: number
  title?: string
}) {
  const [selectedFeature, setSelectedFeature] = useState<string | null>(
    explanation.contributions[0]?.feature ?? null,
  )
  const [hoveredFeature, setHoveredFeature] = useState<string | null>(null)

  useEffect(() => {
    setSelectedFeature(explanation.contributions[0]?.feature ?? null)
    setHoveredFeature(null)
  }, [explanation])

  const contributions = explanation.contributions
  const maxAbs = useMemo(() => {
    const peak = contributions.reduce((max, item) => Math.max(max, Math.abs(item.contribution)), 0)
    return peak > 1e-9 ? peak : 1
  }, [contributions])

  const totalAbs = useMemo(
    () => contributions.reduce((sum, item) => sum + Math.abs(item.contribution), 0),
    [contributions],
  )

  const activeFeature = hoveredFeature ?? selectedFeature ?? contributions[0]?.feature ?? null
  const activeItem = contributions.find(item => item.feature === activeFeature) ?? contributions[0] ?? null

  const rowHeight = 31
  const topPad = 40
  const bottomPad = 30
  const svgHeight = topPad + contributions.length * rowHeight + bottomPad
  const svgWidth = 740
  const zeroX = 438
  const halfBarMax = 146

  const methodBadge =
    explanation.method === 'linear_log_odds'
      ? 'Linear log-odds decomposition'
      : explanation.method === 'tree_decision_path'
        ? 'Tree decision-path (Saabas)'
        : explanation.method

  const effectiveProb =
    probMalicious ??
    (explanation.unit === 'log_odds' ? sigmoid(explanation.output_value) : explanation.output_value)

  return (
    <div className="xai-card" data-testid="feature-attribution-chart">
      <div className="xai-header">
        <div>
          <span className="xai-kicker">{title}</span>
          <div className="xai-progression">
            <span>Base {formatScoreValue(explanation.base_value, explanation.unit)}</span>
            <ArrowRight size={13} />
            <strong>
              Output {formatScoreValue(explanation.output_value, explanation.unit)}
              {predictionLabel ? ` (${predictionLabel} · ${(effectiveProb * 100).toFixed(1)}% malicious)` : ''}
            </strong>
          </div>
        </div>
        <span className="xai-method-badge">{methodBadge}</span>
      </div>

      <p className="xai-summary">{explanation.summary}</p>

      <div className="xai-svg-wrap">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="xai-svg"
          role="img"
          aria-label="Interactive feature attribution chart"
        >
          <rect x="0" y="0" width={svgWidth} height={svgHeight} rx="10" fill="#13232f" />
          <text x="16" y="23" className="svg-kicker">
            FEATURE (VALUE)
          </text>
          <text x={zeroX - 10} y="23" textAnchor="end" className="svg-teal-bold">
            ← TOWARD NORMAL
          </text>
          <text x={zeroX + 10} y="23" textAnchor="start" className="svg-alert-bold">
            TOWARD MALICIOUS →
          </text>
          <text x={svgWidth - 16} y="23" textAnchor="end" className="svg-kicker">
            DELTA
          </text>

          <line
            x1={zeroX}
            y1={topPad - 6}
            x2={zeroX}
            y2={svgHeight - bottomPad + 4}
            stroke="#3f616a"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {contributions.map((item, idx) => {
            const y = topPad + idx * rowHeight
            const isActive = activeItem?.feature === item.feature
            const norm = Math.abs(item.contribution) / maxAbs
            const barWidth = Math.max(item.contribution === 0 ? 0 : 3, norm * halfBarMax)
            const isPositive = item.direction === 'increases_risk' || item.contribution > 0
            const isNegative = item.direction === 'decreases_risk' || item.contribution < 0
            const barX = isPositive ? zeroX : zeroX - barWidth
            const fill = isPositive ? '#ef6868' : isNegative ? '#4fd1b5' : '#6f8b92'

            return (
              <g
                key={item.feature}
                className="svg-clickable"
                tabIndex={0}
                role="button"
                aria-label={`${item.feature}: value ${formatCompact(item.value)}, contribution ${formatSigned(item.contribution, explanation.unit)}`}
                onMouseEnter={() => setHoveredFeature(item.feature)}
                onMouseLeave={() => setHoveredFeature(null)}
                onClick={() => setSelectedFeature(item.feature)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setSelectedFeature(item.feature)
                  }
                }}
              >
                <rect
                  x="8"
                  y={y}
                  width={svgWidth - 16}
                  height={rowHeight - 4}
                  rx="6"
                  fill={isActive ? 'rgba(79, 209, 181, 0.12)' : 'rgba(255, 255, 255, 0.02)'}
                  stroke={isActive ? '#4fd1b5' : 'transparent'}
                  strokeWidth="1"
                />
                <text x="16" y={y + 17} className="svg-light-bold">
                  {item.feature}
                </text>
                <text x={zeroX - halfBarMax - 12} y={y + 17} textAnchor="end" className="svg-muted-mono">
                  {formatCompact(item.value)}
                </text>

                <rect
                  x={zeroX - halfBarMax}
                  y={y + 9}
                  width={halfBarMax * 2}
                  height="10"
                  rx="5"
                  fill="#0d1a24"
                />
                {barWidth > 0 ? (
                  <rect
                    x={barX}
                    y={y + 9}
                    width={barWidth}
                    height="10"
                    rx="4"
                    fill={fill}
                    opacity={isActive ? 1 : 0.86}
                  />
                ) : (
                  <circle cx={zeroX} cy={y + 14} r="3.5" fill="#6f8b92" />
                )}

                <text
                  x={svgWidth - 16}
                  y={y + 17}
                  textAnchor="end"
                  className={isPositive ? 'svg-alert-bold' : isNegative ? 'svg-teal-bold' : 'svg-muted-mono'}
                >
                  {formatSigned(item.contribution, explanation.unit)}
                </text>
              </g>
            )
          })}

          <text x={zeroX} y={svgHeight - 10} textAnchor="middle" className="svg-muted-mono">
            0.0 ({explanation.unit === 'probability' ? 'probability delta from root prior' : 'log-odds delta from intercept'})
          </text>
        </svg>
      </div>

      {activeItem && (
        <div className="xai-detail-bar" role="status">
          <div>
            <strong>{activeItem.feature}</strong>
            <span className="mono-val">Input: {formatCompact(activeItem.value)}</span>
          </div>
          <div>
            <span
              className={`xai-dir-pill ${
                activeItem.direction === 'increases_risk'
                  ? 'risk'
                  : activeItem.direction === 'decreases_risk'
                    ? 'safe'
                    : 'neutral'
              }`}
            >
              {activeItem.direction === 'increases_risk'
                ? 'Increases Malicious risk'
                : activeItem.direction === 'decreases_risk'
                  ? 'Decreases Malicious risk'
                  : 'Neutral on this path'}
            </span>
            <strong className="mono-val">
              {formatSigned(activeItem.contribution, explanation.unit)}
              {totalAbs > 0
                ? ` (${Math.round((Math.abs(activeItem.contribution) / totalAbs) * 100)}% of total shift)`
                : ''}
            </strong>
          </div>
        </div>
      )}

      <div className="xai-method-note">
        <CircleHelp size={14} />
        <span>{explanation.note}</span>
      </div>
    </div>
  )
}

/* ==========================================================================
   2. Real Classified Traffic Feature-Space & Port Visualization
   ========================================================================== */

export function RealTrafficViz({
  records,
  batchRows,
  batchModelId,
  experiment,
  selectedRowId,
  onSelectRecord,
  onUseInClassify,
}: {
  records?: DatasetRecord[]
  batchRows?: BatchJobPreviewRow[]
  batchModelId?: ModelId
  experiment: Experiment | null
  selectedRowId?: number | null
  onSelectRecord?: (rowId: number) => void
  onUseInClassify?: (record: DatasetRecord) => void
}) {
  const clipId = useId()
  const [modelId, setModelId] = useState<ModelId>(batchModelId ?? 'rforest')
  const [xAxis, setXAxis] = useState<FeatureName>('Flow Duration')
  const [yAxis, setYAxis] = useState<FeatureName>('Total Length of Fwd Packets')
  const [logScale, setLogScale] = useState(true)
  const [classFilter, setClassFilter] = useState<ClassFilter>('All')
  const [portFilter, setPortFilter] = useState<string>('ALL')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [activeKey, setActiveKey] = useState<string | null>(null)

  const [scoredByRowId, setScoredByRowId] = useState<Record<number, Prediction>>({})
  const [scoringBusy, setScoringBusy] = useState(false)
  const [scoringError, setScoringError] = useState<string | null>(null)

  const [explanations, setExplanations] = useState<Record<string, PredictionExplanation>>({})
  const [explainBusyKey, setExplainBusyKey] = useState<string | null>(null)
  const [explainError, setExplainError] = useState<string | null>(null)

  const dragRef = useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    originPanX: number
    originPanY: number
  }>({ active: false, moved: false, startX: 0, startY: 0, originPanX: 0, originPanY: 0 })

  const effectiveModelId = batchModelId ?? modelId

  // Score visible dataset records using trained model via api.predictBatch
  useEffect(() => {
    if (batchRows || !records || records.length === 0 || !experiment) {
      setScoredByRowId({})
      setScoringError(null)
      return
    }
    let active = true
    setScoringBusy(true)
    setScoringError(null)
    api
      .predictBatch(
        effectiveModelId,
        records.map(record => record.features),
      )
      .then(response => {
        if (!active) return
        const next: Record<number, Prediction> = {}
        records.forEach((record, index) => {
          const pred = response.predictions[index]
          if (pred) next[record.row_id] = pred
        })
        setScoredByRowId(next)
      })
      .catch(cause => {
        if (active) setScoringError(errorText(cause))
      })
      .finally(() => {
        if (active) setScoringBusy(false)
      })
    return () => {
      active = false
    }
  }, [batchRows, records, experiment, effectiveModelId])

  const items: VisualFlowItem[] = useMemo(() => {
    if (batchRows) {
      return batchRows.map(row => {
        const rawPort = row.original['Destination Port'] ?? row.original['destination_port']
        const parsedPort =
          typeof rawPort === 'number'
            ? rawPort
            : typeof rawPort === 'string' && rawPort.trim() !== '' && !Number.isNaN(Number(rawPort))
              ? Number(rawPort)
              : null
        const rawSource = row.original['Label'] ?? row.original['label']
        const sourceLabel = rawSource !== undefined && rawSource !== null ? String(rawSource) : null
        const sourceBinary =
          sourceLabel === null
            ? null
            : sourceLabel.toUpperCase() === 'BENIGN' || sourceLabel.toLowerCase() === 'normal'
              ? 'Normal'
              : 'Malicious'
        return {
          key: `batch-${row.row_index}`,
          rowId: row.row_index + 1,
          sourceLabel,
          sourceBinary,
          destinationPort: parsedPort,
          features: row.features,
          prediction: {
            label: row.label,
            probabilities: { Normal: row.prob_normal, Malicious: row.prob_malicious },
            review_recommended: row.review_recommended,
            features: row.features,
          },
        }
      })
    }
    return (records ?? []).map(record => ({
      key: `row-${record.row_id}`,
      rowId: record.row_id,
      sourceLabel: record.label,
      sourceBinary: record.binary_label,
      destinationPort: record.destination_port,
      features: record.features,
      prediction: scoredByRowId[record.row_id] ?? null,
    }))
  }, [batchRows, records, scoredByRowId])

  const classCounts = useMemo(() => {
    let normal = 0
    let malicious = 0
    let review = 0
    items.forEach(item => {
      const effectiveLabel = item.prediction?.label ?? item.sourceBinary
      if (effectiveLabel === 'Normal') normal += 1
      if (effectiveLabel === 'Malicious') malicious += 1
      if (item.prediction?.review_recommended) review += 1
    })
    return { all: items.length, normal, malicious, review }
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const effectiveLabel = item.prediction?.label ?? item.sourceBinary
      if (classFilter === 'Normal' && effectiveLabel !== 'Normal') return false
      if (classFilter === 'Malicious' && effectiveLabel !== 'Malicious') return false
      if (classFilter === 'Review' && !item.prediction?.review_recommended) return false
      if (portFilter !== 'ALL') {
        const portTag = item.destinationPort !== null ? String(item.destinationPort) : 'NONE'
        if (portTag !== portFilter) return false
      }
      return true
    })
  }, [items, classFilter, portFilter])

  const portSummary = useMemo(() => {
    const map = new Map<string, { portKey: string; label: string; normal: number; malicious: number; review: number; total: number }>()
    items.forEach(item => {
      const effectiveLabel = item.prediction?.label ?? item.sourceBinary
      if (classFilter === 'Normal' && effectiveLabel !== 'Normal') return
      if (classFilter === 'Malicious' && effectiveLabel !== 'Malicious') return
      if (classFilter === 'Review' && !item.prediction?.review_recommended) return

      const portKey = item.destinationPort !== null ? String(item.destinationPort) : 'NONE'
      const label = item.destinationPort !== null ? `Port ${item.destinationPort}` : 'Port absent'
      const cur = map.get(portKey) ?? { portKey, label, normal: 0, malicious: 0, review: 0, total: 0 }
      cur.total += 1
      if (item.prediction?.review_recommended) cur.review += 1
      else if (effectiveLabel === 'Malicious') cur.malicious += 1
      else cur.normal += 1
      map.set(portKey, cur)
    })
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
  }, [items, classFilter])

  const activeItem = useMemo(() => {
    if (activeKey) {
      const found = filteredItems.find(item => item.key === activeKey)
      if (found) return found
    }
    if (selectedRowId !== undefined && selectedRowId !== null) {
      const synced = filteredItems.find(item => item.rowId === selectedRowId)
      if (synced) return synced
    }
    return filteredItems[0] ?? null
  }, [activeKey, filteredItems, selectedRowId])

  const hoveredItem = useMemo(
    () => (hoveredKey ? filteredItems.find(item => item.key === hoveredKey) ?? null : null),
    [hoveredKey, filteredItems],
  )

  const transformVal = (raw: number | null): number => {
    const safe = Math.max(0, raw ?? 0)
    return logScale ? Math.log1p(safe) : safe
  }

  const inverseVal = (scaled: number): number => {
    return logScale ? Math.max(0, Math.expm1(scaled)) : scaled
  }

  const bounds = useMemo(() => {
    let minX = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    items.forEach(item => {
      const vx = transformVal(item.features[xAxis])
      const vy = transformVal(item.features[yAxis])
      if (vx < minX) minX = vx
      if (vx > maxX) maxX = vx
      if (vy < minY) minY = vy
      if (vy > maxY) maxY = vy
    })
    if (!Number.isFinite(minX)) {
      minX = 0
      maxX = 1
      minY = 0
      maxY = 1
    }
    const spanX = maxX - minX || 1
    const spanY = maxY - minY || 1
    return {
      minX: Math.max(0, minX - spanX * 0.08),
      maxX: maxX + spanX * 0.08,
      minY: Math.max(0, minY - spanY * 0.08),
      maxY: maxY + spanY * 0.08,
    }
  }, [items, xAxis, yAxis, logScale])

  const svgW = 680
  const svgH = 380
  const padL = 66
  const padR = 24
  const padT = 26
  const padB = 46
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB

  const projectPoint = (vx: number, vy: number) => {
    const nx = (vx - bounds.minX) / Math.max(1e-9, bounds.maxX - bounds.minX)
    const ny = (vy - bounds.minY) / Math.max(1e-9, bounds.maxY - bounds.minY)
    const baseX = padL + nx * plotW
    const baseY = padT + (1 - ny) * plotH
    const cx = padL + plotW / 2
    const cy = padT + plotH / 2
    return {
      x: cx + (baseX - cx) * zoom + pan.x,
      y: cy + (baseY - cy) * zoom + pan.y,
    }
  }

  const resetViewport = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const adjustZoom = (factor: number) => {
    setZoom(prev => {
      const next = Math.max(1, Math.min(12, Number((prev * factor).toFixed(2))))
      if (next === 1) setPan({ x: 0, y: 0 })
      return next
    })
  }

  const fetchExplanation = (item: VisualFlowItem) => {
    if (!experiment) return
    const cacheKey = `${effectiveModelId}:${item.key}`
    if (explanations[cacheKey]) return
    setExplainBusyKey(cacheKey)
    setExplainError(null)
    api
      .explain(effectiveModelId, item.features)
      .then(response => {
        if (response.prediction.explanation) {
          const explanation = response.prediction.explanation
          setExplanations(prev => ({ ...prev, [cacheKey]: explanation }))
        }
      })
      .catch(cause => setExplainError(errorText(cause)))
      .finally(() => setExplainBusyKey(current => (current === cacheKey ? null : current)))
  }

  const handleSelectItem = (item: VisualFlowItem) => {
    setActiveKey(item.key)
    onSelectRecord?.(item.rowId)
    if (experiment) fetchExplanation(item)
  }

  const activeCacheKey = activeItem ? `${effectiveModelId}:${activeItem.key}` : null
  const activeExplanation = activeCacheKey ? explanations[activeCacheKey] ?? null : null
  const activeDatasetRecord = !batchRows && activeItem ? records?.find(r => r.row_id === activeItem.rowId) ?? null : null

  const xTicks = [0, 0.25, 0.5, 0.75, 1]
  const yTicks = [0, 0.25, 0.5, 0.75, 1]

  return (
    <div className="panel real-viz-panel" data-testid="real-traffic-viz">
      <div className="panel-title">
        <span>CLASSIFIED TRAFFIC FEATURE-SPACE &amp; PORT VISUALIZATION</span>
        <span>
          {experiment
            ? scoringBusy
              ? `SCORING WITH ${modelNames[effectiveModelId].toUpperCase()}…`
              : `${modelNames[effectiveModelId].toUpperCase()} · ${filteredItems.length} FLOWS`
            : `${filteredItems.length} SOURCE FLOWS`}
        </span>
      </div>

      <div className="real-viz-controls">
        {!batchRows && (
          <label className="real-field">
            <span>SCORING MODEL</span>
            <select
              aria-label="Visualization scoring model"
              value={modelId}
              disabled={!experiment}
              onChange={event => {
                setModelId(event.target.value as ModelId)
              }}
            >
              {(Object.keys(modelNames) as ModelId[]).map(id => (
                <option key={id} value={id}>
                  {modelNames[id]}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="real-field">
          <span>X AXIS</span>
          <select aria-label="X axis feature" value={xAxis} onChange={event => setXAxis(event.target.value as FeatureName)}>
            {VIZ_AXES.map(axis => (
              <option key={axis} value={axis}>
                {axis}
              </option>
            ))}
          </select>
        </label>

        <label className="real-field">
          <span>Y AXIS</span>
          <select aria-label="Y axis feature" value={yAxis} onChange={event => setYAxis(event.target.value as FeatureName)}>
            {VIZ_AXES.map(axis => (
              <option key={axis} value={axis}>
                {axis}
              </option>
            ))}
          </select>
        </label>

        <div className="real-field">
          <span>AXIS SCALE</span>
          <div className="segmented-toggle" role="group" aria-label="Axis scale">
            <button type="button" className={logScale ? 'active' : ''} onClick={() => setLogScale(true)}>
              Log1p
            </button>
            <button type="button" className={!logScale ? 'active' : ''} onClick={() => setLogScale(false)}>
              Linear
            </button>
          </div>
        </div>
      </div>

      <div className="real-viz-filterbar">
        <div className="viz-filter-pills" role="group" aria-label="Classification filter">
          {(
            [
              { id: 'All', count: classCounts.all, dot: '#7de0cd' },
              { id: 'Normal', count: classCounts.normal, dot: '#4fd1b5' },
              { id: 'Malicious', count: classCounts.malicious, dot: '#ef6868' },
              { id: 'Review', count: classCounts.review, dot: '#eab65d' },
            ] as const
          ).map(filter => (
            <button
              key={filter.id}
              type="button"
              className={`viz-filter-chip ${classFilter === filter.id ? 'active' : ''}`}
              onClick={() => setClassFilter(filter.id)}
            >
              <span className="pill-dot" style={{ background: filter.dot }} />
              <span>{filter.id}</span>
              <span className="mono-val">{filter.count}</span>
            </button>
          ))}
          {portFilter !== 'ALL' && (
            <button type="button" className="viz-filter-chip active" onClick={() => setPortFilter('ALL')}>
              <span>Port {portFilter === 'NONE' ? 'absent' : portFilter} ×</span>
            </button>
          )}
        </div>

        <div className="viz-zoom-toolbar" role="group" aria-label="Zoom and pan controls">
          <button type="button" aria-label="Zoom out" onClick={() => adjustZoom(1 / 1.35)} disabled={zoom <= 1}>
            <Minus size={14} />
          </button>
          <span className="mono-val">{zoom.toFixed(1)}x</span>
          <button type="button" aria-label="Zoom in" onClick={() => adjustZoom(1.35)} disabled={zoom >= 12}>
            <Plus size={14} />
          </button>
          <button type="button" aria-label="Reset zoom and pan" onClick={resetViewport}>
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {scoringError && (
        <div className="real-notice error" role="alert">
          {scoringError}
        </div>
      )}

      {!experiment && !batchRows && (
        <div className="real-notice" role="status">
          No trained model yet — displaying source labels from the dataset. Complete a training run to overlay live predictions and feature attributions.
        </div>
      )}

      <div className="real-viz-grid">
        {/* Scatter Plot SVG */}
        <div className="real-viz-stage">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="real-viz-svg"
            role="img"
            aria-label={`Interactive scatter plot of ${yAxis} versus ${xAxis}`}
            onWheel={event => {
              event.preventDefault()
              adjustZoom(event.deltaY < 0 ? 1.18 : 1 / 1.18)
            }}
            onPointerDown={event => {
              dragRef.current = {
                active: true,
                moved: false,
                startX: event.clientX,
                startY: event.clientY,
                originPanX: pan.x,
                originPanY: pan.y,
              }
            }}
            onPointerMove={event => {
              if (!dragRef.current.active) return
              const dx = event.clientX - dragRef.current.startX
              const dy = event.clientY - dragRef.current.startY
              if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
                dragRef.current.moved = true
                setPan({
                  x: Math.max(-420, Math.min(420, dragRef.current.originPanX + dx)),
                  y: Math.max(-280, Math.min(280, dragRef.current.originPanY + dy)),
                })
              }
            }}
            onPointerUp={() => {
              dragRef.current.active = false
            }}
            onPointerLeave={() => {
              dragRef.current.active = false
            }}
          >
            <defs>
              <clipPath id={clipId}>
                <rect x={padL} y={padT} width={plotW} height={plotH} />
              </clipPath>
            </defs>

            <rect x="0" y="0" width={svgW} height={svgH} rx="10" fill="#13232f" />
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#0e1b24" stroke="#28424d" />

            {xTicks.map(t => {
              const x = padL + t * plotW
              const dataVal = inverseVal(bounds.minX + t * (bounds.maxX - bounds.minX))
              return (
                <g key={`xt-${t}`}>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1d3440" strokeDasharray="2 4" />
                  <text x={x} y={padT + plotH + 16} textAnchor="middle" className="svg-muted-mono">
                    {formatCompact(dataVal)}
                  </text>
                </g>
              )
            })}

            {yTicks.map(t => {
              const y = padT + (1 - t) * plotH
              const dataVal = inverseVal(bounds.minY + t * (bounds.maxY - bounds.minY))
              return (
                <g key={`yt-${t}`}>
                  <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#1d3440" strokeDasharray="2 4" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" className="svg-muted-mono">
                    {formatCompact(dataVal)}
                  </text>
                </g>
              )
            })}

            <g clipPath={`url(#${clipId})`}>
              {filteredItems.map(item => {
                const vx = transformVal(item.features[xAxis])
                const vy = transformVal(item.features[yAxis])
                const { x, y } = projectPoint(vx, vy)
                const effectiveLabel = item.prediction?.label ?? item.sourceBinary ?? 'Normal'
                const isReview = Boolean(item.prediction?.review_recommended)
                const isMismatch =
                  item.prediction !== null &&
                  item.sourceBinary !== null &&
                  item.prediction.label !== item.sourceBinary
                const isSelected = activeItem?.key === item.key
                const isHovered = hoveredItem?.key === item.key
                const fill = isReview ? '#eab65d' : effectiveLabel === 'Malicious' ? '#ef6868' : '#4fd1b5'

                return (
                  <g
                    key={item.key}
                    className="svg-clickable"
                    tabIndex={0}
                    role="button"
                    aria-label={`Flow ${item.rowId}: ${effectiveLabel}${item.destinationPort !== null ? ` on port ${item.destinationPort}` : ''}`}
                    onMouseEnter={() => setHoveredKey(item.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => {
                      if (!dragRef.current.moved) handleSelectItem(item)
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        handleSelectItem(item)
                      }
                    }}
                  >
                    {isSelected && (
                      <circle cx={x} cy={y} r="12" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.85" />
                    )}
                    {isMismatch && (
                      <circle
                        cx={x}
                        cy={y}
                        r="8.5"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.3"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected || isHovered ? 6.5 : 5}
                      fill={fill}
                      stroke="#0e1b24"
                      strokeWidth="1.2"
                      opacity={isSelected || isHovered ? 1 : 0.86}
                    />
                  </g>
                )
              })}
            </g>

            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" className="svg-kicker">
              {xAxis.toUpperCase()} {logScale ? '(LOG1P SCALE)' : '(LINEAR)'}
            </text>
            <text
              x="16"
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 16 ${padT + plotH / 2})`}
              className="svg-kicker"
            >
              {yAxis.toUpperCase()}
            </text>

            <g transform={`translate(${padL + 10}, ${padT + 12})`}>
              <rect x="0" y="-10" width="352" height="22" rx="5" fill="rgba(14, 27, 36, 0.86)" stroke="#2b4953" />
              <circle cx="12" cy="1" r="4" fill="#4fd1b5" />
              <text x="20" y="4" className="svg-muted-mono">
                Normal
              </text>
              <circle cx="76" cy="1" r="4" fill="#ef6868" />
              <text x="84" y="4" className="svg-muted-mono">
                Malicious
              </text>
              <circle cx="156" cy="1" r="4" fill="#eab65d" />
              <text x="164" y="4" className="svg-muted-mono">
                Review
              </text>
              <circle cx="222" cy="1" r="4.5" fill="none" stroke="#ffffff" strokeDasharray="2 1" />
              <text x="231" y="4" className="svg-muted-mono">
                Source/Model mismatch
              </text>
            </g>
          </svg>

          <div className="real-viz-readout">
            {hoveredItem ? (
              <span>
                Hover Row {hoveredItem.rowId} · {xAxis}: {formatCompact(hoveredItem.features[xAxis])} · {yAxis}:{' '}
                {formatCompact(hoveredItem.features[yAxis])}
                {hoveredItem.destinationPort !== null ? ` · Port ${hoveredItem.destinationPort}` : ''}
                {hoveredItem.prediction
                  ? ` · ${hoveredItem.prediction.label} (${(hoveredItem.prediction.probabilities.Malicious * 100).toFixed(1)}%)`
                  : ''}
              </span>
            ) : (
              <span>Drag to pan · Scroll wheel or buttons to zoom · Click any flow node to explain</span>
            )}
          </div>
        </div>

        {/* Port-to-Classification Relationship SVG */}
        <div className="real-viz-ports">
          <div className="viz-subhead">
            <span>PORT → CLASSIFICATION BREAKDOWN</span>
            <span className="mono-val">CLICK PORT TO FILTER</span>
          </div>
          {portSummary.length === 0 ? (
            <div className="empty-results">No flows match the active filter.</div>
          ) : (
            <svg
              viewBox={`0 0 380 ${34 + portSummary.length * 36}`}
              className="real-port-svg"
              role="img"
              aria-label="Destination port to classification breakdown"
            >
              <rect x="0" y="0" width="380" height={34 + portSummary.length * 36} rx="10" fill="#13232f" />
              <text x="14" y="21" className="svg-kicker">
                DESTINATION PORT
              </text>
              <text x="366" y="21" textAnchor="end" className="svg-kicker">
                FLOWS
              </text>
              {portSummary.map((row, idx) => {
                const y = 32 + idx * 36
                const maxTotal = Math.max(1, portSummary[0]?.total ?? 1)
                const barTrackW = 200
                const totalW = Math.max(6, (row.total / maxTotal) * barTrackW)
                const normalW = (row.normal / row.total) * totalW
                const reviewW = (row.review / row.total) * totalW
                const malW = Math.max(0, totalW - normalW - reviewW)
                const isSelected = portFilter === row.portKey
                return (
                  <g
                    key={row.portKey}
                    className="svg-clickable"
                    tabIndex={0}
                    role="button"
                    aria-label={`${row.label}: ${row.total} flows (${row.normal} normal, ${row.malicious} malicious, ${row.review} review)`}
                    onClick={() => setPortFilter(current => (current === row.portKey ? 'ALL' : row.portKey))}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setPortFilter(current => (current === row.portKey ? 'ALL' : row.portKey))
                      }
                    }}
                  >
                    <rect
                      x="8"
                      y={y}
                      width="364"
                      height="30"
                      rx="6"
                      fill={isSelected ? 'rgba(79, 209, 181, 0.14)' : 'rgba(255, 255, 255, 0.02)'}
                      stroke={isSelected ? '#4fd1b5' : 'transparent'}
                    />
                    <text x="16" y={y + 19} className="svg-light-bold">
                      {row.label}
                    </text>
                    <rect x="112" y={y + 10} width={barTrackW} height="10" rx="4" fill="#0d1a24" />
                    <rect x="112" y={y + 10} width={normalW} height="10" rx="2" fill="#4fd1b5" />
                    <rect x={112 + normalW} y={y + 10} width={reviewW} height="10" fill="#eab65d" />
                    <rect x={112 + normalW + reviewW} y={y + 10} width={malW} height="10" rx="2" fill="#ef6868" />
                    <text x="366" y={y + 19} textAnchor="end" className="svg-muted-mono">
                      {row.total}
                    </text>
                  </g>
                )
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Selected Node Details & On-Demand Feature Attribution */}
      {activeItem && (
        <div className="real-viz-inspector">
          <div className="viz-inspector-head">
            <div>
              <span className="xai-kicker">
                <Crosshair size={12} /> FLOW NODE {activeItem.rowId}
              </span>
              <h4>
                Source: {activeItem.sourceLabel ?? 'Unlabelled'} ·{' '}
                {activeItem.prediction ? (
                  <>
                    Trained ({modelNames[effectiveModelId]}):{' '}
                    <strong className={activeItem.prediction.label === 'Malicious' ? 'malicious-text' : 'normal-text'}>
                      {activeItem.prediction.label}
                    </strong>{' '}
                    ({(activeItem.prediction.probabilities.Malicious * 100).toFixed(1)}% malicious)
                  </>
                ) : (
                  <span>Train a model to generate prediction</span>
                )}
              </h4>
            </div>
            <div className="viz-inspector-meta">
              <span className="port-pill">
                Dest Port: {activeItem.destinationPort !== null ? activeItem.destinationPort : 'Not present in CSV'}
              </span>
              {activeItem.prediction?.review_recommended && (
                <span className="review-pill">
                  <ShieldAlert size={13} /> Review recommended
                </span>
              )}
              {activeDatasetRecord && onUseInClassify && (
                <button
                  type="button"
                  className="real-secondary"
                  onClick={() => onUseInClassify(activeDatasetRecord)}
                >
                  Open in Classify <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="record-features">
            {FEATURES.map(feature => (
              <div key={feature}>
                <span>{feature}</span>
                <strong>{formatCompact(activeItem.features[feature])}</strong>
              </div>
            ))}
          </div>

          {experiment && (
            <div className="viz-explain-block">
              {!activeExplanation && (
                <button
                  type="button"
                  className="real-secondary"
                  disabled={explainBusyKey === activeCacheKey}
                  onClick={() => fetchExplanation(activeItem)}
                >
                  <Sparkles size={15} />
                  {explainBusyKey === activeCacheKey
                    ? 'Computing individual attribution…'
                    : 'Explain this flow prediction'}
                </button>
              )}
              {explainError && (
                <div className="real-notice error" role="alert">
                  {explainError}
                </div>
              )}
              {activeExplanation && activeItem.prediction && (
                <FeatureAttributionChart
                  explanation={activeExplanation}
                  predictionLabel={activeItem.prediction.label}
                  probMalicious={activeItem.prediction.probabilities.Malicious}
                  title={`FLOW ${activeItem.rowId} ATTRIBUTION · ${modelNames[effectiveModelId].toUpperCase()}`}
                />
              )}
            </div>
          )}
        </div>
      )}

      <div className="xai-method-note viz-honest-note">
        <Activity size={14} />
        <span>
          Endpoint IP addresses and MAC metadata are absent from the 8-feature CSV, so PacketMind renders feature-space and destination-port relationships without inventing network endpoints.
        </span>
      </div>
    </div>
  )
}
