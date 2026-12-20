import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/App'
import { api, type BatchJobPreviewRow, type DatasetRecord, type PredictionExplanation } from '../src/api'
import { FeatureAttributionChart, RealTrafficViz } from '../src/RealTrafficViz'

afterEach(() => vi.unstubAllGlobals())

function renderRoute(hash: string) {
  vi.stubGlobal('window', { location: { hash }, matchMedia: () => ({ matches: true }) })
  return renderToStaticMarkup(<App />)
}

describe('application routes', () => {
  it('renders an inspectable 3D lab topology with explicit demo provenance', () => {
    const html = renderRoute('#network')
    expect(html).toContain('Traffic in motion')
    expect(html).toContain('DEMO DATA')
    expect(html).toContain('Inspect packet PM-101')
    expect(html).toContain('Inspect Edge gateway')
    expect(html).toContain('Inspect Core switch')
  })

  it('renders interactive traffic distribution, learning lab, and honest ML workspace routes', () => {
    expect(renderRoute('#explorer')).toContain('TRAFFIC DISTRIBUTION')
    expect(renderRoute('#learn')).toContain('Group packets into flows')
    expect(renderRoute('#classify')).toContain('SIMULATED CLASSIFICATION')
    expect(renderRoute('#training')).toContain('DATASET SPLIT &amp; LEAKAGE-GUARD SIMULATOR')
    expect(renderRoute('#reports')).toContain('Loading experiment report')
  })

  it('keeps unimplemented ML routes honest', () => {
    const html = renderRoute('#compare')
    expect(html).toContain('Compare measured models')
    expect(html).toContain('No illustrative metrics are presented as measurements')
    expect(html).toContain('Loading measured experiments')
  })

  it('renders interactive SVG FeatureAttributionChart with method note and contributions', () => {
    const explanation: PredictionExplanation = {
      method: 'tree_decision_path',
      unit: 'probability',
      base_value: 0.5,
      output_value: 0.92,
      summary: 'High SYN Flag Count and Total Length of Fwd Packets increased Malicious probability.',
      note: 'Local tree decision-path decomposition (Saabas), not interventional TreeSHAP.',
      contributions: [
        { feature: 'SYN Flag Count', value: 12, contribution: 0.31, direction: 'increases_risk' },
        { feature: 'ACK Flag Count', value: 0, contribution: -0.04, direction: 'decreases_risk' },
      ],
    }
    const html = renderToStaticMarkup(
      <FeatureAttributionChart explanation={explanation} predictionLabel="Malicious" probMalicious={0.92} />,
    )
    expect(html).toContain('Tree decision-path (Saabas)')
    expect(html).toContain('SYN Flag Count')
    expect(html).toContain('+31.00%')
    expect(html).toContain('-4.00%')
    expect(html).toContain('Local tree decision-path decomposition (Saabas), not interventional TreeSHAP.')
  })

  it('renders RealTrafficViz with axis selectors, zoom controls, port breakdown, and honest endpoint note', () => {
    const sampleRecords: DatasetRecord[] = [
      {
        row_id: 1,
        label: 'BENIGN',
        binary_label: 'Normal',
        destination_port: 443,
        features: {
          'Flow Duration': 1200,
          'Total Fwd Packets': 8,
          'Total Backward Packets': 6,
          'Total Length of Fwd Packets': 940,
          'Total Length of Bwd Packets': 3200,
          'Flow IAT Mean': 150,
          'SYN Flag Count': 1,
          'ACK Flag Count': 7,
        },
      },
      {
        row_id: 2,
        label: 'DDoS',
        binary_label: 'Malicious',
        destination_port: 80,
        features: {
          'Flow Duration': 450000,
          'Total Fwd Packets': 40,
          'Total Backward Packets': 0,
          'Total Length of Fwd Packets': 2400,
          'Total Length of Bwd Packets': 0,
          'Flow IAT Mean': 11250,
          'SYN Flag Count': 38,
          'ACK Flag Count': 0,
        },
      },
    ]
    const html = renderToStaticMarkup(<RealTrafficViz records={sampleRecords} experiment={null} />)
    expect(html).toContain('CLASSIFIED TRAFFIC FEATURE-SPACE &amp; PORT VISUALIZATION')
    expect(html).toContain('Flow Duration')
    expect(html).toContain('Total Length of Fwd Packets')
    expect(html).toContain('Port 443')
    expect(html).toContain('Port 80')
    expect(html).toContain('without inventing network endpoints')

    const batchPreview: BatchJobPreviewRow[] = [
      {
        row_index: 0,
        label: 'Malicious',
        prob_normal: 0.08,
        prob_malicious: 0.92,
        review_recommended: false,
        features: sampleRecords[1].features,
        original: { 'Destination Port': 80, Label: 'DDoS' },
      },
    ]
    const batchVizHtml = renderToStaticMarkup(
      <RealTrafficViz batchRows={batchPreview} batchModelId="rforest" experiment={null} />,
    )
    expect(batchVizHtml).toContain('Port 80')
    expect(batchVizHtml).toContain('92.0% malicious')
    expect(api.batchCsvDownloadUrl('job-123')).toBe('/api/predict/batch-csv/jobs/job-123/download')
  })
})
