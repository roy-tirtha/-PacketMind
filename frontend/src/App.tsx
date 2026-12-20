import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  CircleHelp,
  Database,
  FlaskConical,
  Github,
  Layers3,
  Menu,
  Network,
  PanelRightClose,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import NetworkScene from './NetworkScene'
import {
  ClassifySandboxView,
  LearningLabView,
  TrafficDistributionViz,
  TrainingLabView,
} from './Visualizations'
import { MeasuredComparisonPanel, RealClassifyPanel, RealDatasetExplorer, RealReportsPanel, RealTrainingPanel } from './RealML'
import {
  computeFlowFeatures,
  deviceById,
  formatBytes,
  scenarios,
  type TrafficClassification,
} from './data'

type Page = 'network' | 'explorer' | 'learn' | 'classify' | 'training' | 'compare' | 'reports'
type Selection = { type: 'device' | 'flow'; id: string } | null

const pages: { id: Page; label: string; icon: typeof Network; group: string }[] = [
  { id: 'network', label: 'Network studio', icon: Network, group: 'EXPLORE' },
  { id: 'explorer', label: 'Traffic explorer', icon: Activity, group: 'EXPLORE' },
  { id: 'learn', label: 'Learning lab', icon: BookOpen, group: 'EXPLORE' },
  { id: 'classify', label: 'Classify traffic', icon: BrainCircuit, group: 'WORKSPACE' },
  { id: 'training', label: 'Training lab', icon: FlaskConical, group: 'WORKSPACE' },
  { id: 'compare', label: 'Model comparison', icon: Layers3, group: 'WORKSPACE' },
  { id: 'reports', label: 'Results & reports', icon: Database, group: 'WORKSPACE' },
]

const getPage = (): Page => {
  if (typeof window === 'undefined') return 'network'
  const route = window.location.hash.slice(1) as Page
  return pages.some(page => page.id === route) ? route : 'network'
}

function Header({ page, setMobileOpen }: { page: Page; setMobileOpen: (open: boolean) => void }) {
  return (
    <header className="topbar">
      <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
        <Menu size={20} />
      </button>
      <div className="breadcrumbs">
        <span>PACKETMIND</span>
        <span className="crumb-slash">/</span>
        <strong>{pages.find(item => item.id === page)?.label}</strong>
      </div>
      <div className="topbar-right">
        <span className="demo-pill">
          <span /> DEMO + DATA LAB
        </span>
        <a
          className="github-link"
          href="https://github.com/roy-tirtha/-PacketMind"
          target="_blank"
          rel="noreferrer"
          aria-label="PacketMind GitHub repository"
        >
          <Github size={18} />
        </a>
      </div>
    </header>
  )
}

function Sidebar({
  page,
  mobileOpen,
  setMobileOpen,
}: {
  page: Page
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
}) {
  return (
    <>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Network size={22} strokeWidth={2.1} />
          </div>
          <div>
            <strong>PacketMind</strong>
            <span>NETWORK INTELLIGENCE LAB</span>
          </div>
          <button className="sidebar-close icon-button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="sidebar-body">
          {['EXPLORE', 'WORKSPACE'].map(group => (
            <div className="nav-group" key={group}>
              <div className="nav-heading">{group}</div>
              {pages
                .filter(item => item.group === group)
                .map(item => {
                  const Icon = item.icon
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`nav-link ${page === item.id ? 'active' : ''}`}
                      aria-current={page === item.id ? 'page' : undefined}
                      onClick={() => setMobileOpen(false)}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      <span>{item.label}</span>
                      {item.group === 'WORKSPACE' && <span className="nav-soon">LAB</span>}
                    </a>
                  )
                })}
            </div>
          ))}
        </div>
        <div className="sidebar-footer">
          <div className="version-label">
            <span className="version-dot" /> 3D + ML LAB v0.3
          </div>
          <p>Scientific visualization for traffic flows and transparent ML pipelines.</p>
        </div>
      </aside>
    </>
  )
}

