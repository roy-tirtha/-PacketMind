import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Database,
  FlaskConical,
  Layers3,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import {
  CLASSIFICATION_COLORS,
  computeFlowFeatures,
  deviceById,
  formatBytes,
  referenceBenchmarkModels,
  simulateFlowClassification,
  type Flow,
  type ReferenceModelSpec,
  type Scenario,
  type TrafficClassification,
} from './data'

/* ==========================================================================
   1. Network Traffic Distribution Visualization (Used in Traffic Explorer)
   ========================================================================== */

export function TrafficDistributionViz({
  flows,
  activeProtocol,
  activeClass,
  onSelectProtocol,
  onSelectClass,
}: {
  flows: Flow[]
  activeProtocol: string
  activeClass: 'All' | TrafficClassification
  onSelectProtocol: (proto: string) => void
  onSelectClass: (cls: 'All' | TrafficClassification) => void
}) {
  const [metric, setMetric] = useState<'flows' | 'bytes'>('flows')

  const protocolStats = useMemo(() => {
    const map = new Map<string, { count: number; bytes: number; color: string; hasMalicious: boolean }>()
    flows.forEach(flow => {
      const cur = map.get(flow.protocol) ?? {
        count: 0,
        bytes: 0,
        color: flow.color,
        hasMalicious: false,
      }
      cur.count += 1
      cur.bytes += flow.bytes
      if (flow.classification === 'Malicious') cur.hasMalicious = true
      map.set(flow.protocol, cur)
    })
    return Array.from(map.entries()).map(([name, info]) => ({ name, ...info }))
  }, [flows])

  const classStats = useMemo(() => {
    const order: TrafficClassification[] = ['Normal', 'Suspicious', 'Malicious']
    return order.map(cls => {
      const matching = flows.filter(f => f.classification === cls)
      return {
        cls,
        count: matching.length,
        bytes: matching.reduce((sum, f) => sum + f.bytes, 0),
        color: CLASSIFICATION_COLORS[cls],
      }
    })
  }, [flows])

  const totalValue = useMemo(
    () =>
      metric === 'flows'
        ? Math.max(1, flows.length)
        : Math.max(1, flows.reduce((sum, f) => sum + f.bytes, 0)),
    [flows, metric],
  )

  // Donut arcs for classification breakdown
  const donutSegments = useMemo(() => {
    const radius = 44
    const circumference = 2 * Math.PI * radius
    let offset = 0
    return classStats
      .filter(item => (metric === 'flows' ? item.count : item.bytes) > 0)
      .map(item => {
        const val = metric === 'flows' ? item.count : item.bytes
        const fraction = val / totalValue
        const length = fraction * circumference
        const segment = {
          ...item,
          fraction,
          dashArray: `${length.toFixed(2)} ${circumference.toFixed(2)}`,
          dashOffset: -offset,
        }
        offset += length
        return segment
      })
  }, [classStats, metric, totalValue])

  return (
    <div className="viz-stack">
      <div className="viz-toolbar-inline">
        <span className="viz-micro-label">METRIC BASIS</span>
        <div className="segmented-toggle" role="group" aria-label="Distribution metric">
          <button
            type="button"
            className={metric === 'flows' ? 'active' : ''}
            onClick={() => setMetric('flows')}
          >
            Flow count
          </button>
          <button
            type="button"
            className={metric === 'bytes' ? 'active' : ''}
            onClick={() => setMetric('bytes')}
          >
            Byte volume
          </button>
        </div>
      </div>

      {/* Interactive SVG Donut + Classification Legend */}
      <div className="donut-card">
        <svg viewBox="0 0 130 130" className="donut-svg" role="img" aria-label="Traffic classification donut">
          <defs>
            <pattern id="maliciousHatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <rect width="6" height="6" fill="#ef6868" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#8b2020" strokeWidth="2" />
            </pattern>
          </defs>
          <circle cx="65" cy="65" r="44" fill="none" stroke="#e4ece6" strokeWidth="14" />
          {donutSegments.map(seg => {
            const isSelected = activeClass === seg.cls
            return (
              <circle
                key={seg.cls}
                cx="65"
                cy="65"
                r="44"
                fill="none"
                stroke={seg.cls === 'Malicious' ? 'url(#maliciousHatch)' : seg.color}
                strokeWidth={isSelected ? 17 : 14}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                transform="rotate(-90 65 65)"
                className="donut-arc"
                onClick={() => onSelectClass(activeClass === seg.cls ? 'All' : seg.cls)}
              />
            )
          })}
          <text x="65" y="61" textAnchor="middle" className="donut-center-val">
            {metric === 'flows' ? flows.length : formatBytes(totalValue)}
          </text>
          <text x="65" y="76" textAnchor="middle" className="donut-center-sub">
            {metric === 'flows' ? 'FLOWS' : 'TOTAL'}
          </text>
        </svg>

        <div className="donut-legend">
          {classStats.map(item => {
            const val = metric === 'flows' ? item.count : item.bytes
            const pct = Math.round((val / totalValue) * 100)
            const active = activeClass === item.cls
            return (
              <button
                key={item.cls}
                type="button"
                className={`legend-row ${active ? 'active' : ''}`}
                onClick={() => onSelectClass(active ? 'All' : item.cls)}
              >
                <span className="protocol-dot" style={{ background: item.color }} />
                <span className="legend-name">{item.cls}</span>
                <span className="legend-val">
                  {metric === 'flows' ? `${item.count}` : formatBytes(item.bytes)} ({pct}%)
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Clickable Protocol Distribution Bars */}
      <div className="distribution-list">
        {protocolStats.map(item => {
          const val = metric === 'flows' ? item.count : item.bytes
          const pct = (val / totalValue) * 100
          const isSelected = activeProtocol === item.name
          return (
            <button
              type="button"
              className={`distribution-item interactive-bar ${isSelected ? 'active' : ''}`}
              key={item.name}
              onClick={() => onSelectProtocol(isSelected ? 'All protocols' : item.name)}
            >
              <div>
                <strong>{item.name}</strong>
                <span>
                  {metric === 'flows'
                    ? `${item.count} ${item.count === 1 ? 'flow' : 'flows'}`
                    : formatBytes(item.bytes)}
                </span>
              </div>
              <div className="bar-track">
                <div style={{ width: `${Math.max(4, pct)}%`, background: item.color }} />
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ==========================================================================
   2. Learning Lab (4-Way Synchronized Interactive Pipeline Walkthrough)
   ========================================================================== */

const learningStages = [
  {
    id: 'capture',
    eyebrow: 'STAGE 01 · CAPTURE',
    title: 'Group packets into flows',
    body: 'Instead of scoring individual raw packets in isolation, PacketMind aggregates frames sharing a 5-tuple (Source IP, Destination IP, Protocol, Port, Direction) over a time window.',
    callout: 'Notice how a normal HTTPS download groups dozens of steady frames, whereas a port scan sends rapid half-open SYN probes.',
  },
  {
    id: 'process',
    eyebrow: 'STAGE 02 · DATASET PROCESSING',
    title: 'Clean and split before scaling',
    body: 'Rows are schema-validated, deduplicated, and split into Train, Validation, and Held-out Test partitions BEFORE fitting scalers or encoders so test statistics never leak into training.',
    callout: 'Rule of thumb: fitting a StandardScaler on the full dataset leaks test mean and variance into your model.',
  },
  {
    id: 'features',
    eyebrow: 'STAGE 03 · FEATURE EXTRACTION',
    title: 'Turn flow counters into vectors',
    body: 'Each flow becomes a fixed numeric vector: byte throughput, packet rate, bytes per packet, TCP SYN ratio, and port risk profile.',
    callout: 'Compare an HTTPS session against a DDoS SYN flood below to see how feature magnitudes separate.',
  },
  {
    id: 'train',
    eyebrow: 'STAGE 04 · ML WORKFLOW',
    title: 'Train interpretable & ensemble models',
    body: 'PacketMind evaluates three distinct scikit-learn families on the exact same held-out split: a linear baseline (Logistic Regression), a rule tree (Decision Tree), and a bagged ensemble (Random Forest).',
    callout: 'Comparing simple linear models against trees prevents deploying unnecessary complexity.',
  },
  {
    id: 'evaluate',
    eyebrow: 'STAGE 05 · EVALUATION',
    title: 'Measure errors with confusion matrices',
    body: 'Overall accuracy can mislead on imbalanced traffic. Confusion matrices expose False Positives (benign flows flagged) versus False Negatives (missed threats).',
    callout: 'In intrusion detection, minimizing False Negatives without flooding analysts with False Positives is the central trade-off.',
  },
] as const

export function LearningLabView({ scenario }: { scenario: Scenario }) {
  const [step, setStep] = useState(0)
  const [leakMode, setLeakMode] = useState<'safe' | 'leaky'>('safe')
  const [selectedFlowId, setSelectedFlowId] = useState<string>(scenario.flows[0]?.id ?? '')

  const activeFlow =
    scenario.flows.find(f => f.id === selectedFlowId) ?? scenario.flows[0]
  const extracted = useMemo(() => (activeFlow ? computeFlowFeatures(activeFlow) : null), [activeFlow])
  const current = learningStages[step]

  return (
    <div className="learning-workbench">
      <div className="learning-stage-rail" role="tablist" aria-label="Pipeline learning stages">
        {learningStages.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={step === index}
            className={`stage-pill ${step === index ? 'active' : ''}`}
            onClick={() => setStep(index)}
          >
            <span className="stage-num">{String(index + 1).padStart(2, '0')}</span>
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      <div className="learning-split">
        {/* Interactive Isometric/Schematic SVG Diagram Canvas */}
        <div className="learning-canvas">
          <div className="canvas-header-bar">
            <span>{current.eyebrow}</span>
            <span className="canvas-badge">INTERACTIVE DIAGRAM</span>
          </div>

          {step === 0 && (
            <div className="stage-diagram-wrap">
              <svg viewBox="0 0 640 280" className="diagram-svg" role="img" aria-label="Flow packet aggregation timeline">
                <defs>
                  <pattern id="diagGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#244352" strokeWidth="0.7" />
                  </pattern>
                </defs>
                <rect width="640" height="280" rx="8" fill="#13232f" />
                <rect width="640" height="280" rx="8" fill="url(#diagGrid)" />

                {/* Raw Packet Stream */}
                <text x="28" y="38" className="svg-kicker">RAW PACKET ARRIVALS</text>
                {[0, 1, 2, 3, 4, 5, 6].map(i => (
                  <g key={i} transform={`translate(${42 + i * 36}, ${76 + (i % 2) * 28})`}>
                    <rect x="-12" y="-10" width="24" height="20" rx="4" fill={i % 3 === 0 ? '#ef6868' : '#4fd1b5'} opacity="0.88" />
                    <text x="0" y="4" textAnchor="middle" className="svg-micro-dark">P{i + 1}</text>
                  </g>
                ))}

                {/* Grouping Funnel */}
                <path d="M 305 64 L 372 115 L 372 165 L 305 216 Z" fill="#1d3c4a" stroke="#4fd1b5" strokeWidth="1.5" />
                <text x="338" y="144" textAnchor="middle" className="svg-kicker">5-TUPLE</text>

                {/* Grouped Flow Records */}
                <text x="405" y="38" className="svg-kicker">AGGREGATED FLOWS</text>
                {scenario.flows.slice(0, 3).map((flow, idx) => (
                  <g
                    key={flow.id}
                    transform={`translate(405, ${60 + idx * 62})`}
                    className="svg-clickable"
                    onClick={() => setSelectedFlowId(flow.id)}
                  >
                    <rect
                      width="206"
                      height="48"
                      rx="6"
                      fill={activeFlow?.id === flow.id ? '#244b57' : '#193240'}
                      stroke={flow.color}
                      strokeWidth={activeFlow?.id === flow.id ? 2 : 1}
                    />
                    <circle cx="16" cy="24" r="5" fill={flow.color} />
                    <text x="30" y="20" className="svg-light-bold">{flow.id} · {flow.protocol}</text>
                    <text x="30" y="36" className="svg-muted-mono">{flow.packets} pkts · {formatBytes(flow.bytes)}</text>
                  </g>
                ))}
              </svg>
              {activeFlow && (
                <div className="diagram-footnote">
                  Selected flow <strong>{activeFlow.id}</strong> ({deviceById(activeFlow.from).name} → {deviceById(activeFlow.to).name}): {activeFlow.packets} packets grouped over {activeFlow.duration} s.
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="stage-diagram-wrap">
              <div className="diagram-mode-bar">
                <button
                  type="button"
                  className={leakMode === 'safe' ? 'active' : ''}
                  onClick={() => setLeakMode('safe')}
                >
                  Leakage-safe order
                </button>
                <button
                  type="button"
                  className={`warn ${leakMode === 'leaky' ? 'active' : ''}`}
                  onClick={() => setLeakMode('leaky')}
                >
                  Leaky anti-pattern
                </button>
              </div>
              <svg viewBox="0 0 640 245" className="diagram-svg" role="img" aria-label="Dataset split and scaling order">
                <rect width="640" height="245" rx="8" fill="#13232f" />
                {leakMode === 'safe' ? (
                  <>
                    <g transform="translate(26, 62)">
                      <rect width="128" height="96" rx="8" fill="#1b3746" stroke="#4fd1b5" strokeWidth="1.5" />
                      <text x="64" y="42" textAnchor="middle" className="svg-light-bold">1. Raw + Clean</text>
                      <text x="64" y="62" textAnchor="middle" className="svg-muted-mono">Deduplicate</text>
                    </g>
                    <path d="M 160 110 L 196 110" stroke="#4fd1b5" strokeWidth="2" markerEnd="url(#arrowTeal)" />
                    <g transform="translate(202, 42)">
                      <rect width="150" height="60" rx="7" fill="#1e4449" stroke="#4fd1b5" strokeWidth="1.5" />
                      <text x="75" y="27" textAnchor="middle" className="svg-light-bold">2a. Train Fold (70%)</text>
                      <text x="75" y="45" textAnchor="middle" className="svg-muted-mono">Fit scaler here ONLY</text>
                    </g>
                    <g transform="translate(202, 122)">
                      <rect width="150" height="60" rx="7" fill="#1a3140" stroke="#7ea2ab" strokeDasharray="4 4" />
                      <text x="75" y="27" textAnchor="middle" className="svg-light-bold">2b. Holdout (30%)</text>
                      <text x="75" y="45" textAnchor="middle" className="svg-muted-mono">Locked from fit()</text>
                    </g>
                    <path d="M 358 72 L 418 72" stroke="#4fd1b5" strokeWidth="2" />
                    <path d="M 358 152 L 418 152" stroke="#7ea2ab" strokeWidth="1.5" strokeDasharray="4 4" />
                    <g transform="translate(424, 42)">
                      <rect width="186" height="140" rx="8" fill="#1a3b43" stroke="#4fd1b5" strokeWidth="1.8" />
                      <text x="93" y="46" textAnchor="middle" className="svg-light-bold">3. Valid Evaluation</text>
                      <text x="93" y="72" textAnchor="middle" className="svg-muted-mono">transform(test) uses</text>
                      <text x="93" y="90" textAnchor="middle" className="svg-muted-mono">train mean &amp; std</text>
                      <text x="93" y="118" textAnchor="middle" className="svg-teal-bold">ZERO DATA LEAKAGE</text>
                    </g>
                  </>
                ) : (
                  <>
                    <g transform="translate(22, 62)">
                      <rect width="160" height="96" rx="8" fill="#3a2328" stroke="#ef6868" strokeWidth="1.5" />
                      <text x="80" y="42" textAnchor="middle" className="svg-light-bold">1. Fit on ALL rows</text>
                      <text x="80" y="62" textAnchor="middle" className="svg-muted-mono">Leaks test stats!</text>
                    </g>
                    <path d="M 188 110 L 222 110" stroke="#ef6868" strokeWidth="2" />
                    <g transform="translate(228, 62)">
                      <rect width="164" height="96" rx="8" fill="#3a2328" stroke="#ef6868" strokeWidth="1.5" />
                      <text x="82" y="42" textAnchor="middle" className="svg-light-bold">2. Split afterward</text>
                      <text x="82" y="62" textAnchor="middle" className="svg-muted-mono">Holdout already seen</text>
                    </g>
                    <path d="M 398 110 L 434 110" stroke="#ef6868" strokeWidth="2" />
                    <g transform="translate(440, 62)">
                      <rect width="174" height="96" rx="8" fill="#46252b" stroke="#ef6868" strokeWidth="2" />
                      <text x="87" y="42" textAnchor="middle" className="svg-alert-bold">Inflated Metrics</text>
                      <text x="87" y="62" textAnchor="middle" className="svg-muted-mono">Fails on unseen traffic</text>
                    </g>
                  </>
                )}
              </svg>
            </div>
          )}

          {step === 2 && extracted && activeFlow && (
            <div className="stage-diagram-wrap">
              <div className="diagram-mode-bar">
                {scenario.flows.slice(0, 4).map(flow => (
                  <button
                    key={flow.id}
                    type="button"
                    className={activeFlow.id === flow.id ? 'active' : ''}
                    onClick={() => setSelectedFlowId(flow.id)}
                  >
                    {flow.id} ({flow.protocol})
                  </button>
                ))}
              </div>
              <svg viewBox="0 0 640 245" className="diagram-svg" role="img" aria-label="Extracted flow feature bars">
                <rect width="640" height="245" rx="8" fill="#13232f" />
                {[
                  { label: 'byte_rate', value: extracted.normalized.byteRate, raw: `${formatBytes(Math.round(extracted.byteRate))}/s` },
                  { label: 'packet_rate', value: extracted.normalized.packetRate, raw: `${extracted.packetRate.toFixed(1)} pkt/s` },
                  { label: 'bytes_per_pkt', value: extracted.normalized.bytesPerPacket, raw: `${Math.round(extracted.bytesPerPacket)} B` },
                  { label: 'syn_ratio', value: extracted.normalized.synRatio, raw: `${Math.round(extracted.synRatio * 100)}%` },
                  { label: 'port_risk', value: extracted.normalized.portRisk, raw: `:${activeFlow.port}` },
                ].map((bar, idx) => (
                  <g key={bar.label} transform={`translate(28, ${32 + idx * 42})`}>
                    <text x="0" y="16" className="svg-muted-mono">{bar.label}</text>
                    <rect x="135" y="4" width="355" height="16" rx="8" fill="#1d3544" />
                    <rect
                      x="135"
                      y="4"
                      width={Math.max(10, bar.value * 355)}
                      height="16"
                      rx="8"
                      fill={activeFlow.classification === 'Malicious' && bar.value > 0.65 ? '#ef6868' : '#4fd1b5'}
                    />
                    <text x="506" y="16" className="svg-light-bold">{bar.raw}</text>
                  </g>
                ))}
              </svg>
            </div>
          )}

          {step === 3 && (
            <div className="stage-diagram-wrap">
              <svg viewBox="0 0 640 265" className="diagram-svg" role="img" aria-label="Three model family geometries">
                <rect width="640" height="265" rx="8" fill="#13232f" />
                {[
                  { x: 24, title: 'Logistic Regression', sub: 'Linear boundary', type: 'linear' },
                  { x: 228, title: 'Decision Tree', sub: 'Axis splits', type: 'tree' },
                  { x: 432, title: 'Random Forest', sub: 'Ensemble vote', type: 'forest' },
                ].map(card => (
                  <g key={card.title} transform={`translate(${card.x}, 24)`}>
                    <rect width="184" height="214" rx="8" fill="#19303e" stroke="#355a68" />
                    <text x="92" y="30" textAnchor="middle" className="svg-light-bold">{card.title}</text>
                    <text x="92" y="48" textAnchor="middle" className="svg-muted-mono">{card.sub}</text>
                    {card.type === 'linear' && (
                      <g transform="translate(22, 68)">
                        <rect width="140" height="120" rx="4" fill="#12232d" />
                        <line x1="16" y1="104" x2="124" y2="18" stroke="#4fd1b5" strokeWidth="2.5" />
                        <circle cx="38" cy="36" r="5" fill="#4fd1b5" />
                        <circle cx="52" cy="54" r="5" fill="#4fd1b5" />
                        <circle cx="105" cy="86" r="5" fill="#ef6868" />
                        <circle cx="92" cy="96" r="5" fill="#ef6868" />
                      </g>
                    )}
                    {card.type === 'tree' && (
                      <g transform="translate(22, 68)">
                        <rect width="140" height="120" rx="4" fill="#12232d" />
                        <line x1="70" y1="22" x2="38" y2="62" stroke="#eab65d" strokeWidth="1.8" />
                        <line x1="70" y1="22" x2="102" y2="62" stroke="#eab65d" strokeWidth="1.8" />
                        <line x1="102" y1="62" x2="84" y2="96" stroke="#eab65d" strokeWidth="1.5" />
                        <line x1="102" y1="62" x2="120" y2="96" stroke="#eab65d" strokeWidth="1.5" />
                        <circle cx="70" cy="22" r="9" fill="#234857" stroke="#eab65d" />
                        <circle cx="38" cy="62" r="8" fill="#4fd1b5" />
                        <circle cx="102" cy="62" r="8" fill="#234857" stroke="#eab65d" />
                        <circle cx="84" cy="96" r="7" fill="#4fd1b5" />
                        <circle cx="120" cy="96" r="7" fill="#ef6868" />
                      </g>
                    )}
                    {card.type === 'forest' && (
                      <g transform="translate(22, 68)">
                        <rect width="140" height="120" rx="4" fill="#12232d" />
                        {[28, 70, 112].map((cx, idx) => (
                          <g key={cx}>
                            <rect x={cx - 16} y="18" width="32" height="32" rx="5" fill="#234857" stroke="#9b8df2" />
                            <line x1={cx} y1="50" x2="70" y2="86" stroke="#9b8df2" strokeWidth="1.5" />
                            <text x={cx} y="38" textAnchor="middle" className="svg-muted-mono">T{idx + 1}</text>
                          </g>
                        ))}
                        <rect x="34" y="84" width="72" height="24" rx="5" fill="#234d4a" stroke="#4fd1b5" />
                        <text x="70" y="100" textAnchor="middle" className="svg-light-bold">Vote</text>
                      </g>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          )}

          {step === 4 && (
            <div className="stage-diagram-wrap">
              <svg viewBox="0 0 640 265" className="diagram-svg" role="img" aria-label="Confusion matrix error breakdown">
                <rect width="640" height="265" rx="8" fill="#13232f" />
                <text x="320" y="28" textAnchor="middle" className="svg-kicker">HELD-OUT EVALUATION QUADRANTS</text>
                {[
                  { x: 110, y: 52, code: 'TN', title: 'True Negative', desc: 'Benign flow cleared', color: '#4fd1b5' },
                  { x: 335, y: 52, code: 'FP', title: 'False Positive', desc: 'Benign flow alerted', color: '#eab65d' },
                  { x: 110, y: 152, code: 'FN', title: 'False Negative', desc: 'Threat missed!', color: '#ef6868' },
                  { x: 335, y: 152, code: 'TP', title: 'True Positive', desc: 'Threat caught', color: '#4fd1b5' },
                ].map(cell => (
                  <g key={cell.code} transform={`translate(${cell.x}, ${cell.y})`}>
                    <rect width="196" height="82" rx="8" fill="#1a3240" stroke={cell.color} strokeWidth="1.6" />
                    <text x="18" y="34" className="svg-light-bold" fill={cell.color}>{cell.code} · {cell.title}</text>
                    <text x="18" y="58" className="svg-muted-mono">{cell.desc}</text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>

        {/* Synchronized Narrative & Step Controls */}
        <div className="learning-narrative-card">
          <div className="narrative-step-meta">
            <span>STEP {step + 1} / {learningStages.length}</span>
            <span>{current.eyebrow}</span>
          </div>
          <h2>{current.title}</h2>
          <p>{current.body}</p>
          <div className="narrative-callout">
            <BrainCircuit size={16} />
            <span>{current.callout}</span>
          </div>
          <div className="learning-controls">
            <button
              type="button"
              onClick={() => setStep(value => Math.max(0, value - 1))}
              disabled={step === 0}
            >
              Previous
            </button>
            <span>{step + 1} / {learningStages.length}</span>
            <button
              type="button"
              onClick={() => setStep(value => Math.min(learningStages.length - 1, value + 1))}
              disabled={step === learningStages.length - 1}
            >
              Next step <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   3. Classify Traffic Interactive Simulator (#classify)
   ========================================================================== */

export function ClassifySandboxView({ scenario }: { scenario: Scenario }) {
  const [bytes, setBytes] = useState(14400)
  const [duration, setDuration] = useState(0.18)
  const [packets, setPackets] = useState(180)
  const [port, setPort] = useState(443)
  const [synRatio, setSynRatio] = useState(0.92)

  const loadPreset = (flow: Flow) => {
    setBytes(flow.bytes)
    setDuration(flow.duration)
    setPackets(flow.packets)
    setPort(flow.port)
    setSynRatio(flow.synRatio)
  }

  const prediction = useMemo(
    () => simulateFlowClassification({ bytes, duration, packets, port, synRatio }),
    [bytes, duration, packets, port, synRatio],
  )

  return (
    <div className="sandbox-grid">
      <div className="panel">
        <div className="panel-title">
          <span>FLOW FEATURE INPUTS</span>
          <span>SIMULATOR</span>
        </div>
        <div className="preset-strip">
          <span className="viz-micro-label">LOAD SCENARIO FLOW:</span>
          {scenario.flows.slice(0, 4).map(flow => (
            <button
              key={flow.id}
              type="button"
              className="preset-chip"
              onClick={() => loadPreset(flow)}
            >
              <span className="protocol-dot" style={{ background: flow.color }} />
              {flow.id} · {flow.protocol}
            </button>
          ))}
        </div>

        <div className="slider-form">
          <label>
            <span><span>Transfer size</span><strong>{formatBytes(bytes)}</strong></span>
            <input type="range" min="200" max="80000" step="200" value={bytes} onChange={e => setBytes(Number(e.target.value))} />
          </label>
          <label>
            <span><span>Flow duration</span><strong>{duration.toFixed(2)} s</strong></span>
            <input type="range" min="0.04" max="6" step="0.04" value={duration} onChange={e => setDuration(Number(e.target.value))} />
          </label>
          <label>
            <span><span>Packet count</span><strong>{packets} pkts</strong></span>
            <input type="range" min="2" max="260" step="2" value={packets} onChange={e => setPackets(Number(e.target.value))} />
          </label>
          <label>
            <span><span>TCP SYN ratio</span><strong>{Math.round(synRatio * 100)}%</strong></span>
            <input type="range" min="0" max="1" step="0.02" value={synRatio} onChange={e => setSynRatio(Number(e.target.value))} />
          </label>
          <label>
            <span><span>Destination port</span><strong>:{port}</strong></span>
            <select name="sandbox-destination-port" value={port} onChange={e => setPort(Number(e.target.value))}>
              <option value={443}>443 (HTTPS)</option>
              <option value={80}>80 (HTTP)</option>
              <option value={53}>53 (DNS)</option>
              <option value={1883}>1883 (MQTT)</option>
              <option value={22}>22 (SSH)</option>
              <option value={8443}>8443 (Alt TLS)</option>
              <option value={8080}>8080 (Probe / Proxy)</option>
            </select>
          </label>
        </div>
      </div>

      <div className="panel">
        <div className="panel-title">
          <span>SIMULATED SCORE &amp; FEATURE CONTRIBUTION</span>
          <span>NOT A TRAINED MODEL</span>
        </div>
        <div className="classify-result-body">
          <div className={`verdict-banner verdict-${prediction.label.toLowerCase()}`}>
            <div>
              <span className="viz-micro-label">SIMULATED CLASSIFICATION</span>
              <h3>{prediction.label}</h3>
            </div>
            <div className="verdict-score">
              <strong>{Math.round(prediction.anomalyScore * 100)}%</strong>
              <span>ANOMALY SCORE</span>
            </div>
          </div>

          <svg viewBox="0 0 460 190" className="diagram-svg" role="img" aria-label="Feature contribution weights">
            <rect width="460" height="190" rx="8" fill="#13232f" />
            {prediction.contributions.map((item, idx) => (
              <g key={item.feature} transform={`translate(18, ${24 + idx * 42})`}>
                <text x="0" y="15" className="svg-light-bold">{item.feature}</text>
                <rect x="165" y="4" width="210" height="14" rx="7" fill="#1c3543" />
                <rect
                  x="165"
                  y="4"
                  width={Math.max(8, Math.min(210, (item.weight / 0.45) * 210))}
                  height="14"
                  rx="7"
                  fill={item.weight > 0.2 ? '#ef6868' : item.weight > 0.1 ? '#eab65d' : '#4fd1b5'}
                />
                <text x="386" y="15" className="svg-muted-mono">{item.valueLabel}</text>
              </g>
            ))}
          </svg>

          <p className="sandbox-disclaimer">
            <SlidersHorizontal size={14} /> Deterministic educational scoring preview. Use the trained model panel above for real inference.
          </p>
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   4. Training Lab Pipeline & Dataset Processing Visualizer (#training)
   ========================================================================== */

const pipelineNodes = [
  { id: 'ingest', label: 'Schema check', detail: 'Validates required numeric columns, port ranges (0–65535), and drops malformed rows.' },
  { id: 'dedup', label: 'Deduplicate', detail: 'Removes exact duplicate flow signatures prior to splitting so holdout samples remain unique.' },
  { id: 'split', label: 'Stratified split', detail: 'Partitions Normal vs. Malicious classes proportionally before any scaling or encoding.' },
  { id: 'prep', label: 'Fit scaler', detail: 'Fits StandardScaler / OneHotEncoder strictly on the Train partition.' },
  { id: 'fit', label: 'Model fit', detail: 'Trains Logistic Regression, Decision Tree, and Random Forest with fixed random seeds.' },
  { id: 'eval', label: 'Holdout eval', detail: 'Scores untouched Validation/Test folds and logs confusion matrices & provenance.' },
]

export function TrainingLabView() {
  const [totalRows, setTotalRows] = useState(20000)
  const [trainPct, setTrainPct] = useState(70)
  const [maliciousShare, setMaliciousShare] = useState(24)
  const [activeNode, setActiveNode] = useState('split')

  const valPct = Math.round((100 - trainPct) / 2)
  const testPct = 100 - trainPct - valPct
  const trainRows = Math.round((totalRows * trainPct) / 100)
  const valRows = Math.round((totalRows * valPct) / 100)
  const testRows = totalRows - trainRows - valRows
  const selectedStage = pipelineNodes.find(n => n.id === activeNode) ?? pipelineNodes[0]

  return (
    <div className="training-stack">
      <div className="panel">
        <div className="panel-title">
          <span>DATASET SPLIT &amp; LEAKAGE-GUARD SIMULATOR</span>
          <span>ILLUSTRATIVE PIPELINE</span>
        </div>
        <div className="training-controls-row">
          <label>
            <span>Dataset rows: <strong>{totalRows.toLocaleString()}</strong></span>
            <input type="range" min="5000" max="50000" step="5000" value={totalRows} onChange={e => setTotalRows(Number(e.target.value))} />
          </label>
          <label>
            <span>Train split: <strong>{trainPct}% / {valPct}% / {testPct}%</strong></span>
            <input type="range" min="60" max="80" step="5" value={trainPct} onChange={e => setTrainPct(Number(e.target.value))} />
          </label>
          <label>
            <span>Malicious share: <strong>{maliciousShare}%</strong></span>
            <input type="range" min="5" max="45" step="1" value={maliciousShare} onChange={e => setMaliciousShare(Number(e.target.value))} />
          </label>
        </div>

        {/* Interactive Pipeline DAG SVG */}
        <div className="pipeline-dag-wrap">
          <svg viewBox="0 0 880 185" className="diagram-svg" role="img" aria-label="ML training pipeline architecture">
            <rect width="880" height="185" rx="8" fill="#13232f" />
            {pipelineNodes.map((node, idx) => {
              const x = 20 + idx * 143
              const isSelected = activeNode === node.id
              return (
                <g
                  key={node.id}
                  className="svg-clickable"
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect pipeline stage ${node.label}`}
                  onClick={() => setActiveNode(node.id)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setActiveNode(node.id)
                    }
                  }}
                >
                  {idx < pipelineNodes.length - 1 && (
                    <line x1={x + 124} y1="74" x2={x + 143} y2="74" stroke="#4fd1b5" strokeWidth="2" />
                  )}
                  <rect
                    x={x}
                    y="38"
                    width="124"
                    height="72"
                    rx="8"
                    fill={isSelected ? '#234a54' : '#19313e'}
                    stroke={isSelected ? '#7de0cd' : '#3a5d6a'}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                  <text x={x + 14} y="62" className="svg-teal-bold">0{idx + 1}</text>
                  <text x={x + 14} y="86" className="svg-light-bold">{node.label}</text>
                </g>
              )
            })}
            <text x="20" y="152" className="svg-muted-mono">
              TRAIN: {trainRows.toLocaleString()} rows ({maliciousShare}% threat) · VAL: {valRows.toLocaleString()} · TEST: {testRows.toLocaleString()}
            </text>
          </svg>
        </div>

        {/* Stratified Split Bar */}
        <div className="split-visual-bar" aria-label="Partition proportions">
          <div className="split-seg train" style={{ width: `${trainPct}%` }}>
            Train {trainPct}% ({trainRows.toLocaleString()})
          </div>
          <div className="split-seg val" style={{ width: `${valPct}%` }}>
            Val {valPct}%
          </div>
          <div className="split-seg test" style={{ width: `${testPct}%` }}>
            Test {testPct}%
          </div>
        </div>

        <div className="stage-inspector-strip">
          <Database size={16} />
          <div>
            <strong>{selectedStage.label}</strong>
            <p>{selectedStage.detail}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   5. Model Comparison & Interactive Confusion Matrix (#compare)
   ========================================================================== */

type MatrixCellKey = 'TN' | 'FP' | 'FN' | 'TP'

export function ModelComparisonView() {
  const [selectedModelId, setSelectedModelId] = useState<ReferenceModelSpec['id']>('rforest')
  const [selectedCell, setSelectedCell] = useState<MatrixCellKey>('TP')

  const model =
    referenceBenchmarkModels.find(m => m.id === selectedModelId) ?? referenceBenchmarkModels[2]

  const [[tn, fp], [fn, tp]] = model.confusionMatrix
  const total = tn + fp + fn + tp

  const cellExplanations: Record<MatrixCellKey, { title: string; count: number; detail: string; tone: string }> = {
    TN: {
      title: 'True Negative (Actual Normal → Predicted Normal)',
      count: tn,
      detail: 'Benign flows correctly allowed without raising analyst false alarms.',
      tone: 'good',
    },
    FP: {
      title: 'False Positive (Actual Normal → Predicted Malicious)',
      count: fp,
      detail: 'Benign activity mistakenly flagged as suspicious/malicious (alert fatigue risk).',
      tone: 'warn',
    },
    FN: {
      title: 'False Negative (Actual Malicious → Predicted Normal)',
      count: fn,
      detail: 'Actual attack flows missed by the detector (highest security risk).',
      tone: 'bad',
    },
    TP: {
      title: 'True Positive (Actual Malicious → Predicted Malicious)',
      count: tp,
      detail: 'Malicious flows accurately detected on held-out evaluation records.',
      tone: 'good',
    },
  }

  const activeCellInfo = cellExplanations[selectedCell]

  return (
    <div className="compare-grid">
      {/* Grouped Metric SVG Chart */}
      <div className="panel">
        <div className="panel-title">
          <span>SYNTHETIC REFERENCE METRIC COMPARISON</span>
          <span>NOT MEASURED</span>
        </div>
        <div className="model-selector-pills">
          {referenceBenchmarkModels.map(item => (
            <button
              key={item.id}
              type="button"
              className={selectedModelId === item.id ? 'active' : ''}
              onClick={() => setSelectedModelId(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div className="chart-pad">
          <svg viewBox="0 0 560 250" className="diagram-svg" role="img" aria-label="Reference model metric comparison chart">
            <rect width="560" height="250" rx="8" fill="#13232f" />
            {[0.5, 0.7, 0.85, 1.0].map(tick => {
              const y = 200 - (tick - 0.4) * 260
              return (
                <g key={tick}>
                  <line x1="56" y1={y} x2="532" y2={y} stroke="#243f4e" strokeDasharray="3 4" />
                  <text x="46" y={y + 4} textAnchor="end" className="svg-muted-mono">
                    {Math.round(tick * 100)}%
                  </text>
                </g>
              )
            })}

            {(['accuracy', 'precision', 'recall', 'f1'] as const).map((metricKey, groupIdx) => {
              const gx = 78 + groupIdx * 116
              return (
                <g key={metricKey}>
                  {referenceBenchmarkModels.map((m, mIdx) => {
                    const val = m[metricKey]
                    const barHeight = Math.max(8, (val - 0.4) * 260)
                    const y = 200 - barHeight
                    const x = gx + mIdx * 24
                    const isFocused = m.id === selectedModelId
                    const fill = mIdx === 0 ? '#64b6d6' : mIdx === 1 ? '#eab65d' : '#4fd1b5'
                    return (
                      <rect
                        key={m.id}
                        x={x}
                        y={y}
                        width="18"
                        height={barHeight}
                        rx="3"
                        fill={fill}
                        opacity={isFocused ? 1 : 0.36}
                        className="svg-clickable"
                        onClick={() => setSelectedModelId(m.id)}
                      />
                    )
                  })}
                  <text x={gx + 32} y="228" textAnchor="middle" className="svg-kicker">
                    {metricKey.toUpperCase()}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        <div className="model-notes-footer">
          <strong>{model.name}</strong> ({model.family}) · {model.strengths} Trade-off: {model.tradeoff}
        </div>
      </div>

      {/* Interactive Confusion Matrix */}
      <div className="panel">
        <div className="panel-title">
          <span>CONFUSION MATRIX INSPECTOR ({model.name.toUpperCase()})</span>
          <span>{total} SYNTHETIC SAMPLES</span>
        </div>
        <div className="chart-pad">
          <svg viewBox="0 0 380 270" className="diagram-svg" role="img" aria-label={`Confusion matrix for ${model.name}`}>
            <defs>
              <pattern id="cellHatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                <rect width="8" height="8" fill="#1e3c47" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#4fd1b5" strokeOpacity="0.22" strokeWidth="2" />
              </pattern>
            </defs>
            <rect width="380" height="270" rx="8" fill="#13232f" />
            <text x="225" y="26" textAnchor="middle" className="svg-kicker">PREDICTED LABEL</text>
            <text x="155" y="48" textAnchor="middle" className="svg-muted-mono">Normal</text>
            <text x="295" y="48" textAnchor="middle" className="svg-muted-mono">Malicious</text>
            <text x="28" y="108" textAnchor="middle" className="svg-muted-mono" transform="rotate(-90 28 108)">Actual Normal</text>
            <text x="28" y="206" textAnchor="middle" className="svg-muted-mono" transform="rotate(-90 28 206)">Actual Threat</text>

            {(
              [
                { key: 'TN' as const, x: 90, y: 62, val: tn, color: '#4fd1b5' },
                { key: 'FP' as const, x: 230, y: 62, val: fp, color: '#eab65d' },
                { key: 'FN' as const, x: 90, y: 160, val: fn, color: '#ef6868' },
                { key: 'TP' as const, x: 230, y: 160, val: tp, color: '#4fd1b5' },
              ]
            ).map(cell => {
              const active = selectedCell === cell.key
              return (
                <g
                  key={cell.key}
                  transform={`translate(${cell.x}, ${cell.y})`}
                  className="svg-clickable"
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${cell.key} cell (${cell.val})`}
                  onClick={() => setSelectedCell(cell.key)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedCell(cell.key)
                    }
                  }}
                >
                  <rect
                    width="130"
                    height="88"
                    rx="8"
                    fill={active ? 'url(#cellHatch)' : '#1a3140'}
                    stroke={cell.color}
                    strokeWidth={active ? 2.4 : 1.1}
                  />
                  <text x="14" y="24" className="svg-muted-mono">{cell.key}</text>
                  <text x="65" y="54" textAnchor="middle" className="svg-matrix-num" fill="#ffffff">{cell.val}</text>
                  <text x="65" y="74" textAnchor="middle" className="svg-muted-mono">
                    {((cell.val / total) * 100).toFixed(1)}%
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        <div className={`matrix-cell-detail tone-${activeCellInfo.tone}`}>
          <strong>{activeCellInfo.title}: {activeCellInfo.count}</strong>
          <p>{activeCellInfo.detail}</p>
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   6. Results & Reports Threshold + Provenance Explorer (#reports)
   ========================================================================== */

export function ReportsProvenanceView() {
  const [threshold, setThreshold] = useState(0.5)

  // Deterministic illustrative ROC point derived from threshold slider
  const fpr = Math.max(0.01, Math.min(0.42, (1 - threshold) * 0.36))
  const tpr = Math.max(0.58, Math.min(0.99, 1 - Math.pow(threshold, 2.6) * 0.36))

  const pointX = 60 + fpr * 360
  const pointY = 205 - tpr * 170

  return (
    <div className="compare-grid">
      <div className="panel">
        <div className="panel-title">
          <span>OPERATING THRESHOLD &amp; ROC TRADE-OFF (ILLUSTRATIVE)</span>
          <span>THRESHOLD {threshold.toFixed(2)}</span>
        </div>
        <div className="chart-pad">
          <svg viewBox="0 0 460 240" className="diagram-svg" role="img" aria-label="ROC curve threshold explorer">
            <rect width="460" height="240" rx="8" fill="#13232f" />
            <line x1="60" y1="205" x2="420" y2="35" stroke="#365563" strokeDasharray="4 4" />
            <path
              d="M 60 205 Q 78 65 210 46 T 420 35"
              fill="none"
              stroke="#4fd1b5"
              strokeWidth="2.8"
            />
            <path
              d="M 60 205 Q 112 92 250 62 T 420 35"
              fill="none"
              stroke="#eab65d"
              strokeWidth="1.8"
              opacity="0.7"
            />
            <circle cx={pointX} cy={pointY} r="7" fill="#ef6868" stroke="#ffffff" strokeWidth="2" />
            <text x="240" y="228" textAnchor="middle" className="svg-kicker">FALSE POSITIVE RATE ({(fpr * 100).toFixed(1)}%)</text>
            <text x="24" y="120" textAnchor="middle" className="svg-kicker" transform="rotate(-90 24 120)">TRUE POSITIVE RATE</text>
          </svg>
        </div>
        <div className="threshold-bar">
          <label>
            <span>Decision threshold: <strong>{threshold.toFixed(2)}</strong></span>
            <input type="range" min="0.15" max="0.85" step="0.05" value={threshold} onChange={e => setThreshold(Number(e.target.value))} />
          </label>
          <div className="threshold-readouts">
            <span><CheckCircle2 size={14} /> Detection rate: {(tpr * 100).toFixed(1)}%</span>
            <span><AlertTriangle size={14} /> False alarm rate: {(fpr * 100).toFixed(1)}%</span>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-title">
          <span>EXPERIMENT PROVENANCE MANIFEST</span>
          <span>SCHEMA READY</span>
        </div>
        <div className="provenance-body">
          <p>
            Every completed backend training run will stamp an immutable provenance record linking dataset hash, split parameters, feature transforms, and held-out metrics.
          </p>
          <pre className="provenance-json">
{`{
  "status": "awaiting_backend_training_run",
  "dataset_sha256": null,
  "split_policy": "stratified_train_val_test",
  "leakage_guard": "fit_on_train_only",
  "candidate_models": [
    "LogisticRegression",
    "DecisionTreeClassifier",
    "RandomForestClassifier"
  ],
  "measured_metrics": null
}`}
          </pre>
          <div className="inspector-note">
            <ShieldCheck size={16} />
            <span>No backend model artifact exists yet. Measured figures remain <code>null</code> until real training finishes.</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export { FlaskConical, Layers3, Activity }
