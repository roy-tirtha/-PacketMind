import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import { deviceById, devices, type Flow, type Scenario } from './data'

type Props = {
  scenario: Scenario
  selectedId: string | null
  selectedType: 'device' | 'flow' | null
  onSelect: (type: 'device' | 'flow', id: string) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function DeviceGlyph({ kind }: { kind: string }) {
  switch (kind) {
    case 'cloud': return <path d="M-14 5h28a8 8 0 0 0 1-16 11 11 0 0 0-21-2 9 9 0 0 0-8 18Z" />
    case 'gateway': return <><rect x="-16" y="-11" width="32" height="22" rx="5" /><path d="M-9 3h18M-9-3h8" /><circle cx="10" cy="-4" r="1" fill="currentColor" /></>
    case 'workstation': return <><rect x="-15" y="-13" width="30" height="21" rx="3" /><path d="M-7 15h14M0 8v7" /></>
    case 'sensor': return <><circle cx="0" cy="2" r="5" /><path d="M-11-6a16 16 0 0 1 22 0M-16-12a23 23 0 0 1 32 0M0 7v7" /></>
    default: return <><rect x="-13" y="-15" width="26" height="30" rx="4" /><path d="M-7-6h14M-7 1h14M-7 8h7" /></>
  }
}

function Packet({ flow, index, phase, onSelect, selected }: { flow: Flow, index: number, phase: number, onSelect: () => void, selected: boolean }) {
  const from = deviceById(flow.from)
  const to = deviceById(flow.to)
  const t = (phase * (0.36 + index * 0.035) + index * 0.31) % 1
  const x = from.x + (to.x - from.x) * t
  const y = from.y + (to.y - from.y) * t
  return <g className="packet-hit" onClick={onSelect} role="button" tabIndex={0} aria-label={`Inspect packet ${flow.id}`} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect() } }}>
    <circle cx={x} cy={y} r="17" fill="transparent" />
    <circle cx={x} cy={y} r={selected ? 11 : 8} fill={flow.color} opacity=".18" />
    <circle cx={x} cy={y} r={selected ? 6 : 4} fill={flow.color} />
    <circle cx={x} cy={y} r="2" fill="#fff" />
  </g>
}

