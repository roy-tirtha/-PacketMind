import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, Database, Download, Eye, FileUp, FlaskConical, ShieldCheck, Sparkles } from 'lucide-react'
import { api, FEATURES, type BatchJobPreviewRow, type BatchJobStatus, type DatasetInfo, type DatasetPage, type DatasetRecord, type Experiment, type FeatureValues, type ModelId, type PredictionExplanation, type PredictionResponse, type TrainStatus } from './api'
import { ModelComparisonView, ReportsProvenanceView } from './Visualizations'
import { FeatureAttributionChart, RealTrafficViz } from './RealTrafficViz'

const modelNames: Record<ModelId, string> = { logreg: 'Logistic Regression', dtree: 'Decision Tree', rforest: 'Random Forest' }
const number = (value: number) => new Intl.NumberFormat('en-IN').format(value)
const percent = (value: number) => `${(value * 100).toFixed(value < 1 && value >= 0.995 ? 2 : 1)}%`
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Unexpected error.'

function useDataset() {
  const [dataset, setDataset] = useState<DatasetInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    api.dataset().then(result => { if (active) setDataset(result.dataset) }).catch(cause => { if (active) setError(errorText(cause)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return { dataset, setDataset, loading, error, setError }
}

function useExperiment() {
  const [experiment, setExperiment] = useState<Experiment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    api.latest().then(result => { if (active) setExperiment(result) }).catch(cause => { if (active) setError(errorText(cause)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return { experiment, setExperiment, loading, error }
}

function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: React.ReactNode }) {
  return <div className={`real-notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

function DatasetIdentity({ dataset }: { dataset: DatasetInfo }) {
  return <div className="dataset-identity"><Database size={19} /><div><strong>{dataset.name}</strong><span>{dataset.source_type === 'cicids2017' ? 'CIC-IDS2017 Friday DDoS capture' : 'Uploaded CSV'} · SHA-256 {dataset.sha256.slice(0, 12)}… · {number(dataset.usable_rows)} usable flows</span></div></div>
}

export function RealTrainingPanel() {
  const { dataset, setDataset, loading, error, setError } = useDataset()
  const [sample, setSample] = useState(10_000)
  const [testSize, setTestSize] = useState(0.2)
  const [seed, setSeed] = useState(42)
  const [status, setStatus] = useState<TrainStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => { api.status().then(setStatus).catch(cause => setError(errorText(cause))) }, [setError])
  useEffect(() => {
    if (status?.state !== 'queued' && status?.state !== 'running') return
    const timer = window.setInterval(() => api.status().then(setStatus).catch(cause => setMessage(errorText(cause))), 700)
    return () => window.clearInterval(timer)
  }, [status?.state])

  const upload = async (file: File) => {
    setBusy(true); setMessage(null)
    try { const result = await api.uploadDataset(file); setDataset(result.dataset); setMessage('Dataset validated and selected for the next experiment.') }
    catch (cause) { setMessage(errorText(cause)) }
    finally { setBusy(false) }
  }
  const train = async () => {
    setBusy(true); setMessage(null)
    try { setStatus(await api.train({ sample_per_class: sample, test_size: testSize, seed })) }
    catch (cause) { setMessage(errorText(cause)) }
    finally { setBusy(false) }
  }

  return <div className="real-panel panel">
    <div className="panel-title"><span>REAL DATASET &amp; TRAINING</span><span>SCIKIT-LEARN</span></div>
    <div className="real-panel-body">
      {loading && <Notice>Checking dataset…</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {dataset ? <DatasetIdentity dataset={dataset} /> : !loading && !error && <Notice>No dataset loaded. Run the documented 77 MB CIC-IDS2017 download or upload a compatible CSV.</Notice>}
      {dataset && <div className="dataset-facts"><span>{number(dataset.class_counts.Normal)} normal</span><span>{number(dataset.class_counts.Malicious)} malicious</span><span>{number(dataset.duplicate_feature_rows_removed)} duplicate vectors removed</span><span>{number(dataset.conflicting_label_rows_removed)} conflicting rows removed</span></div>}
      <div className="real-controls-grid">
        <label className="real-field upload-field"><span>UPLOAD COMPATIBLE CSV · MAX 100 MiB</span><div><FileUp size={16} /><input name="training-csv" type="file" accept=".csv,text/csv" aria-label="Upload training CSV" disabled={busy || status?.state === 'running'} onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file) }} /></div></label>
        <label className="real-field"><span>SAMPLES PER CLASS · MAX 20,000</span><input name="sample-per-class" type="number" min="100" max="20000" value={sample} onChange={event => setSample(Number(event.target.value))} /></label>
        <label className="real-field"><span>HELD-OUT TEST FRACTION</span><select name="test-size" value={testSize} onChange={event => setTestSize(Number(event.target.value))}><option value={0.1}>10%</option><option value={0.2}>20%</option><option value={0.3}>30%</option></select></label>
        <label className="real-field"><span>RANDOM SEED</span><input name="random-seed" type="number" min="0" max="2147483647" value={seed} onChange={event => setSeed(Number(event.target.value))} /></label>
      </div>
      <button className="real-primary" disabled={!dataset || busy || status?.state === 'queued' || status?.state === 'running'} onClick={() => void train()}><FlaskConical size={17} /> Train and evaluate all three models</button>
      {message && <Notice tone={message.startsWith('Dataset validated') ? 'success' : 'error'}>{message}</Notice>}
      {status && status.state !== 'idle' && <div className="training-status" role="status"><div><strong>{status.stage}</strong><span>{status.progress}% · {status.state}</span></div><div className="training-progress"><div style={{ width: `${status.progress}%` }} /></div>{status.error && <p>{status.error}</p>}{status.state === 'completed' && <a href="#compare">View measured model comparison <ArrowRight size={15} /></a>}</div>}
      <p className="real-footnote">The same deduplicated, stratified split is used for all three models. Imputation and scaling fit on training rows only. Model artifacts stay local.</p>
    </div>
  </div>
}

const emptyFeatures = Object.fromEntries(FEATURES.map(name => [name, 0])) as FeatureValues

export function RealClassifyPanel() {
  const { dataset, loading: datasetLoading, error: datasetError } = useDataset()
  const { experiment, loading: experimentLoading, error: experimentError } = useExperiment()
  const [records, setRecords] = useState<DatasetRecord[]>([])
  const [features, setFeatures] = useState<FeatureValues>(emptyFeatures)
  const [sampleId, setSampleId] = useState<string>('manual')
  const [model, setModel] = useState<ModelId>('rforest')
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [batchJob, setBatchJob] = useState<BatchJobStatus | null>(null)
  const [batchFile, setBatchFile] = useState<File | null>(null)
  const [selectedBatchRow, setSelectedBatchRow] = useState<BatchJobPreviewRow | null>(null)
  const [batchExplanations, setBatchExplanations] = useState<Record<string, PredictionExplanation>>({})
  const [batchExplainBusy, setBatchExplainBusy] = useState(false)
  const [batchExplainError, setBatchExplainError] = useState<string | null>(null)
  const [showBatchViz, setShowBatchViz] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!dataset) return
    let active = true
    const saved = sessionStorage.getItem('packetmind:selectedRecord')
    let savedRecord: DatasetRecord | null = null
    if (saved) {
      try { savedRecord = JSON.parse(saved) as DatasetRecord; setFeatures(savedRecord.features); setSampleId(String(savedRecord.row_id)) } catch { /* Ignore stale local selection. */ }
      sessionStorage.removeItem('packetmind:selectedRecord')
    }
    Promise.all([
      api.records(new URLSearchParams({ limit: '5', label: 'Normal' })),
      api.records(new URLSearchParams({ limit: '5', label: 'Malicious' })),
    ]).then(([normal, malicious]) => {
      if (!active) return
      const loaded = [...normal.records, ...malicious.records]
      const combined = savedRecord && !loaded.some(item => item.row_id === savedRecord?.row_id) ? [savedRecord, ...loaded] : loaded
      setRecords(combined)
      if (!savedRecord && loaded[0]) { setFeatures(loaded[0].features); setSampleId(String(loaded[0].row_id)) }
    }).catch(cause => { if (active) setError(errorText(cause)) })
    return () => { active = false }
  }, [dataset])

  useEffect(() => {
    if (!batchJob || (batchJob.state !== 'queued' && batchJob.state !== 'running')) return
    let active = true
    const timer = window.setInterval(() => {
      api.batchCsvJobStatus(batchJob.job_id)
        .then(next => {
          if (!active) return
          setBatchJob(next)
          if (next.state === 'completed' && next.preview.length > 0) {
            setSelectedBatchRow(current => current ?? next.preview[0])
          }
        })
        .catch(cause => { if (active) setError(errorText(cause)) })
    }, 450)
    return () => { active = false; window.clearInterval(timer) }
  }, [batchJob?.job_id, batchJob?.state])

  const explainBatchRow = async (job: BatchJobStatus, row: BatchJobPreviewRow) => {
    setSelectedBatchRow(row)
    const cacheKey = `${job.job_id}:${job.model_id}:${row.row_index}`
    if (batchExplanations[cacheKey]) return
    setBatchExplainBusy(true)
    setBatchExplainError(null)
    try {
      const response = await api.explain(job.model_id, row.features)
      if (response.prediction.explanation) {
        const explanation = response.prediction.explanation
        setBatchExplanations(current => ({ ...current, [cacheKey]: explanation }))
      }
    } catch (cause) {
      setBatchExplainError(errorText(cause))
    } finally {
      setBatchExplainBusy(false)
    }
  }

  const classify = async () => {
    setBusy(true); setError(null); setResult(null)
    try { setResult(await api.predict(model, features)) }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  const explainSingle = async () => {
    setBusy(true); setError(null)
    try { setResult(await api.explain(model, features)) }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  const classifyBatch = async () => {
    if (!batchFile) return
    setBusy(true); setError(null); setBatchJob(null); setSelectedBatchRow(null); setBatchExplainError(null); setShowBatchViz(false)
    try {
      const started = await api.startBatchCsvJob(model, batchFile)
      setBatchJob(started)
      if (started.state === 'completed' && started.preview.length > 0) {
        setSelectedBatchRow(started.preview[0])
      }
    }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  const template = () => {
    const blob = new Blob([`${FEATURES.join(',')}\n`], { type: 'text/csv' })
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'packetmind-flow-template.csv'; link.click(); URL.revokeObjectURL(link.href)
  }

  const batchActiveKey = batchJob && selectedBatchRow ? `${batchJob.job_id}:${batchJob.model_id}:${selectedBatchRow.row_index}` : null
  const batchActiveExplanation = batchActiveKey ? batchExplanations[batchActiveKey] ?? null : null
  const batchRunning = batchJob?.state === 'queued' || batchJob?.state === 'running'

  return <div className="real-panel panel"><div className="panel-title"><span>TRAINED MODEL INFERENCE</span><span>REAL PREDICTION &amp; EXPLAINABLE AI</span></div><div className="real-panel-body">
    {(datasetLoading || experimentLoading) && <Notice>Checking local dataset and trained models…</Notice>}
    {(datasetError || experimentError || error) && <Notice tone="error">{datasetError || experimentError || error}</Notice>}
    {!experiment && !experimentLoading && <Notice>No trained model is available. Complete a training run first. The sandbox visualization below remains illustrative.</Notice>}
    {experiment && <><DatasetIdentity dataset={experiment.dataset} /><div className="real-controls-grid classify-top"><label className="real-field"><span>MODEL</span><select name="classification-model" value={model} onChange={event => { setModel(event.target.value as ModelId); setResult(null) }}>{(Object.keys(modelNames) as ModelId[]).map(id => <option key={id} value={id}>{modelNames[id]}</option>)}</select></label><label className="real-field"><span>INPUT SOURCE</span><select name="classification-source" value={sampleId} onChange={event => { const id = event.target.value; setSampleId(id); const record = records.find(item => String(item.row_id) === id); if (record) setFeatures(record.features) }}><option value="manual">Manual feature values</option>{records.map(record => <option key={record.row_id} value={record.row_id}>Dataset row {record.row_id} · {record.label}</option>)}</select></label></div><div className="feature-form">{FEATURES.map(name => <label className="real-field" key={name}><span>{name}{name === 'Flow Duration' || name === 'Flow IAT Mean' ? ' (µs)' : ''}</span><input name={name} type="number" min="0" step="any" value={features[name] ?? ''} onChange={event => { setSampleId('manual'); setFeatures(current => ({ ...current, [name]: event.target.value === '' ? null : Number(event.target.value) })) }} /></label>)}</div><p className="real-footnote">Dataset samples can include training rows; use held-out metrics in Model comparison to judge performance.</p><button className="real-primary" disabled={busy} onClick={() => void classify()}><Activity size={17} /> Classify this flow</button></>}
    {result && <div className="prediction-result" role="status"><div className="prediction-head"><span>MODEL PREDICTION · {modelNames[result.model_id].toUpperCase()}</span><strong className={result.prediction.label === 'Malicious' ? 'malicious' : 'normal'}>{result.prediction.label}</strong></div><div className="probability-row"><span>Normal</span><div><i style={{ width: percent(result.prediction.probabilities.Normal), background: '#4fd1b5' }} /></div><strong>{percent(result.prediction.probabilities.Normal)}</strong></div><div className="probability-row"><span>Malicious</span><div><i style={{ width: percent(result.prediction.probabilities.Malicious), background: '#ef6868' }} /></div><strong>{percent(result.prediction.probabilities.Malicious)}</strong></div>{result.prediction.review_recommended && <Notice>Review suggested: this binary model is uncertain near the 0.5 decision threshold. “Suspicious” is not a trained class.</Notice>}<p>Experiment {result.experiment_id.slice(0, 12)}… · Inference {result.inference_ms_total.toFixed(2)} ms · Dataset SHA {result.dataset_sha256.slice(0, 12)}…</p>{result.prediction.explanation ? <FeatureAttributionChart explanation={result.prediction.explanation} predictionLabel={result.prediction.label} probMalicious={result.prediction.probabilities.Malicious} /> : <button type="button" className="real-secondary" disabled={busy} onClick={() => void explainSingle()}><Sparkles size={15} /> Compute feature attribution</button>}</div>}
    {experiment && <div className="batch-box"><div><strong>Batch prediction from CSV (up to 10,000 rows)</strong><p>Include the eight feature headers below; up to 10,000 rows and 10 MiB max. Extra columns (Destination Port, Flow ID, Label) are preserved.</p></div><button type="button" className="text-button" onClick={template}><Download size={15} /> Download CSV template</button><input name="batch-csv" aria-label="Choose batch CSV" type="file" accept=".csv,text/csv" onChange={event => setBatchFile(event.target.files?.[0] ?? null)} /><button type="button" className="real-secondary" disabled={!batchFile || busy || batchRunning} onClick={() => void classifyBatch()}>Classify CSV batch</button></div>}
    {batchJob && <div className="batch-job-panel" role="status">
      <div className="training-status">
        <div><strong>{batchJob.filename} · {modelNames[batchJob.model_id]}</strong><span>{number(batchJob.processed_rows)} / {number(batchJob.total_rows)} rows · {batchJob.progress}% · {batchJob.state}</span></div>
        <div className="training-progress"><div style={{ width: `${batchJob.progress}%` }} /></div>
        {batchJob.error && <p>{batchJob.error}</p>}
      </div>
      {batchJob.state === 'completed' && batchJob.summary && <div className="batch-completed">
        <div className="batch-summary-grid">
          <div className="batch-stat-card"><span>TOTAL FLOWS</span><strong>{number(batchJob.summary.total)}</strong></div>
          <div className="batch-stat-card normal"><span>NORMAL</span><strong>{number(batchJob.summary.normal)}</strong><small>{percent(batchJob.summary.normal / Math.max(1, batchJob.summary.total))}</small></div>
          <div className="batch-stat-card malicious"><span>MALICIOUS</span><strong>{number(batchJob.summary.malicious)}</strong><small>{percent(batchJob.summary.malicious / Math.max(1, batchJob.summary.total))}</small></div>
          <div className="batch-stat-card review"><span>REVIEW RECOMMENDED</span><strong>{number(batchJob.summary.review_recommended)}</strong><small>{batchJob.inference_ms_total.toFixed(1)} ms total</small></div>
        </div>
        <div className="batch-actions-row">
          <a className="real-primary" href={api.batchCsvDownloadUrl(batchJob.job_id)} download><Download size={16} /> Download Enriched CSV (preserves original columns)</a>
          {batchJob.preview.length > 0 && <button type="button" className="real-secondary" onClick={() => setShowBatchViz(v => !v)}><Eye size={16} /> {showBatchViz ? 'Hide feature-space view' : 'Visualize preview in feature space'}</button>}
        </div>
        {showBatchViz && batchJob.preview.length > 0 && <RealTrafficViz batchRows={batchJob.preview} batchModelId={batchJob.model_id} experiment={experiment} />}
        {batchJob.preview.length > 0 && <div className="batch-preview-split">
          <div className="panel batch-preview-table-wrap">
            <div className="panel-title"><span>PREVIEW (FIRST {batchJob.preview.length} ROWS)</span><span>CLICK ROW TO EXPLAIN</span></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>ROW</th><th>PREDICTION</th><th>P(MALICIOUS)</th><th>PORT / CONTEXT</th><th>REVIEW</th></tr></thead>
                <tbody>
                  {batchJob.preview.map(row => {
                    const isSelected = selectedBatchRow?.row_index === row.row_index
                    const portVal = row.original['Destination Port'] ?? row.original['destination_port']
                    const srcLabel = row.original['Label'] ?? row.original['label']
                    return <tr key={row.row_index} className={isSelected ? 'row-selected' : ''} onClick={() => void explainBatchRow(batchJob, row)}>
                      <td className="mono-val">{row.row_index + 1}</td>
                      <td><span className={`table-class-badge class-${row.label.toLowerCase()}`}>{row.label}</span></td>
                      <td className="mono-val">{percent(row.prob_malicious)}</td>
                      <td className="mono-val">{portVal !== undefined && portVal !== null ? `:${portVal}` : '—'}{srcLabel ? ` · ${String(srcLabel)}` : ''}</td>
                      <td>{row.review_recommended ? <span className="table-class-badge class-suspicious">Review</span> : '—'}</td>
                    </tr>
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="batch-row-explain">
            {selectedBatchRow ? <>
              {!batchActiveExplanation && <button type="button" className="real-secondary" disabled={batchExplainBusy} onClick={() => void explainBatchRow(batchJob, selectedBatchRow)}><Sparkles size={15} /> {batchExplainBusy ? 'Explaining row…' : `Explain row ${selectedBatchRow.row_index + 1}`}</button>}
              {batchExplainError && <Notice tone="error">{batchExplainError}</Notice>}
              {batchActiveExplanation && <FeatureAttributionChart explanation={batchActiveExplanation} predictionLabel={selectedBatchRow.label} probMalicious={selectedBatchRow.prob_malicious} title={`BATCH ROW ${selectedBatchRow.row_index + 1} ATTRIBUTION`} />}
            </> : <Notice>Click any row in the preview table to inspect its individual feature attribution.</Notice>}
          </div>
        </div>}
      </div>}
    </div>}
    {dataset && experiment && dataset.sha256 !== experiment.dataset.sha256 && <Notice>Selected dataset differs from the model’s training dataset. Predictions still use the experiment shown above.</Notice>}
  </div></div>
}

export function MeasuredComparisonPanel() {
  const { experiment, loading, error } = useExperiment()
  const [selected, setSelected] = useState<ModelId>('rforest')
  const [cell, setCell] = useState<'TN' | 'FP' | 'FN' | 'TP'>('TP')
  if (loading) return <Notice>Loading measured experiments…</Notice>
  if (error) return <Notice tone="error">{error}</Notice>
  if (!experiment) return <><Notice>Train all three models to replace the illustrative chart below with measured results.</Notice><ModelComparisonView /></>
  const model = experiment.results[selected]
  const [[tn, fp], [fn, tp]] = model.confusion_matrix
  const cells = { TN: tn, FP: fp, FN: fn, TP: tp }
  return <div className="measured-stack"><div className="section-banner real-banner"><ShieldCheck size={18} /> MEASURED · {number(experiment.split.test_rows)} held-out flows · dataset SHA {experiment.dataset.sha256.slice(0, 12)}…</div><div className="real-panel panel"><div className="panel-title"><span>HELD-OUT MODEL COMPARISON</span><span>EXPERIMENT {experiment.experiment_id.slice(0, 8)}</span></div><div className="table-wrap"><table className="metrics-table"><thead><tr><th>MODEL</th><th>ACCURACY</th><th>PRECISION</th><th>RECALL</th><th>F1</th><th>ROC-AUC</th><th>TRAINING</th><th>INFERENCE / FLOW</th></tr></thead><tbody>{(Object.keys(modelNames) as ModelId[]).map(id => { const item = experiment.results[id]; return <tr key={id} className={selected === id ? 'row-selected' : ''} onClick={() => setSelected(id)}><td>{item.name}</td><td>{percent(item.accuracy)}</td><td>{percent(item.precision)}</td><td>{percent(item.recall)}</td><td>{percent(item.f1)}</td><td>{item.roc_auc.toFixed(3)}</td><td>{item.training_seconds.toFixed(2)} s</td><td>{item.inference_ms_per_flow.toFixed(4)} ms</td></tr> })}</tbody></table></div></div><div className="panel"><div className="panel-title"><span>MEASURED METRIC PROFILE</span><span>0–100% SCALE · SELECT A MODEL</span></div><div className="measured-bars">{(Object.keys(modelNames) as ModelId[]).map(id => <button key={id} className={selected === id ? 'active' : ''} onClick={() => setSelected(id)}><strong>{modelNames[id]}</strong><span>{(['accuracy', 'precision', 'recall', 'f1'] as const).map(metric => <span className="measured-bar" key={metric} title={`${metric}: ${percent(experiment.results[id][metric])}`}><i style={{ height: percent(experiment.results[id][metric]) }} /><small>{metric === 'accuracy' ? 'ACC' : metric === 'precision' ? 'PRE' : metric === 'recall' ? 'REC' : 'F1'}</small></span>)}</span></button>)}</div></div><div className="compare-grid"><div className="panel"><div className="panel-title"><span>{model.name.toUpperCase()} · CONFUSION MATRIX</span><span>CLICK A CELL</span></div><div className="real-matrix"><div className="matrix-axis">Actual ↓ / Predicted →</div><div className="matrix-grid">{(['TN', 'FP', 'FN', 'TP'] as const).map(key => <button key={key} className={`matrix-tile ${cell === key ? 'active' : ''} ${key.toLowerCase()}`} onClick={() => setCell(key)}><span>{key}</span><strong>{cells[key]}</strong></button>)}</div><p>{cell === 'TN' ? 'Normal flows correctly cleared.' : cell === 'FP' ? 'Normal flows incorrectly flagged.' : cell === 'FN' ? 'DDoS flows missed by this model.' : 'DDoS flows correctly flagged.'} {number(cells[cell])} of {number(experiment.split.test_rows)} test flows.</p></div></div><div className="panel"><div className="panel-title"><span>{model.name.toUpperCase()} · FEATURE IMPORTANCE</span><span>{selected === 'logreg' ? 'ABSOLUTE STANDARDIZED WEIGHT' : 'IMPURITY IMPORTANCE'}</span></div><div className="importance-list">{model.feature_importance.map(item => <div key={item.feature}><span>{item.feature}</span><div><i style={{ width: percent(item.importance) }} /></div><strong>{percent(item.importance)}</strong></div>)}</div></div></div><Notice>These results measure one random held-out sample from a single Friday DDoS capture. They do not establish performance on new attacks or other networks.</Notice></div>
}

export function RealReportsPanel() {
  const { experiment, loading, error } = useExperiment()
  if (loading) return <Notice>Loading experiment report…</Notice>
  if (error) return <Notice tone="error">{error}</Notice>
  if (!experiment) return <><Notice>Complete training to create a measured report. The visualization below is educational.</Notice><ReportsProvenanceView /></>
  return <div className="real-panel panel"><div className="panel-title"><span>MEASURED EXPERIMENT REPORT</span><span>{new Date(experiment.created_at).toLocaleString()}</span></div><div className="real-panel-body"><DatasetIdentity dataset={experiment.dataset} /><div className="report-facts"><div><span>EXPERIMENT ID</span><strong>{experiment.experiment_id}</strong></div><div><span>TRAIN / TEST</span><strong>{number(experiment.split.training_rows)} / {number(experiment.split.test_rows)}</strong></div><div><span>RANDOM SEED</span><strong>{experiment.config.seed}</strong></div><div><span>OVERLAPPING FEATURE VECTORS</span><strong>{experiment.split.overlapping_feature_vectors}</strong></div><div><span>PREPROCESSING FIT</span><strong>{experiment.split.preprocessing_fit}</strong></div></div><h3>Measured results</h3><div className="report-models">{(Object.keys(modelNames) as ModelId[]).map(id => <div key={id}><strong>{experiment.results[id].name}</strong><span>F1 {percent(experiment.results[id].f1)} · ROC-AUC {experiment.results[id].roc_auc.toFixed(3)}</span></div>)}</div><h3>Limitations</h3><ul className="report-limitations">{experiment.limitations.map(item => <li key={item}>{item}</li>)}</ul><a className="real-primary report-download" href="/api/report" download><Download size={17} /> Download JSON report</a></div></div>
}

export function RealDatasetExplorer() {
  const { dataset, loading, error } = useDataset()
  const { experiment } = useExperiment()
  const [page, setPage] = useState<DatasetPage | null>(null)
  const [offset, setOffset] = useState(0)
  const [label, setLabel] = useState('All')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const [recordsError, setRecordsError] = useState<string | null>(null)
  const [sort, setSort] = useState<'row' | 'bytes' | 'duration'>('row')
  useEffect(() => {
    if (!dataset) return
    let active = true
    const params = new URLSearchParams({ limit: '30', offset: String(offset), search })
    if (label !== 'All') params.set('label', label)
    api.records(params).then(result => { if (active) { setPage(result); setRecordsError(null) } }).catch(cause => { if (active) setRecordsError(errorText(cause)) })
    return () => { active = false }
  }, [dataset, offset, label, search])
  const records = useMemo(() => [...(page?.records ?? [])].sort((a, b) => sort === 'bytes' ? (b.features['Total Length of Fwd Packets'] ?? 0) - (a.features['Total Length of Fwd Packets'] ?? 0) : sort === 'duration' ? (b.features['Flow Duration'] ?? 0) - (a.features['Flow Duration'] ?? 0) : a.row_id - b.row_id), [page, sort])
  const active = records.find(item => item.row_id === selected) ?? records[0]
  return <div className="real-explorer"><div className="section-banner real-banner"><Database size={18} /> Actual dataset records · labels are source annotations, not model predictions</div>{loading && <Notice>Loading dataset…</Notice>}{error && <Notice tone="error">{error}</Notice>}{!dataset && !loading && !error && <Notice>No dataset loaded. Open the Training lab to download or upload a compatible CSV.</Notice>}{dataset && <><DatasetIdentity dataset={dataset} /><div className="real-class-distribution"><div><span>Normal · {number(dataset.class_counts.Normal)}</span><i style={{ width: percent(dataset.class_counts.Normal / dataset.usable_rows), background: '#4fd1b5' }} /></div><div><span>Malicious · {number(dataset.class_counts.Malicious)}</span><i style={{ width: percent(dataset.class_counts.Malicious / dataset.usable_rows), background: '#ef6868' }} /></div></div>{recordsError && <Notice tone="error">{recordsError}</Notice>}<div className="panel"><div className="panel-title"><span>VALIDATED CIC-STYLE FLOW ROWS</span><span>{page ? `${number(page.total)} MATCHING` : 'LOADING'}</span></div><div className="filter-row"><input name="record-search" className="real-search" aria-label="Search real records" placeholder="Search row ID or source label" value={search} onChange={event => { setOffset(0); setSearch(event.target.value) }} /><select name="record-label" aria-label="Filter real label" value={label} onChange={event => { setOffset(0); setLabel(event.target.value) }}><option value="All">All labels</option><option value="Normal">Normal</option><option value="Malicious">Malicious</option></select><select name="record-sort" aria-label="Sort visible records" value={sort} onChange={event => setSort(event.target.value as typeof sort)}><option value="row">Row ID</option><option value="bytes">Forward bytes (page)</option><option value="duration">Duration (page)</option></select></div><div className="table-wrap"><table><thead><tr><th>ROW</th><th>SOURCE LABEL</th><th>DEST PORT</th><th>FWD PACKETS</th><th>FWD BYTES</th><th>DURATION (µs)</th></tr></thead><tbody>{records.map(record => <tr key={record.row_id} className={active?.row_id === record.row_id ? 'row-selected' : ''} onClick={() => setSelected(record.row_id)}><td>{record.row_id}</td><td><span className={`table-class-badge class-${record.binary_label.toLowerCase()}`}>{record.label}</span></td><td>{record.destination_port ?? '—'}</td><td>{record.features['Total Fwd Packets']}</td><td>{record.features['Total Length of Fwd Packets']}</td><td>{record.features['Flow Duration']}</td></tr>)}</tbody></table>{page?.records.length === 0 && <div className="empty-results">No rows match this filter.</div>}</div><div className="real-pagination"><button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 30))}>Previous</button><span>{page ? `${number(offset + 1)}–${number(Math.min(offset + 30, page.total))} of ${number(page.total)}` : 'Loading…'}</span><button disabled={!page || offset + 30 >= page.total} onClick={() => setOffset(offset + 30)}>Next</button></div></div><RealTrafficViz records={records} experiment={experiment} selectedRowId={active?.row_id ?? null} onSelectRecord={setSelected} onUseInClassify={record => { sessionStorage.setItem('packetmind:selectedRecord', JSON.stringify(record)); window.location.hash = '#classify' }} />{active && <div className="panel record-detail"><div className="panel-title"><span>ROW {active.row_id} · SOURCE LABEL {active.label}</span><span>ACTUAL DATA</span></div><div className="real-panel-body"><div className="record-features">{FEATURES.map(feature => <div key={feature}><span>{feature}</span><strong>{active.features[feature] ?? 'Missing'}</strong></div>)}</div><a className="real-secondary" href="#classify" onClick={() => sessionStorage.setItem('packetmind:selectedRecord', JSON.stringify(active))}>Use this record in Classify <ArrowRight size={15} /></a></div></div>}</>}</div>
}
