import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowRight, BookOpen, BrainCircuit, ChevronDown, CircleHelp, Database, FlaskConical, Github, Layers3, Menu, Network, PanelRightClose, Search, ShieldCheck, X } from 'lucide-react'
import NetworkScene from './NetworkScene'
import { deviceById, formatBytes, scenarios } from './data'

type Page = 'network' | 'explorer' | 'learn' | 'classify' | 'training' | 'compare' | 'reports'
type Selection = { type: 'device' | 'flow', id: string } | null

const pages: { id: Page, label: string, icon: typeof Network, group: string }[] = [
  { id: 'network', label: 'Network studio', icon: Network, group: 'EXPLORE' },
  { id: 'explorer', label: 'Traffic explorer', icon: Activity, group: 'EXPLORE' },
  { id: 'learn', label: 'Learning lab', icon: BookOpen, group: 'EXPLORE' },
  { id: 'classify', label: 'Classify traffic', icon: BrainCircuit, group: 'WORKSPACE' },
  { id: 'training', label: 'Training lab', icon: FlaskConical, group: 'WORKSPACE' },
  { id: 'compare', label: 'Model comparison', icon: Layers3, group: 'WORKSPACE' },
  { id: 'reports', label: 'Results & reports', icon: Database, group: 'WORKSPACE' },
]

const planned: Record<'classify' | 'training' | 'compare' | 'reports', { eyebrow: string, title: string, detail: string, steps: string[] }> = {
  classify: { eyebrow: 'NEXT MILESTONE / INFERENCE', title: 'Classify a network flow', detail: 'This workflow will accept validated flow records and return predictions from a model trained in PacketMind. No model is connected yet.', steps: ['Import a labelled dataset', 'Train and evaluate a model', 'Classify validated flows'] },
  training: { eyebrow: 'NEXT MILESTONE / EXPERIMENTS', title: 'Train with traceable data', detail: 'The planned training pipeline will split data before fitting preprocessing, evaluate on held-out samples, and save reproducible artifacts.', steps: ['Validate and deduplicate rows', 'Split before preprocessing', 'Train and evaluate'] },
  compare: { eyebrow: 'NEXT MILESTONE / EVALUATION', title: 'Compare measured models', detail: 'Logistic Regression, Decision Tree, and Random Forest will appear here when experiments have actually run. No illustrative metrics are presented as measurements.', steps: ['Run three model pipelines', 'Compare held-out metrics', 'Inspect confusion matrices'] },
  reports: { eyebrow: 'NEXT MILESTONE / PROVENANCE', title: 'Results you can reproduce', detail: 'Reports will include dataset identity, split configuration, model settings, and measured outcomes after the training pipeline is available.', steps: ['Record experiment details', 'Review classification summaries', 'Download a report'] },
}

const getPage = (): Page => {
  const route = window.location.hash.slice(1) as Page
  return pages.some(page => page.id === route) ? route : 'network'
}

function Header({ page, setMobileOpen }: { page: Page, setMobileOpen: (open: boolean) => void }) {
  return <header className="topbar">
    <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
    <div className="breadcrumbs"><span>PACKETMIND</span><span className="crumb-slash">/</span><strong>{pages.find(item => item.id === page)?.label}</strong></div>
    <div className="topbar-right"><span className="demo-pill"><span /> DEMO ENVIRONMENT</span><a className="github-link" href="https://github.com/roy-tirtha/-PacketMind" target="_blank" rel="noreferrer" aria-label="PacketMind GitHub repository"><Github size={18} /></a></div>
  </header>
}

function Sidebar({ page, mobileOpen, setMobileOpen }: { page: Page, mobileOpen: boolean, setMobileOpen: (open: boolean) => void }) {
  return <>
    {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Network size={24} strokeWidth={2.1} /></div><div><strong>PacketMind</strong><span>NETWORK INTELLIGENCE LAB</span></div><button className="sidebar-close icon-button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button></div>
      <div className="sidebar-body">
        {['EXPLORE', 'WORKSPACE'].map(group => <div className="nav-group" key={group}><div className="nav-heading">{group}</div>{pages.filter(item => item.group === group).map(item => { const Icon = item.icon; return <a key={item.id} href={`#${item.id}`} className={`nav-link ${page === item.id ? 'active' : ''}`} aria-current={page === item.id ? 'page' : undefined} onClick={() => setMobileOpen(false)}><Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.group === 'WORKSPACE' && <span className="nav-soon">SOON</span>}</a> })}</div>)}
      </div>
      <div className="sidebar-footer"><div className="version-label"><span className="version-dot" /> FOUNDATION v0.1</div><p>Made for understanding traffic, one flow at a time.</p></div>
    </aside>
  </>
}

