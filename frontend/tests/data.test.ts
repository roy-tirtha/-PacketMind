import { describe, expect, it } from 'vitest'
import { devices, formatBytes, scenarios } from '../src/data'

describe('deterministic demonstration topology', () => {
  it('keeps every flow attached to real devices with unique IDs', () => {
    const ids = new Set(devices.map(device => device.id))
    expect(ids.size).toBe(devices.length)
    for (const scenario of scenarios) {
      const flowIds = new Set(scenario.flows.map(flow => flow.id))
      expect(flowIds.size).toBe(scenario.flows.length)
      for (const flow of scenario.flows) {
        expect(ids.has(flow.from)).toBe(true)
        expect(ids.has(flow.to)).toBe(true)
        expect(flow.bytes).toBeGreaterThan(0)
        expect(flow.duration).toBeGreaterThan(0)
      }
    }
  })

  it('formats the byte values shown in inspectors and tables', () => {
    expect(formatBytes(392)).toBe('392 B')
    expect(formatBytes(18240)).toBe('18.2 KB')
  })
})
