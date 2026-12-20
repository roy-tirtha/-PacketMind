export type DeviceKind = 'gateway' | 'switch' | 'server' | 'workstation' | 'sensor' | 'cloud'

export type Device = {
  id: string
  name: string
  role: string
  address: string
  mac: string
  x: number
  y: number
  pos3d: [number, number, number]
  kind: DeviceKind
  detail: string
}

export type TrafficClassification = 'Normal' | 'Suspicious' | 'Malicious'

export type Flow = {
  id: string
  from: string
  to: string
  protocol: 'HTTPS' | 'DNS' | 'MQTT' | 'SSH' | 'HTTP' | 'TCP-SYN'
  port: number
  bytes: number
  duration: number
  packets: number
  synRatio: number
  flags: string
  category: 'Web' | 'Infrastructure' | 'IoT' | 'Administration' | 'Scan' | 'Flood' | 'Exfiltration'
  classification: TrafficClassification
  color: string
  summary: string
}

export type Scenario = {
  id: string
  label: string
  caption: string
  mode: 'normal' | 'malicious'
  description: string
  flows: Flow[]
}

export const CLASSIFICATION_COLORS: Record<TrafficClassification, string> = {
  Normal: '#4fd1b5',
  Suspicious: '#eab65d',
  Malicious: '#ef6868',
}

export const PROTOCOL_COLORS: Record<Flow['protocol'], string> = {
  HTTPS: '#4fd1b5',
  HTTP: '#64d2e6',
  DNS: '#eab65d',
  MQTT: '#9b8df2',
  SSH: '#5ea8f5',
  'TCP-SYN': '#ef6868',
}

export const devices: Device[] = [
  {
    id: 'internet',
    name: 'Public network',
    role: 'External WAN',
    address: '203.0.113.8',
    mac: '00:53:00:a1:08:01',
    x: 480,
    y: 74,
    pos3d: [0, 1.45, -3.7],
    kind: 'cloud',
    detail: 'Simulated external internet boundary (RFC 5737 documentation range). Originates inbound traffic and receives outbound requests.',
  },
  {
    id: 'gateway',
    name: 'Edge gateway',
    role: 'Layer-3 router',
    address: '192.0.2.1',
    mac: '00:53:00:b2:01:01',
    x: 480,
    y: 196,
    pos3d: [0, 0.34, -1.75],
    kind: 'gateway',
    detail: 'Dual-homed edge router performing NAT, ingress filtering, and L3 packet forwarding between WAN and the internal switch.',
  },
  {
    id: 'switch',
    name: 'Core switch',
    role: 'Layer-2 switch',
    address: '192.0.2.2',
    mac: '00:53:00:c3:02:01',
    x: 480,
    y: 306,
    pos3d: [0, 0.24, 0.3],
    kind: 'switch',
    detail: 'Managed 8-port Layer-2 distribution switch interconnecting internal servers, workstations, and IoT sensors.',
  },
  {
    id: 'web',
    name: 'Web server',
    role: 'Application host',
    address: '192.0.2.20',
    mac: '00:53:00:d4:20:01',
    x: 205,
    y: 356,
    pos3d: [-3.15, 0.44, 0.95],
    kind: 'server',
    detail: 'Serves HTTPS/HTTP application endpoints on ports 443 and 80 inside the campus DMZ segment.',
  },
  {
    id: 'laptop',
    name: 'Analyst laptop',
    role: 'Workstation',
    address: '192.0.2.42',
    mac: '00:53:00:e5:42:01',
    x: 755,
    y: 356,
    pos3d: [3.15, 0.26, 0.95],
    kind: 'workstation',
    detail: 'Client workstation generating encrypted web browsing, name lookups, and SSH administration sessions.',
  },
  {
    id: 'sensor',
    name: 'Sensor array',
    role: 'IoT telemetry',
    address: '192.0.2.61',
    mac: '00:53:00:f6:61:01',
    x: 332,
    y: 462,
    pos3d: [-1.85, 0.26, 2.75],
    kind: 'sensor',
    detail: 'Environmental telemetry hub publishing lightweight periodic MQTT frames over port 1883.',
  },
  {
    id: 'dns',
    name: 'DNS resolver',
    role: 'Name service',
    address: '192.0.2.53',
    mac: '00:53:00:a7:53:01',
    x: 628,
    y: 462,
    pos3d: [1.85, 0.44, 2.75],
    kind: 'server',
    detail: 'Internal recursive DNS resolver answering UDP/TCP port 53 queries for workstations and servers.',
  },
]

export const physicalBackboneLinks: [string, string][] = [
  ['internet', 'gateway'],
  ['gateway', 'switch'],
  ['switch', 'web'],
  ['switch', 'laptop'],
  ['switch', 'sensor'],
  ['switch', 'dns'],
]