function SelectionPanel({ selection, scenario, clear }: { selection: Selection, scenario: typeof scenarios[number], clear: () => void }) {
  if (!selection) return <div className="inspector-empty"><div className="inspector-orbit"><Search size={28} /></div><h3>Explore the topology</h3><p>Select any device or moving packet to inspect what is happening in this sample network.</p><div className="hint-line"><span className="hint-cursor">↗</span> Click a node or packet</div></div>
  if (selection.type === 'device') {
    const device = deviceById(selection.id)
    const connected = scenario.flows.filter(flow => flow.from === device.id || flow.to === device.id)
    return <div className="inspector-content"><div className="inspector-heading"><span>DEVICE INSPECTOR</span><button aria-label="Close inspector" onClick={clear}><PanelRightClose size={17} /></button></div><div className="inspector-symbol"><Network size={28} /></div><h3>{device.name}</h3><p>{device.detail}</p><div className="fact-list"><div><span>ROLE</span><strong>{device.role}</strong></div><div><span>SAMPLE IP</span><strong>{device.address}</strong></div><div><span>VISIBLE FLOWS</span><strong>{connected.length}</strong></div></div><div className="inspector-subtitle">CONNECTED ACTIVITY</div>{connected.map(flow => <div className="connected-flow" key={flow.id}><span className="flow-indicator" style={{ background: flow.color }} /> <span>{flow.protocol} · {deviceById(flow.from === device.id ? flow.to : flow.from).name}</span><ArrowDownRight size={15} /></div>)}</div>
  }
  const flow = scenario.flows.find(item => item.id === selection.id)
  if (!flow) return null
  return <div className="inspector-content"><div className="inspector-heading"><span>PACKET INSPECTOR</span><button aria-label="Close inspector" onClick={clear}><PanelRightClose size={17} /></button></div><div className="inspector-symbol packet-symbol" style={{ color: flow.color }}><Activity size={28} /></div><h3>{flow.protocol} flow <span className="flow-id">{flow.id}</span></h3><p>Deterministic demonstration record. These fields illustrate a flow; no model has classified it.</p><div className="flow-path"><span>{deviceById(flow.from).name}</span><ArrowRight size={17} /><span>{deviceById(flow.to).name}</span></div><div className="fact-list"><div><span>PROTOCOL</span><strong>{flow.protocol}</strong></div><div><span>DESTINATION PORT</span><strong>{flow.port}</strong></div><div><span>TRANSFERRED</span><strong>{formatBytes(flow.bytes)}</strong></div><div><span>DURATION</span><strong>{flow.duration} s</strong></div><div><span>DEMO CATEGORY</span><strong>{flow.category}</strong></div></div><div className="inspector-note"><CircleHelp size={16} /> Category is a hand-authored demo label, not an ML prediction.</div></div>
}