export default function NetworkScene({ scenario, selectedId, selectedType, onSelect }: Props) {
  const [zoom, setZoom] = useState(1)
  const [angle, setAngle] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [phase, setPhase] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const drag = useRef<{ x: number, angle: number } | null>(null)
  const lastFrame = useRef<number | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReducedMotion(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    if (!playing || reducedMotion) return
    let frame = 0
    const animate = (now: number) => {
      if (lastFrame.current !== null) setPhase(value => value + Math.min(now - lastFrame.current!, 50) * 0.00018 * speed)
      lastFrame.current = now
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => { cancelAnimationFrame(frame); lastFrame.current = null }
  }, [playing, reducedMotion, speed])

  const reset = () => { setZoom(1); setAngle(0) }
  return <div className="scene-shell">
    <div className="scene-topline"><span className="live-dot" /> SIMULATED NETWORK <span className="scene-topline-right">6 DEVICES <span>·</span> {scenario.flows.length} FLOWS</span></div>
    <svg className="network-svg" viewBox="0 0 960 550" role="img" aria-label={`Interactive network topology: ${scenario.label}`} onWheel={event => { setZoom(value => clamp(value + (event.deltaY < 0 ? 0.08 : -0.08), 0.7, 1.45)) }} onPointerDown={event => { if (!(event.target as Element).closest('.device,.packet-hit')) { drag.current = { x: event.clientX, angle }; event.currentTarget.setPointerCapture(event.pointerId) } }} onPointerMove={event => { if (drag.current) setAngle(clamp(drag.current.angle + (event.clientX - drag.current.x) * 0.2, -24, 24)) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
      <defs>
        <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M 34 0 L 0 0 0 34" fill="none" stroke="#294353" strokeWidth=".65" opacity=".55" /></pattern>
        <radialGradient id="halo"><stop stopColor="#235d65" stopOpacity=".48" /><stop offset="1" stopColor="#152434" stopOpacity="0" /></radialGradient>
        <linearGradient id="ground" x2="1" y2="1"><stop stopColor="#1c3342" /><stop offset="1" stopColor="#152332" /></linearGradient>
      </defs>
      <rect width="960" height="550" fill="url(#ground)" />
      <rect width="960" height="550" fill="url(#grid)" />
      <ellipse cx="480" cy="280" rx="380" ry="240" fill="url(#halo)" />
      <circle cx="480" cy="265" r="182" fill="none" stroke="#385364" strokeDasharray="3 9" opacity=".55" />
      <circle cx="480" cy="265" r="262" fill="none" stroke="#385364" strokeDasharray="3 12" opacity=".28" />
      <g transform={`translate(480 265) scale(${zoom}) rotate(${angle}) translate(-480 -265)`}>
        {scenario.flows.map((flow, index) => { const from = deviceById(flow.from); const to = deviceById(flow.to); return <g key={flow.id}>
          <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={flow.color} strokeWidth="11" opacity=".045" />
          <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={flow.color} strokeWidth="1.5" strokeDasharray={index % 2 ? '4 6' : undefined} opacity=".52" />
        </g> })}
        {scenario.flows.map((flow, index) => <Packet key={flow.id} flow={flow} index={index} phase={phase} onSelect={() => onSelect('flow', flow.id)} selected={selectedType === 'flow' && selectedId === flow.id} />)}
        {devices.map(device => <g key={device.id} className={`device ${selectedType === 'device' && selectedId === device.id ? 'selected' : ''}`} onClick={() => onSelect('device', device.id)} role="button" tabIndex={0} aria-label={`Inspect ${device.name}`} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect('device', device.id) } }}>
          <circle cx={device.x} cy={device.y} r="40" fill="#142635" stroke="#5e8990" strokeWidth="1" />
          <circle cx={device.x} cy={device.y} r="30" fill="#263f4c" stroke={device.id === 'gateway' ? '#7de0cd' : '#638b96'} strokeWidth="1.5" />
          <g transform={`translate(${device.x} ${device.y})`} className="device-glyph"><DeviceGlyph kind={device.kind} /></g>
          <text x={device.x} y={device.y + 59} textAnchor="middle" className="device-label">{device.name}</text>
          <circle cx={device.x + 27} cy={device.y - 27} r="4" fill="#7de0cd" stroke="#142635" strokeWidth="2" />
        </g>)}
      </g>
      <path d="M20 45V20h25 M915 20h25v25 M20 505v25h25 M915 530h25v-25" fill="none" stroke="#8097a0" strokeWidth="1" opacity=".45" />
    </svg>
    <div className="scene-bottom">
      <div className="scene-controls" aria-label="Network view controls">
        <button aria-label={playing ? 'Pause packets' : 'Play packets'} onClick={() => setPlaying(value => !value)}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <span className="control-divider" />
        <button aria-label="Zoom out" onClick={() => setZoom(value => clamp(value - 0.12, 0.7, 1.45))}><Minus size={16} /></button>
        <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
        <button aria-label="Zoom in" onClick={() => setZoom(value => clamp(value + 0.12, 0.7, 1.45))}><Plus size={16} /></button>
        <span className="control-divider" />
        <button aria-label="Rotate left" onClick={() => setAngle(value => clamp(value - 8, -24, 24))}><RotateCcw size={16} /></button>
        <button aria-label="Rotate right" onClick={() => setAngle(value => clamp(value + 8, -24, 24))}><RotateCcw size={16} style={{ transform: 'scaleX(-1)' }} /></button>
        <button aria-label="Reset camera" onClick={reset}><Maximize2 size={16} /></button>
      </div>
      <label className="speed-control">SPEED <input type="range" min="0.5" max="2" step="0.5" value={speed} onChange={event => setSpeed(Number(event.target.value))} aria-label="Packet speed" /> {speed}×</label>
    </div>
  </div>
}
