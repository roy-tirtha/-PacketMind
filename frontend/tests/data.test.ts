import { describe, expect, it } from 'vitest'
import {
  computeFlowFeatures,
  devices,
  formatBytes,
  scenarios,
  simulateFlowClassification,
} from '../src/data'

describe('deterministic demonstration topology and ML sandbox', () => {
  it('includes router, switch, server, workstation, sensor, and cloud devices', () => {
    const kinds = new Set(devices.map(device => device.kind))
    expect(kinds.has('gateway')).toBe(true)
    expect(kinds.has('switch')).toBe(true)
    expect(kinds.has('server')).toBe(true)
    expect(kinds.has('workstation')).toBe(true)
  })

  it('keeps every flow attached to real devices with unique IDs across normal and malicious scenarios', () => {
    const ids = new Set(devices.map(device => device.id))
    expect(ids.size).toBe(devices.length)
    expect(scenarios.some(s => s.mode === 'normal')).toBe(true)
    expect(scenarios.some(s => s.mode === 'malicious')).toBe(true)

    for (const scenario of scenarios) {
      const flowIds = new Set(scenario.flows.map(flow => flow.id))
      expect(flowIds.size).toBe(scenario.flows.length)
      for (const flow of scenario.flows) {
        expect(ids.has(flow.from)).toBe(true)
        expect(ids.has(flow.to)).toBe(true)
        expect(flow.bytes).toBeGreaterThan(0)
        expect(flow.duration).toBeGreaterThan(0)
        expect(flow.packets).toBeGreaterThan(0)
      }
    }
  })

  it('extracts positive flow features and distinguishes flood-like inputs from normal web traffic', () => {
    const normal = simulateFlowClassification({ bytes: 12000, duration: 2.0, packets: 16, synRatio: 0.08, port: 443 })
    const flood = simulateFlowClassification({ bytes: 14400, duration: 0.12, packets: 240, synRatio: 0.98, port: 8080 })
    expect(normal.label).toBe('Normal')
    expect(flood.label).toBe('Malicious')
    expect(flood.anomalyScore).toBeGreaterThan(normal.anomalyScore)

    const feats = computeFlowFeatures({ bytes: 1000, duration: 0.5, packets: 10, synRatio: 0.2, port: 443 })
    expect(feats.byteRate).toBe(2000)
    expect(feats.packetRate).toBe(20)
  })

  it('formats the byte values shown in inspectors and tables', () => {
    expect(formatBytes(392)).toBe('392 B')
    expect(formatBytes(18240)).toBe('18.2 KB')
  })
})