function SelectionPanel({
  selection,
  scenario,
  select,
  clear,
}: {
  selection: Selection
  scenario: (typeof scenarios)[number]
  select: (next: Selection) => void
  clear: () => void
}) {
  if (!selection) {
    return (
      <div className="inspector-empty">
        <div className="inspector-orbit">
          <Search size={26} />
        </div>
        <h3>Explore the 3D lab</h3>
        <p>Click any hardware node, link, or moving packet in the 3D scene to inspect its live telemetry and ML feature vector.</p>
        <div className="hint-line">
          <span className="hint-cursor">↗</span> Drag to orbit · Scroll to zoom
        </div>
      </div>
    )
  }

  if (selection.type === 'device') {
    const device = deviceById(selection.id)
    const connected = scenario.flows.filter(flow => flow.from === device.id || flow.to === device.id)
    return (
      <div className="inspector-content">
        <div className="inspector-heading">
          <span>HARDWARE INSPECTOR</span>
          <button aria-label="Close inspector" onClick={clear}>
            <PanelRightClose size={17} />
          </button>
        </div>
        <div className="inspector-symbol">
          <Network size={26} />
        </div>
        <h3>{device.name}</h3>
        <p>{device.detail}</p>
        <div className="fact-list">
          <div>
            <span>ROLE</span>
            <strong>{device.role}</strong>
          </div>
          <div>
            <span>SAMPLE IP</span>
            <strong className="mono-val">{device.address}</strong>
          </div>
          <div>
            <span>MAC</span>
            <strong className="mono-val">{device.mac}</strong>
          </div>
          <div>
            <span>ACTIVE FLOWS</span>
            <strong>{connected.length}</strong>
          </div>
        </div>
        <div className="inspector-subtitle">CONNECTED FLOWS (CLICK TO INSPECT)</div>
        <div className="connected-flow-list">
          {connected.map(flow => (
            <button
              type="button"
              className="connected-flow"
              key={flow.id}
              onClick={() => select({ type: 'flow', id: flow.id })}
            >
              <span className="flow-indicator" style={{ background: flow.color }} />
              <span>
                {flow.id} · {flow.protocol} · {deviceById(flow.from === device.id ? flow.to : flow.from).name}
              </span>
              <span className={`mini-class-tag class-${flow.classification.toLowerCase()}`}>{flow.classification}</span>
              <ArrowDownRight size={14} />
            </button>
          ))}
        </div>
      </div>
    )
  }

  const flow = scenario.flows.find(item => item.id === selection.id)
  if (!flow) return null
  const features = computeFlowFeatures(flow)

  return (
    <div className="inspector-content">
      <div className="inspector-heading">
        <span>PACKET INSPECTOR</span>
        <button aria-label="Close inspector" onClick={clear}>
          <PanelRightClose size={17} />
        </button>
      </div>
      <div className="inspector-symbol packet-symbol" style={{ color: flow.color }}>
        {flow.classification === 'Malicious' ? <ShieldAlert size={26} /> : <Activity size={26} />}
      </div>
      <h3>
        {flow.protocol} flow <span className="flow-id">{flow.id}</span>
      </h3>
      <p>{flow.summary}</p>
      <div className="flow-path">
        <span>{deviceById(flow.from).name}</span>
        <ArrowRight size={16} />
        <span>{deviceById(flow.to).name}</span>
      </div>
      <div className="fact-list">
        <div>
          <span>DEMO STATE</span>
          <strong className={`class-text-${flow.classification.toLowerCase()}`}>{flow.classification}</strong>
        </div>
        <div>
          <span>PORT / FLAGS</span>
          <strong className="mono-val">
            :{flow.port} · {flow.flags}
          </strong>
        </div>
        <div>
          <span>TRANSFERRED</span>
          <strong className="mono-val">
            {formatBytes(flow.bytes)} ({flow.packets} pkts)
          </strong>
        </div>
        <div>
          <span>DURATION</span>
          <strong className="mono-val">{flow.duration} s</strong>
        </div>
        <div>
          <span>THROUGHPUT</span>
          <strong className="mono-val">
            {formatBytes(Math.round(features.byteRate))}/s · {features.packetRate.toFixed(1)} pkt/s
          </strong>
        </div>
      </div>
      <div className="inspector-note">
        <CircleHelp size={16} />
        <span>Demo scenario label ({flow.category}), not a trained ML verdict. Suspicious means review/uncertainty here. These flows lack the directional counters required by the trained model.</span>
      </div>
      <a className="inspector-ml-link" href="#classify">Classify a real dataset flow <ArrowRight size={15} /></a>
    </div>
  )
}