function NetworkPage({ scenario, setScenario }: { scenario: typeof scenarios[number], setScenario: (id: string) => void }) {
  const [selection, setSelection] = useState<Selection>(null)
  const selected = selection?.type === 'flow' && !scenario.flows.some(flow => flow.id === selection.id) ? null : selection
  return <div className="page-content network-page">
    <div className="page-head"><div><div className="eyebrow"><span className="eyebrow-line" /> INTERACTIVE LAB / 01</div><h1>See the network <em>think.</em></h1><p>Follow packets across a living topology. Select a device or flow to see the details behind every connection.</p></div><div className="head-annotation"><span>01 / OBSERVE</span><span>02 / INSPECT</span><span>03 / UNDERSTAND</span></div></div>
    <div className="workbench"><div className="workbench-main"><div className="workbench-toolbar"><div><span className="workbench-kicker">NETWORK TOPOLOGY</span><h2>Traffic in motion <span className="demo-tag">DEMO DATA</span></h2></div><label className="scenario-picker">SCENARIO <span><select value={scenario.id} onChange={event => { setScenario(event.target.value); setSelection(null) }} aria-label="Traffic scenario">{scenarios.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select><ChevronDown size={15} /></span></label></div><NetworkScene scenario={scenario} selectedId={selected?.id ?? null} selectedType={selected?.type ?? null} onSelect={(type, id) => setSelection({ type, id })} /><div className="scene-caption"><span className="caption-number">FIG 01 —</span><span>{scenario.description}</span><span className="caption-instruction">DRAG TO ROTATE · SCROLL TO ZOOM</span></div></div><aside className="inspector"><SelectionPanel selection={selected} scenario={scenario} clear={() => setSelection(null)} /></aside></div>
    <div className="bottom-strip"><div><span className="strip-icon"><Activity size={20} /></span><div><strong>Trace the journey</strong><p>Follow each flow from source to destination.</p></div></div><div><span className="strip-icon amber"><ShieldCheck size={20} /></span><div><strong>Honest by design</strong><p>All activity here is illustrative demo data.</p></div></div><a href="#explorer">Open traffic explorer <ArrowRight size={17} /></a></div>
  </div>
}

function ExplorerPage({ scenario }: { scenario: typeof scenarios[number] }) {
  const [query, setQuery] = useState('')
  const [protocol, setProtocol] = useState('All protocols')
  const [sort, setSort] = useState<'id' | 'bytes'>('id')
  const [selected, setSelected] = useState<string | null>(null)
  const flows = useMemo(() => scenario.flows.filter(flow => (protocol === 'All protocols' || flow.protocol === protocol) && `${flow.id} ${flow.protocol} ${deviceById(flow.from).name} ${deviceById(flow.to).name}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === 'bytes' ? b.bytes - a.bytes : a.id.localeCompare(b.id)), [scenario, query, protocol, sort])
  const active = flows.find(flow => flow.id === selected)
  const distribution = Object.entries(scenario.flows.reduce<Record<string, number>>((counts, flow) => ({ ...counts, [flow.protocol]: (counts[flow.protocol] ?? 0) + 1 }), {}))
  return <div className="page-content section-page"><div className="eyebrow"><span className="eyebrow-line" /> DEMONSTRATION DATA / 02</div><h1>Traffic <em>explorer.</em></h1><p className="section-intro">Inspect the same deterministic flows shown in the network scene. Filters and charts respond to the selected scenario.</p><div className="section-banner"><Activity size={18} /> {scenario.label} · {scenario.flows.length} illustrative flows <a href="#network">Change scenario <ArrowRight size={15} /></a></div><div className="explorer-grid"><div className="panel"><div className="panel-title"><span>FLOW RECORDS</span><span>{flows.length} SHOWN</span></div><div className="filter-row"><label className="search-box"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search flows or devices" aria-label="Search flows" /></label><select value={protocol} onChange={event => setProtocol(event.target.value)} aria-label="Filter by protocol"><option>All protocols</option>{['HTTPS', 'HTTP', 'DNS', 'MQTT', 'SSH'].map(value => <option key={value}>{value}</option>)}</select><button className="sort-button" onClick={() => setSort(value => value === 'id' ? 'bytes' : 'id')}>Sort: {sort === 'id' ? 'ID' : 'Bytes'}</button></div><div className="table-wrap"><table><thead><tr><th>ID</th><th>ROUTE</th><th>PROTOCOL</th><th>BYTES</th></tr></thead><tbody>{flows.map(flow => <tr key={flow.id} className={selected === flow.id ? 'row-selected' : ''} onClick={() => setSelected(flow.id)}><td>{flow.id}</td><td>{deviceById(flow.from).name} → {deviceById(flow.to).name}</td><td><span className="protocol-dot" style={{ background: flow.color }} />{flow.protocol}</td><td>{formatBytes(flow.bytes)}</td></tr>)}</tbody></table>{flows.length === 0 && <div className="empty-results">No flows match these filters.</div>}</div></div><div className="panel distribution-panel"><div className="panel-title"><span>PROTOCOL MIX</span><span>DEMO</span></div><div className="distribution-list">{distribution.map(([name, count]) => <div className="distribution-item" key={name}><div><strong>{name}</strong><span>{count} {count === 1 ? 'flow' : 'flows'}</span></div><div className="bar-track"><div style={{ width: `${count / scenario.flows.length * 100}%` }} /></div></div>)}</div><div className="flow-detail"><span>SELECTED FLOW</span>{active ? <><h3>{active.id}</h3><p>{deviceById(active.from).name} → {deviceById(active.to).name}</p><p>{active.protocol} / port {active.port} / {active.duration} s / {formatBytes(active.bytes)}</p></> : <p>Select a table row to inspect its fields.</p>}</div></div></div></div>
}

const learningSteps = [
  { title: 'Capture a flow', body: 'A flow groups packets that share endpoints, ports, and a protocol over a period of time.', signal: 'SOURCE → DESTINATION' },
  { title: 'Extract features', body: 'Turn each flow into measured properties such as duration, byte count, and destination port.', signal: 'DURATION · BYTES · PORT' },
  { title: 'Prepare the data', body: 'Validate rows, handle missing values, remove duplicates, and split training from test data before fitting transformations.', signal: 'TRAIN / HELD-OUT TEST' },
  { title: 'Train a model', body: 'A model learns from labelled training rows. Logistic Regression, Decision Tree, and Random Forest are planned for the real training pipeline.', signal: 'LEARN FROM TRAINING DATA' },
  { title: 'Evaluate and explain', body: 'Measure predictions on held-out data, review confusion matrices, then inspect the features and limitations behind a result.', signal: 'MEASURE, THEN EXPLAIN' },
]

function LearningPage() {
  const [step, setStep] = useState(0)
  const current = learningSteps[step]
  return <div className="page-content section-page"><div className="eyebrow"><span className="eyebrow-line" /> VISUAL LEARNING / 03</div><h1>From packet to <em>prediction.</em></h1><p className="section-intro">Walk through the planned machine learning pipeline. This is an educational explanation, not a trained inference run.</p><div className="learning-grid"><div className="learning-steps">{learningSteps.map((item, index) => <button key={item.title} className={step === index ? 'active' : ''} onClick={() => setStep(index)}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong><ArrowRight size={17} /></button>)}</div><div className="learning-visual"><span className="visual-label">PIPELINE / {String(step + 1).padStart(2, '0')}</span><div className="pipeline-graphic"><div className="pipeline-node">{step === 0 ? <Network size={39} /> : step === 1 ? <Activity size={39} /> : step === 2 ? <Database size={39} /> : step === 3 ? <BrainCircuit size={39} /> : <ShieldCheck size={39} />}</div><div className="pipeline-line" /><div className="pipeline-output">{current.signal}</div></div><h2>{current.title}</h2><p>{current.body}</p><div className="learning-controls"><button onClick={() => setStep(value => Math.max(0, value - 1))} disabled={step === 0}>Previous</button><span>{step + 1} / {learningSteps.length}</span><button onClick={() => setStep(value => Math.min(learningSteps.length - 1, value + 1))} disabled={step === learningSteps.length - 1}>Next step <ArrowRight size={15} /></button></div></div></div></div>
}

function PlannedPage({ page }: { page: keyof typeof planned }) {
  const content = planned[page]
  return <div className="page-content planned-page"><div className="eyebrow"><span className="eyebrow-line" /> {content.eyebrow}</div><div className="planned-layout"><div><div className="planned-icon"><FlaskConical size={34} /></div><h1>{content.title}</h1><p>{content.detail}</p><a href="#network" className="primary-link">Explore the network <ArrowRight size={17} /></a></div><div className="planned-card"><span>IMPLEMENTATION PATH</span>{content.steps.map((item, index) => <div key={item}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item}</strong></div>)}<p>Planned work is clearly separated from implemented functionality.</p></div></div></div>
}

export default function App() {
  const [page, setPage] = useState<Page>(getPage)
  const [scenarioId, setScenarioId] = useState(scenarios[0].id)
  const [mobileOpen, setMobileOpen] = useState(false)
  const scenario = scenarios.find(item => item.id === scenarioId)!
  useEffect(() => { const update = () => setPage(getPage()); window.addEventListener('hashchange', update); return () => window.removeEventListener('hashchange', update) }, [])
  useEffect(() => { document.title = `${pages.find(item => item.id === page)?.label} · PacketMind` }, [page])
  return <div className="app-layout"><Sidebar page={page} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} /><div className="main-column"><Header page={page} setMobileOpen={setMobileOpen} />{page === 'network' ? <NetworkPage scenario={scenario} setScenario={setScenarioId} /> : page === 'explorer' ? <ExplorerPage scenario={scenario} /> : page === 'learn' ? <LearningPage /> : <PlannedPage page={page} />}</div></div>
}
