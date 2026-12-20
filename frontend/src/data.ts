export type Device = {
  id: string
  name: string
  role: string
  address: string
  x: number
  y: number
  kind: 'gateway' | 'server' | 'workstation' | 'sensor' | 'cloud'
  detail: string
}

export type Flow = {
  id: string
  from: string
  to: string
  protocol: 'HTTPS' | 'DNS' | 'MQTT' | 'SSH' | 'HTTP'
  port: number
  bytes: number
  duration: number
  category: 'Web' | 'Infrastructure' | 'IoT' | 'Administration'
  color: string
}

export type Scenario = {
  id: string
  label: string
  caption: string
  description: string
  flows: Flow[]
}

export const devices: Device[] = [
  { id: 'internet', name: 'Public network', role: 'External endpoint', address: '203.0.113.8', x: 480, y: 74, kind: 'cloud', detail: 'A simulated external endpoint. The address is reserved for documentation.' },
  { id: 'gateway', name: 'Edge gateway', role: 'Traffic junction', address: '192.0.2.1', x: 480, y: 222, kind: 'gateway', detail: 'Routes the sample flows between internal devices and the public network.' },
  { id: 'web', name: 'Web server', role: 'Application host', address: '192.0.2.20', x: 218, y: 350, kind: 'server', detail: 'Serves the simulated web requests in this topology.' },
  { id: 'laptop', name: 'Analyst laptop', role: 'User device', address: '192.0.2.42', x: 742, y: 350, kind: 'workstation', detail: 'Generates browsing, DNS, and administration traffic.' },
  { id: 'sensor', name: 'Sensor array', role: 'IoT device', address: '192.0.2.61', x: 358, y: 455, kind: 'sensor', detail: 'Sends small periodic telemetry messages.' },
  { id: 'dns', name: 'DNS resolver', role: 'Infrastructure', address: '192.0.2.53', x: 618, y: 455, kind: 'server', detail: 'Answers the sample domain lookups.' },
]

const flow = (id: string, from: string, to: string, protocol: Flow['protocol'], port: number, bytes: number, duration: number, category: Flow['category'], color: string): Flow =>
  ({ id, from, to, protocol, port, bytes, duration, category, color })

export const scenarios: Scenario[] = [
  {
    id: 'campus', label: 'Campus morning', caption: 'Everyday network activity',
    description: 'A reproducible illustration of normal browsing, name resolution, and sensor telemetry.',
    flows: [
      flow('PM-101', 'laptop', 'gateway', 'HTTPS', 443, 18240, 1.8, 'Web', '#7de0cd'),
      flow('PM-102', 'gateway', 'internet', 'HTTPS', 443, 18240, 1.8, 'Web', '#7de0cd'),
      flow('PM-103', 'laptop', 'dns', 'DNS', 53, 392, 0.06, 'Infrastructure', '#e9bc6b'),
      flow('PM-104', 'sensor', 'gateway', 'MQTT', 1883, 1180, 2.4, 'IoT', '#ad9af3'),
      flow('PM-105', 'gateway', 'web', 'HTTP', 80, 6420, 0.42, 'Web', '#7de0cd'),
    ],
  },
  {
    id: 'services', label: 'Service traffic', caption: 'Server and resolver activity',
    description: 'A different route mix reveals how the same topology can carry different protocols.',
    flows: [
      flow('PM-201', 'internet', 'gateway', 'HTTPS', 443, 26480, 2.1, 'Web', '#7de0cd'),
      flow('PM-202', 'gateway', 'web', 'HTTPS', 443, 26480, 2.1, 'Web', '#7de0cd'),
      flow('PM-203', 'web', 'dns', 'DNS', 53, 524, 0.08, 'Infrastructure', '#e9bc6b'),
      flow('PM-204', 'laptop', 'web', 'SSH', 22, 3120, 6.4, 'Administration', '#f38d91'),
    ],
  },
  {
    id: 'iot', label: 'Sensor burst', caption: 'Small, frequent messages',
    description: 'This illustrative burst emphasizes packet frequency, not a trained security verdict.',
    flows: [
      flow('PM-301', 'sensor', 'gateway', 'MQTT', 1883, 620, 0.9, 'IoT', '#ad9af3'),
      flow('PM-302', 'sensor', 'gateway', 'MQTT', 1883, 740, 1.1, 'IoT', '#ad9af3'),
      flow('PM-303', 'sensor', 'web', 'MQTT', 1883, 840, 1.4, 'IoT', '#ad9af3'),
      flow('PM-304', 'laptop', 'dns', 'DNS', 53, 278, 0.04, 'Infrastructure', '#e9bc6b'),
      flow('PM-305', 'gateway', 'internet', 'HTTPS', 443, 4820, 0.7, 'Web', '#7de0cd'),
    ],
  },
]

export const deviceById = (id: string) => devices.find(device => device.id === id)!

export const formatBytes = (bytes: number) => bytes >= 1000 ? `${(bytes / 1000).toFixed(1)} KB` : `${bytes} B`