const makeFlow = (
  id: string,
  from: string,
  to: string,
  protocol: Flow['protocol'],
  port: number,
  bytes: number,
  duration: number,
  packets: number,
  synRatio: number,
  flags: string,
  category: Flow['category'],
  classification: TrafficClassification,
  color: string,
  summary: string,
): Flow => ({
  id,
  from,
  to,
  protocol,
  port,
  bytes,
  duration,
  packets,
  synRatio,
  flags,
  category,
  classification,
  color,
  summary,
})

export const scenarios: Scenario[] = [
  {
    id: 'campus',
    label: 'Campus morning',
    caption: 'Normal baseline activity',
    mode: 'normal',
    description: 'Baseline benign browsing, switch forwarding, DNS lookups, and periodic IoT telemetry.',
    flows: [
      makeFlow('PM-101', 'laptop', 'switch', 'HTTPS', 443, 18240, 1.8, 22, 0.09, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Encrypted TLS session from analyst workstation to core switch.'),
      makeFlow('PM-102', 'switch', 'gateway', 'HTTPS', 443, 18240, 1.8, 22, 0.09, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Forwarded workstation TLS flow toward edge router.'),
      makeFlow('PM-103', 'gateway', 'internet', 'HTTPS', 443, 18240, 1.8, 22, 0.09, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Egress TLS request leaving the edge gateway to WAN.'),
      makeFlow('PM-104', 'laptop', 'dns', 'DNS', 53, 392, 0.06, 2, 0.0, 'UDP-QUERY', 'Infrastructure', 'Normal', '#eab65d', 'Standard domain lookup pair (query + A-record reply).'),
      makeFlow('PM-105', 'sensor', 'switch', 'MQTT', 1883, 1180, 2.4, 8, 0.12, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Steady low-bandwidth sensor telemetry publish.'),
      makeFlow('PM-106', 'switch', 'web', 'HTTP', 80, 6420, 0.42, 10, 0.1, 'SYN+ACK', 'Web', 'Normal', '#64d2e6', 'Internal health-check and static page fetch.'),
    ],
  },
  {
    id: 'services',
    label: 'Service traffic',
    caption: 'Server & admin operations',
    mode: 'normal',
    description: 'Inbound web requests, resolver lookups, and an interactive SSH maintenance session.',
    flows: [
      makeFlow('PM-201', 'internet', 'gateway', 'HTTPS', 443, 26480, 2.1, 30, 0.07, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Inbound HTTPS client workload arriving at the edge router.'),
      makeFlow('PM-202', 'gateway', 'switch', 'HTTPS', 443, 26480, 2.1, 30, 0.07, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Routed TLS traffic distributed across the core switch.'),
      makeFlow('PM-203', 'switch', 'web', 'HTTPS', 443, 26480, 2.1, 30, 0.07, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Delivered TLS application flow to web server.'),
      makeFlow('PM-204', 'web', 'dns', 'DNS', 53, 524, 0.08, 4, 0.0, 'UDP-QUERY', 'Infrastructure', 'Normal', '#eab65d', 'Upstream hostname resolution from web server.'),
      makeFlow('PM-205', 'laptop', 'web', 'SSH', 22, 3120, 6.4, 28, 0.04, 'ACK+PSH', 'Administration', 'Normal', '#5ea8f5', 'Authorized long-lived interactive SSH administration channel.'),
    ],
  },
  {
    id: 'iot',
    label: 'Sensor burst',
    caption: 'Periodic telemetry wave',
    mode: 'normal',
    description: 'High-frequency small MQTT payloads illustrating bursty benign IoT behavior.',
    flows: [
      makeFlow('PM-301', 'sensor', 'switch', 'MQTT', 1883, 620, 0.9, 6, 0.16, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Sensor node telemetry burst batch A.'),
      makeFlow('PM-302', 'sensor', 'switch', 'MQTT', 1883, 740, 1.1, 7, 0.14, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Sensor node telemetry burst batch B.'),
      makeFlow('PM-303', 'switch', 'web', 'MQTT', 1883, 1360, 1.4, 12, 0.08, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Aggregated telemetry forwarded to ingestion host.'),
      makeFlow('PM-304', 'laptop', 'dns', 'DNS', 53, 278, 0.04, 2, 0.0, 'UDP-QUERY', 'Infrastructure', 'Normal', '#eab65d', 'Routine DNS lookup during telemetry inspection.'),
      makeFlow('PM-305', 'gateway', 'internet', 'HTTPS', 443, 4820, 0.7, 9, 0.11, 'SYN+ACK', 'Web', 'Normal', '#4fd1b5', 'Summary digest sync to external endpoint.'),
    ],
  },
  {
    id: 'portscan',
    label: 'Port scan & exfil',
    caption: 'Malicious reconnaissance + staging',
    mode: 'malicious',
    description: 'Simulated attack scenario combining external port probing, SSH brute force, and suspicious outbound staging.',
    flows: [
      makeFlow('PM-401', 'internet', 'gateway', 'TCP-SYN', 22, 1920, 0.18, 32, 0.94, 'SYN-ONLY', 'Scan', 'Malicious', '#ef6868', 'High SYN-ratio rapid port sweep targeting edge services.'),
      makeFlow('PM-402', 'gateway', 'switch', 'TCP-SYN', 8080, 1440, 0.14, 24, 0.92, 'SYN+RST', 'Scan', 'Malicious', '#ef6868', 'Lateral port enumeration across internal switch ports.'),
      makeFlow('PM-403', 'switch', 'web', 'SSH', 22, 4280, 0.85, 48, 0.68, 'SYN+RST', 'Scan', 'Malicious', '#ef6868', 'Repeated failed SSH authentication burst against web host.'),
      makeFlow('PM-404', 'web', 'gateway', 'HTTPS', 8443, 68400, 1.2, 54, 0.15, 'PSH+ACK', 'Exfiltration', 'Suspicious', '#eab65d', 'Unusually large outbound transfer on non-standard port 8443.'),
      makeFlow('PM-405', 'laptop', 'dns', 'DNS', 53, 410, 0.05, 2, 0.0, 'UDP-QUERY', 'Infrastructure', 'Normal', '#4fd1b5', 'Normal workstation DNS lookup amidst attack activity.'),
      makeFlow('PM-406', 'sensor', 'switch', 'MQTT', 1883, 880, 1.9, 6, 0.16, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Unaffected normal sensor telemetry frame.'),
    ],
  },
  {
    id: 'ddos',
    label: 'DDoS SYN flood',
    caption: 'Malicious volumetric saturation',
    mode: 'malicious',
    description: 'High-packet-rate SYN flood targeting the edge router and web server alongside benign background flows.',
    flows: [
      makeFlow('PM-501', 'internet', 'gateway', 'TCP-SYN', 443, 14400, 0.12, 240, 0.98, 'SYN-FLOOD', 'Flood', 'Malicious', '#ef6868', 'Volumetric half-open SYN burst overwhelming WAN ingress.'),
      makeFlow('PM-502', 'gateway', 'switch', 'TCP-SYN', 443, 12900, 0.12, 215, 0.97, 'SYN-FLOOD', 'Flood', 'Malicious', '#ef6868', 'Flood spillover crossing core distribution switch.'),
      makeFlow('PM-503', 'switch', 'web', 'TCP-SYN', 443, 11880, 0.14, 198, 0.96, 'SYN-FLOOD', 'Flood', 'Malicious', '#ef6868', 'Target web server experiencing SYN queue saturation.'),
      makeFlow('PM-504', 'internet', 'dns', 'DNS', 53, 9600, 0.25, 96, 0.45, 'UDP-AMPLIFY', 'Flood', 'Suspicious', '#eab65d', 'Elevated DNS query burst resembling amplification probe.'),
      makeFlow('PM-505', 'laptop', 'switch', 'HTTPS', 443, 8240, 1.6, 14, 0.08, 'SYN+ACK+PSH', 'Web', 'Normal', '#4fd1b5', 'Benign analyst session competing for switch bandwidth.'),
      makeFlow('PM-506', 'sensor', 'switch', 'MQTT', 1883, 640, 2.2, 6, 0.16, 'PSH+ACK', 'IoT', 'Normal', '#9b8df2', 'Periodic sensor heartbeat frame.'),
    ],
  },
]

export const deviceById = (id: string) => devices.find(device => device.id === id)!

export const formatBytes = (bytes: number) => (bytes >= 1000 ? `${(bytes / 1000).toFixed(1)} KB` : `${bytes} B`)

export type ExtractedFlowFeatures = {
  byteRate: number
  packetRate: number
  bytesPerPacket: number
  synRatio: number
  portRiskScore: number
  normalized: {
    byteRate: number
    packetRate: number
    bytesPerPacket: number
    synRatio: number
    portRisk: number
  }
}

export function computeFlowFeatures(flow: Pick<Flow, 'bytes' | 'duration' | 'packets' | 'synRatio' | 'port'>): ExtractedFlowFeatures {
  const safeDuration = Math.max(flow.duration, 0.02)
  const safePackets = Math.max(flow.packets, 1)
  const byteRate = flow.bytes / safeDuration
  const packetRate = safePackets / safeDuration
  const bytesPerPacket = flow.bytes / safePackets
  const commonPorts = new Set([80, 443, 53, 1883])
  const portRiskScore = commonPorts.has(flow.port) ? 0.12 : flow.port === 22 ? 0.52 : 0.78

  return {
    byteRate,
    packetRate,
    bytesPerPacket,
    synRatio: flow.synRatio,
    portRiskScore,
    normalized: {
      byteRate: Math.min(1, Math.log10(Math.max(byteRate, 10)) / 5.2),
      packetRate: Math.min(1, Math.log10(Math.max(packetRate, 1)) / 3.4),
      bytesPerPacket: Math.min(1, bytesPerPacket / 1400),
      synRatio: Math.min(1, Math.max(0, flow.synRatio)),
      portRisk: portRiskScore,
    },
  }
}

export type SimulatedPrediction = {
  label: TrafficClassification
  confidence: number
  anomalyScore: number
  contributions: { feature: string; weight: number; valueLabel: string }[]
}

/**
 * Deterministic educational classifier simulator for interactive frontend walkthroughs.
 * Explicitly NOT a trained backend ML model.
 */
export function simulateFlowClassification(flow: Pick<Flow, 'bytes' | 'duration' | 'packets' | 'synRatio' | 'port'>): SimulatedPrediction {
  const features = computeFlowFeatures(flow)
  const synWeight = features.normalized.synRatio * 0.44
  const rateWeight = features.normalized.packetRate * 0.28
  const portWeight = features.normalized.portRisk * 0.18
  const burstWeight = features.normalized.byteRate * 0.1
  const anomalyScore = Math.min(0.99, Math.max(0.02, synWeight + rateWeight + portWeight + burstWeight - 0.08))

  let label: TrafficClassification = 'Normal'
  if (anomalyScore >= 0.62) label = 'Malicious'
  else if (anomalyScore >= 0.4) label = 'Suspicious'

  const distanceFromThreshold = Math.abs(anomalyScore - (label === 'Normal' ? 0.4 : 0.62))
  const confidence = Math.min(0.98, Math.max(0.55, 0.62 + distanceFromThreshold * 0.85))

  return {
    label,
    confidence,
    anomalyScore,
    contributions: [
      { feature: 'SYN flag ratio', weight: synWeight, valueLabel: `${Math.round(features.synRatio * 100)}%` },
      { feature: 'Packet rate (pkt/s)', weight: rateWeight, valueLabel: `${features.packetRate.toFixed(1)}/s` },
      { feature: 'Port profile', weight: portWeight, valueLabel: `:${flow.port}` },
      { feature: 'Byte throughput', weight: burstWeight, valueLabel: `${formatBytes(Math.round(features.byteRate))}/s` },
    ],
  }
}

export type ReferenceModelSpec = {
  id: 'logreg' | 'dtree' | 'rforest'
  name: string
  family: string
  provenance: 'synthetic-reference'
  accuracy: number
  precision: number
  recall: number
  f1: number
  latencyMs: number
  confusionMatrix: [[number, number], [number, number]] // [[TN, FP], [FN, TP]]
  strengths: string
  tradeoff: string
}

/**
 * Synthetic reference benchmark data used purely to demonstrate how PacketMind renders
 * model comparisons and confusion matrices before backend scikit-learn runs are connected.
 */
export const referenceBenchmarkModels: ReferenceModelSpec[] = [
  {
    id: 'logreg',
    name: 'Logistic Regression',
    family: 'Linear baseline',
    provenance: 'synthetic-reference',
    accuracy: 0.884,
    precision: 0.851,
    recall: 0.822,
    f1: 0.836,
    latencyMs: 0.4,
    confusionMatrix: [
      [412, 38],
      [46, 214],
    ],
    strengths: 'Fast inference and transparent linear feature weights.',
    tradeoff: 'Misses non-linear port + burst threshold interactions.',
  },
  {
    id: 'dtree',
    name: 'Decision Tree',
    family: 'Rule hierarchy',
    provenance: 'synthetic-reference',
    accuracy: 0.931,
    precision: 0.912,
    recall: 0.908,
    f1: 0.91,
    latencyMs: 0.6,
    confusionMatrix: [
      [427, 23],
      [24, 236],
    ],
    strengths: 'Captures sharp protocol/port splits with readable rules.',
    tradeoff: 'Single tree can overfit rare traffic bursts without pruning.',
  },
  {
    id: 'rforest',
    name: 'Random Forest',
    family: 'Bagged ensemble',
    provenance: 'synthetic-reference',
    accuracy: 0.962,
    precision: 0.954,
    recall: 0.946,
    f1: 0.95,
    latencyMs: 2.1,
    confusionMatrix: [
      [438, 12],
      [14, 246],
    ],
    strengths: 'Strongest generalization across mixed scan, flood, and normal flows.',
    tradeoff: 'Higher memory footprint and slightly slower per-flow scoring.',
  },
]