function NetworkPage({
  scenario,
  setScenario,
}: {
  scenario: (typeof scenarios)[number]
  setScenario: (id: string) => void
}) {
  const [selection, setSelection] = useState<Selection>(null)
  const selected =
    selection?.type === 'flow' && !scenario.flows.some(flow => flow.id === selection.id) ? null : selection

  return (
    <div className="page-content network-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> INTERACTIVE 3D LAB / 01
          </div>
          <h1>
            See the network <em>think.</em>
          </h1>
          <p>
            Orbit around physical hardware nodes, trace normal and malicious packet bursts in 3D, and inspect extracted flow features.
          </p>
        </div>
        <div className="head-annotation">
          <span>01 / ORBIT &amp; ZOOM</span>
          <span>02 / INSPECT FLOWS</span>
          <span>03 / ISOLATE THREATS</span>
        </div>
      </div>

      <div className="workbench">
        <div className="workbench-main">
          <div className="workbench-toolbar">
            <div>
              <span className="workbench-kicker">3D HARDWARE TOPOLOGY</span>
              <h2>
                Traffic in motion <span className="demo-tag">DEMO DATA</span>
              </h2>
            </div>
            <label className="scenario-picker">
              SCENARIO
              <span>
                <select
                  value={scenario.id}
                  onChange={event => {
                    setScenario(event.target.value)
                    setSelection(null)
                  }}
                  aria-label="Traffic scenario"
                >
                  {scenarios.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.label} {item.mode === 'malicious' ? '(!)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </span>
            </label>
          </div>

          <NetworkScene
            scenario={scenario}
            selectedId={selected?.id ?? null}
            selectedType={selected?.type ?? null}
            onSelect={(type, id) => setSelection({ type, id })}
          />

          <div className="scene-caption">
            <span className="caption-number">FIG 01 —</span>
            <span>{scenario.description}</span>
            <span className="caption-instruction">DRAG TO ROTATE · SCROLL TO ZOOM · CLICK NODE OR PACKET</span>
          </div>
        </div>

        <aside className="inspector">
          <SelectionPanel
            selection={selected}
            scenario={scenario}
            select={setSelection}
            clear={() => setSelection(null)}
          />
        </aside>
      </div>

      <div className="bottom-strip">
        <div>
          <span className="strip-icon">
            <Activity size={20} />
          </span>
          <div>
            <strong>Interactive scenarios</strong>
            <p>Switch between normal campus traffic and attack bursts.</p>
          </div>
        </div>
        <div>
          <span className="strip-icon amber">
            <ShieldCheck size={20} />
          </span>
          <div>
            <strong>Honest provenance</strong>
            <p>All 3D flows are deterministic demonstration data.</p>
          </div>
        </div>
        <a href="#explorer">
          Open traffic explorer <ArrowRight size={17} />
        </a>
      </div>
    </div>
  )
}

function ExplorerPage({ scenario }: { scenario: (typeof scenarios)[number] }) {
  const [dataMode, setDataMode] = useState<'demo' | 'real'>('demo')
  const [query, setQuery] = useState('')
  const [protocol, setProtocol] = useState('All protocols')
  const [classFilter, setClassFilter] = useState<'All' | TrafficClassification>('All')
  const [sort, setSort] = useState<'id' | 'bytes' | 'rate'>('id')
  const [selected, setSelected] = useState<string | null>(scenario.flows[0]?.id ?? null)

  const flows = useMemo(
    () =>
      scenario.flows
        .filter(
          flow =>
            (protocol === 'All protocols' || flow.protocol === protocol) &&
            (classFilter === 'All' || flow.classification === classFilter) &&
            `${flow.id} ${flow.protocol} ${flow.classification} ${deviceById(flow.from).name} ${deviceById(flow.to).name}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) => {
          if (sort === 'bytes') return b.bytes - a.bytes
          if (sort === 'rate') return b.packets / b.duration - a.packets / a.duration
          return a.id.localeCompare(b.id)
        }),
    [scenario, query, protocol, classFilter, sort],
  )

  const active = flows.find(flow => flow.id === selected) ?? flows[0] ?? null
  const activeFeatures = useMemo(() => (active ? computeFlowFeatures(active) : null), [active])

  if (dataMode === 'real') return <div className="page-content section-page"><div className="eyebrow"><span className="eyebrow-line" /> DATASET RECORDS / 02</div><h1>Traffic <em>explorer.</em></h1><p className="section-intro">Inspect validated flow records from the selected CSV dataset. Source labels are shown separately from trained predictions.</p><div className="data-mode-switch" role="group" aria-label="Traffic data source"><button onClick={() => setDataMode('demo')}>3D demo traffic</button><button className="active" onClick={() => setDataMode('real')}>Actual dataset</button></div><RealDatasetExplorer /></div>

  return (
    <div className="page-content section-page">
      <div className="eyebrow">
        <span className="eyebrow-line" /> DEMONSTRATION DATA / 02
      </div>
      <h1>
        Traffic <em>explorer.</em>
      </h1>
      <p className="section-intro">
        Inspect flow records, filter by traffic classification or protocol, and explore byte-volume versus flow-count distributions.
      </p>
      <div className="data-mode-switch" role="group" aria-label="Traffic data source"><button className="active" onClick={() => setDataMode('demo')}>3D demo traffic</button><button onClick={() => setDataMode('real')}>Actual dataset</button></div>

      <div className="section-banner">
        <Activity size={18} /> {scenario.label} · {scenario.flows.length} illustrative flows
        <a href="#network">
          Change scenario in 3D lab <ArrowRight size={15} />
        </a>
      </div>

      <div className="explorer-grid">
        <div className="panel">
          <div className="panel-title">
            <span>FLOW RECORDS</span>
            <span>{flows.length} SHOWN</span>
          </div>
          <div className="filter-row">
            <label className="search-box">
              <Search size={16} />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search flows, devices, classes"
                aria-label="Search flows"
              />
            </label>
            <select value={protocol} onChange={event => setProtocol(event.target.value)} aria-label="Filter by protocol">
              <option>All protocols</option>
              {['HTTPS', 'HTTP', 'DNS', 'MQTT', 'SSH', 'TCP-SYN'].map(value => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <select
              value={classFilter}
              onChange={event => setClassFilter(event.target.value as 'All' | TrafficClassification)}
              aria-label="Filter by classification"
            >
              <option value="All">All classes</option>
              <option value="Normal">Normal</option>
              <option value="Suspicious">Suspicious</option>
              <option value="Malicious">Malicious</option>
            </select>
            <button
              className="sort-button"
              onClick={() => setSort(value => (value === 'id' ? 'bytes' : value === 'bytes' ? 'rate' : 'id'))}
            >
              Sort: {sort === 'id' ? 'ID' : sort === 'bytes' ? 'Bytes' : 'Pkt/s'}
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>ROUTE</th>
                  <th>PROTOCOL</th>
                  <th>CLASS</th>
                  <th>BYTES</th>
                </tr>
              </thead>
              <tbody>
                {flows.map(flow => (
                  <tr
                    key={flow.id}
                    className={active?.id === flow.id ? 'row-selected' : ''}
                    onClick={() => setSelected(flow.id)}
                  >
                    <td>{flow.id}</td>
                    <td>
                      {deviceById(flow.from).name} → {deviceById(flow.to).name}
                    </td>
                    <td>
                      <span className="protocol-dot" style={{ background: flow.color }} />
                      {flow.protocol}
                    </td>
                    <td>
                      <span className={`table-class-badge class-${flow.classification.toLowerCase()}`}>
                        {flow.classification}
                      </span>
                    </td>
                    <td className="mono-val">{formatBytes(flow.bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {flows.length === 0 && <div className="empty-results">No flows match these filters.</div>}
          </div>
        </div>

        <div className="panel distribution-panel">
          <div className="panel-title">
            <span>TRAFFIC DISTRIBUTION</span>
            <span>CLICK TO FILTER</span>
          </div>

          <TrafficDistributionViz
            flows={scenario.flows}
            activeProtocol={protocol}
            activeClass={classFilter}
            onSelectProtocol={setProtocol}
            onSelectClass={setClassFilter}
          />

          <div className="flow-detail">
            <span>SELECTED FLOW TELEMETRY</span>
            {active && activeFeatures ? (
              <>
                <h3>
                  {active.id} · {active.protocol}
                </h3>
                <p>
                  {deviceById(active.from).name} → {deviceById(active.to).name} (:{active.port})
                </p>
                <p className="mono-val">
                  {formatBytes(active.bytes)} · {active.packets} pkts · {activeFeatures.packetRate.toFixed(1)} pkt/s · SYN {Math.round(active.synRatio * 100)}%
                </p>
              </>
            ) : (
              <p>Select a table row to inspect its derived metrics.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function LearningPage({ scenario }: { scenario: (typeof scenarios)[number] }) {
  return (
    <div className="page-content section-page">
      <div className="eyebrow">
        <span className="eyebrow-line" /> VISUAL LEARNING / 03
      </div>
      <h1>
        From packet to <em>prediction.</em>
      </h1>
      <p className="section-intro">
        Step through PacketMind&apos;s end-to-end machine learning workflow: flow grouping, leakage-safe splitting, feature extraction, training, and evaluation.
      </p>
      <LearningLabView scenario={scenario} />
    </div>
  )
}

function WorkspacePage({ page, scenario }: { page: 'classify' | 'training' | 'compare' | 'reports'; scenario: (typeof scenarios)[number] }) {
  const headings: Record<typeof page, { eyebrow: string; title: string; intro: string }> = {
    classify: {
      eyebrow: 'REAL INFERENCE / FEATURE SANDBOX',
      title: 'Classify a network flow',
      intro: 'Use a trained model to classify real flow features, or explore the separate educational feature sandbox below.',
    },
    training: {
      eyebrow: 'REAL TRAINING / DATASET PROCESSING',
      title: 'Train with traceable data',
      intro: 'Validate a dataset and train Logistic Regression, Decision Tree, and Random Forest on one held-out split.',
    },
    compare: {
      eyebrow: 'MEASURED EVALUATION / BENCHMARK LAB',
      title: 'Compare measured models',
      intro: 'Compare actual held-out results from all three models. No illustrative metrics are presented as measurements.',
    },
    reports: {
      eyebrow: 'PROVENANCE / REPRODUCIBLE RESULTS',
      title: 'Results you can reproduce',
      intro: 'Inspect dataset identity, split details, measured outcomes, limitations, and export a machine-readable report.',
    },
  }

  const meta = headings[page]

  return (
    <div className="page-content section-page">
      <div className="eyebrow">
        <span className="eyebrow-line" /> {meta.eyebrow}
      </div>
      <h1>{meta.title}</h1>
      <p className="section-intro">{meta.intro}</p>
      <div className="section-banner honest-banner">
        <ShieldCheck size={18} /> Trained results are labelled as measured; the 3D scene and educational sandbox remain illustrative.
        <a href="#network">
          Back to 3D lab <ArrowRight size={15} />
        </a>
      </div>

      {page === 'classify' && <><RealClassifyPanel /><div className="educational-divider">ILLUSTRATIVE LEARNING SANDBOX · NOT A TRAINED MODEL</div><ClassifySandboxView scenario={scenario} /></>}
      {page === 'training' && <><RealTrainingPanel /><div className="educational-divider">EDUCATIONAL SPLIT SIMULATOR · NOT THE ACTUAL TRAINING JOB</div><TrainingLabView /></>}
      {page === 'compare' && <MeasuredComparisonPanel />}
      {page === 'reports' && <RealReportsPanel />}
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState<Page>(getPage)
  const [scenarioId, setScenarioId] = useState(scenarios[0].id)
  const [mobileOpen, setMobileOpen] = useState(false)
  const scenario = scenarios.find(item => item.id === scenarioId) ?? scenarios[0]

  useEffect(() => {
    const update = () => setPage(getPage())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  useEffect(() => {
    document.title = `${pages.find(item => item.id === page)?.label} · PacketMind`
  }, [page])

  return (
    <div className="app-layout">
      <Sidebar page={page} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="main-column">
        <Header page={page} setMobileOpen={setMobileOpen} />
        {page === 'network' ? (
          <NetworkPage scenario={scenario} setScenario={setScenarioId} />
        ) : page === 'explorer' ? (
          <ExplorerPage scenario={scenario} />
        ) : page === 'learn' ? (
          <LearningPage scenario={scenario} />
        ) : (
          <WorkspacePage page={page} scenario={scenario} />
        )}
      </div>
    </div>
  )
}
