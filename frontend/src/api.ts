export const FEATURES = [
  'Flow Duration',
  'Total Fwd Packets',
  'Total Backward Packets',
  'Total Length of Fwd Packets',
  'Total Length of Bwd Packets',
  'Flow IAT Mean',
  'SYN Flag Count',
  'ACK Flag Count',
] as const

export type FeatureName = (typeof FEATURES)[number]
export type FeatureValues = Record<FeatureName, number | null>
export type ModelId = 'logreg' | 'dtree' | 'rforest'

export type DatasetInfo = {
  name: string
  source_type: string
  source_url: string | null
  mirror_url: string | null
  sha256: string
  known_mirror_hash_match: boolean | null
  size_bytes: number
  raw_rows: number
  usable_rows: number
  original_labels: Record<string, number>
  class_counts: Record<'Normal' | 'Malicious', number>
  missing_values: Record<string, number>
  duplicate_feature_rows_removed: number
  conflicting_label_rows_removed: number
  invalid_negative_rows_removed: number
  feature_columns: string[]
  excluded_columns: string[]
  model_scope: string
}

export type DatasetRecord = {
  row_id: number
  label: string
  binary_label: 'Normal' | 'Malicious'
  destination_port: number | null
  features: FeatureValues
}

export type DatasetPage = {
  total: number
  offset: number
  limit: number
  records: DatasetRecord[]
  class_counts: DatasetInfo['class_counts']
}

export type TrainStatus = {
  job_id: string | null
  state: 'idle' | 'queued' | 'running' | 'completed' | 'failed'
  progress: number
  stage: string
  error: string | null
  experiment_id: string | null
}

export type ModelResult = {
  model_id: ModelId
  name: string
  accuracy: number
  precision: number
  recall: number
  f1: number
  roc_auc: number
  confusion_matrix: [[number, number], [number, number]]
  training_seconds: number
  inference_ms_per_flow: number
  feature_importance: { feature: string; importance: number }[]
}

export type Experiment = {
  experiment_id: string
  created_at: string
  dataset: DatasetInfo
  config: { sample_per_class: number; test_size: number; seed: number; feature_columns: string[]; models: ModelId[] }
  split: {
    training_rows: number
    test_rows: number
    class_counts_train: Record<string, number>
    class_counts_test: Record<string, number>
    overlapping_feature_vectors: number
    preprocessing_fit: string
  }
  results: Record<ModelId, ModelResult>
  limitations: string[]
}

export type FeatureAttribution = {
  feature: string
  value: number | null
  contribution: number
  direction: 'increases_risk' | 'decreases_risk' | 'neutral'
}

export type PredictionExplanation = {
  method: 'linear_log_odds' | 'tree_decision_path' | string
  unit: 'log_odds' | 'probability' | string
  base_value: number
  output_value: number
  summary: string
  note: string
  contributions: FeatureAttribution[]
}

export type Prediction = {
  label: 'Normal' | 'Malicious'
  probabilities: Record<'Normal' | 'Malicious', number>
  review_recommended: boolean
  features: FeatureValues
  explanation?: PredictionExplanation | null
}

export type PredictionResponse = {
  experiment_id: string
  dataset_sha256: string
  model_id: ModelId
  inference_ms_total: number
  prediction: Prediction
}

export type BatchPredictionResponse = Omit<PredictionResponse, 'prediction'> & { predictions: Prediction[] }

export type BatchJobPreviewRow = {
  row_index: number
  label: 'Normal' | 'Malicious'
  prob_normal: number
  prob_malicious: number
  review_recommended: boolean
  features: FeatureValues
  original: Record<string, string | number | null>
}

export type BatchJobSummary = {
  total: number
  normal: number
  malicious: number
  review_recommended: number
}

export type BatchJobStatus = {
  job_id: string
  model_id: ModelId
  filename: string
  state: 'queued' | 'running' | 'completed' | 'failed'
  total_rows: number
  processed_rows: number
  progress: number
  error: string | null
  experiment_id: string | null
  dataset_sha256: string | null
  inference_ms_total: number
  summary: BatchJobSummary | null
  preview: BatchJobPreviewRow[]
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, options)
  } catch {
    throw new ApiError('API is unavailable. Start the PacketMind backend on port 8000.', 0)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { detail?: string }
    throw new ApiError(body.detail ?? `API request failed (${response.status}).`, response.status)
  }
  return response.json() as Promise<T>
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const api = {
  dataset: () => request<{ status: 'ready' | 'missing'; dataset: DatasetInfo | null }>('/dataset'),
  records: (params: URLSearchParams) => request<DatasetPage>(`/dataset/records?${params}`),
  uploadDataset: (file: File) => { const form = new FormData(); form.append('file', file); return request<{ status: string; dataset: DatasetInfo }>('/dataset/upload', { method: 'POST', body: form }) },
  train: (config: { sample_per_class: number; test_size: number; seed: number }) => request<TrainStatus>('/train', json(config)),
  status: () => request<TrainStatus>('/train/status'),
  latest: async () => { try { return await request<Experiment>('/experiments/latest') } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error } },
  predict: (model_id: ModelId, features: FeatureValues) => request<PredictionResponse>('/predict', json({ model_id, features })),
  explain: (model_id: ModelId, features: FeatureValues) => request<PredictionResponse>('/explain', json({ model_id, features })),
  predictBatch: (model_id: ModelId, rows: FeatureValues[]) => request<BatchPredictionResponse>('/predict/batch', json({ model_id, rows })),
  predictCsv: (model_id: ModelId, file: File) => { const form = new FormData(); form.append('file', file); return request<BatchPredictionResponse>(`/predict/batch-csv?model_id=${model_id}`, { method: 'POST', body: form }) },
  startBatchCsvJob: (model_id: ModelId, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<BatchJobStatus>(`/predict/batch-csv/jobs?model_id=${model_id}`, { method: 'POST', body: form })
  },
  batchCsvJobStatus: (job_id: string) => request<BatchJobStatus>(`/predict/batch-csv/jobs/${encodeURIComponent(job_id)}`),
  batchCsvDownloadUrl: (job_id: string) => `/api/predict/batch-csv/jobs/${encodeURIComponent(job_id)}/download`,
}
