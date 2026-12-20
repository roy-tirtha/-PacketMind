import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import {
  Compass,
  Crosshair,
  Eye,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  ShieldAlert,
} from 'lucide-react'
import {
  CLASSIFICATION_COLORS,
  deviceById,
  devices,
  physicalBackboneLinks,
  type Device,
  type Flow,
  type Scenario,
  type TrafficClassification,
} from './data'

type Props = {
  scenario: Scenario
  selectedId: string | null
  selectedType: 'device' | 'flow' | null
  onSelect: (type: 'device' | 'flow', id: string) => void
}

type CameraTarget = {
  azimuth: number
  polar: number
  distance: number
  targetX: number
  targetY: number
  targetZ: number
}

const DEFAULT_CAMERA: CameraTarget = {
  azimuth: 0.42,
  polar: 0.94,
  distance: 12.2,
  targetX: 0,
  targetY: 0.25,
  targetZ: 0.05,
}

const TOP_CAMERA: CameraTarget = {
  azimuth: 0.0,
  polar: 0.14,
  distance: 13.0,
  targetX: 0,
  targetY: 0.2,
  targetZ: 0.0,
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const INK_COLOR = 0x0d1a24
const UP_VEC = new THREE.Vector3(0, 1, 0)

function addInkOutline(mesh: THREE.Mesh, threshold = 24): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold)
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: INK_COLOR, transparent: true, opacity: 0.72 }),
  )
  mesh.add(line)
  return line
}

function createSoftShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  grad.addColorStop(0, 'rgba(6, 14, 20, 0.55)')
  grad.addColorStop(1, 'rgba(6, 14, 20, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function buildDeviceHardware(device: Device, shadowTex: THREE.CanvasTexture | null): THREE.Group {
  const group = new THREE.Group()
  group.position.set(device.pos3d[0], device.pos3d[1], device.pos3d[2])
  group.userData = { pickType: 'device', pickId: device.id }

  const bodyMat = new THREE.MeshStandardMaterial({
    color: device.kind === 'gateway' ? 0x265963 : device.kind === 'switch' ? 0x224a59 : 0x2a4554,
    roughness: 0.45,
    metalness: 0.18,
  })
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x162936,
    roughness: 0.55,
    metalness: 0.25,
  })
  const ledColor =
    device.kind === 'gateway'
      ? 0x4fd1b5
      : device.kind === 'switch'
        ? 0x64d2e6
        : device.kind === 'sensor'
          ? 0x9b8df2
          : device.kind === 'cloud'
            ? 0x7de0cd
            : 0xeab65d
  const ledMat = new THREE.MeshBasicMaterial({ color: ledColor })

  if (shadowTex) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -device.pos3d[1] + 0.015
    group.add(shadow)
  }

  // Selection ring resting on the bench floor
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x6df2d6,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  })
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.9, 32), ringMat)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = -device.pos3d[1] + 0.025
  ring.name = 'selection-ring'
  group.add(ring)

  if (device.kind === 'gateway') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 0.76), bodyMat)
    addInkOutline(chassis)
    group.add(chassis)

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.05), trimMat)
    visor.position.set(0, 0.02, 0.37)
    group.add(visor)

    for (let i = 0; i < 4; i++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), ledMat)
      led.position.set(-0.3 + i * 0.2, 0.02, 0.39)
      group.add(led)
    }

    for (const side of [-0.42, 0.42]) {
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.68, 8), trimMat)
      antenna.position.set(side, 0.42, -0.22)
      antenna.rotation.z = side > 0 ? -0.14 : 0.14
      addInkOutline(antenna, 30)
      group.add(antenna)

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), ledMat)
      tip.position.set(side * 1.12, 0.76, -0.22)
      group.add(tip)
    }
  } else if (device.kind === 'switch') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.7), bodyMat)
    addInkOutline(chassis)
    group.add(chassis)

    const faceplate = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.05), trimMat)
    faceplate.position.set(0, 0, 0.34)
    group.add(faceplate)

    for (let i = 0; i < 8; i++) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), trimMat)
      port.position.set(-0.56 + i * 0.16, -0.01, 0.36)
      addInkOutline(port)
      group.add(port)

      const portLed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.045), ledMat)
      portLed.position.set(-0.56 + i * 0.16, 0.055, 0.365)
      group.add(portLed)
    }
  } else if (device.kind === 'server') {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.92, 0.84), bodyMat)
    addInkOutline(tower)
    group.add(tower)

    for (let i = 0; i < 4; i++) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.05), trimMat)
      bay.position.set(0, -0.25 + i * 0.18, 0.41)
      addInkOutline(bay)
      group.add(bay)
    }

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.06), ledMat)
    beacon.position.set(0, 0.37, 0.42)
    group.add(beacon)
  } else if (device.kind === 'workstation') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.07, 0.66), bodyMat)
    base.position.set(0, -0.06, 0.06)
    addInkOutline(base)
    group.add(base)

    const keybed = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.42), trimMat)
    keybed.position.set(0, -0.015, 0.02)
    group.add(keybed)

    const lidGroup = new THREE.Group()
    lidGroup.position.set(0, -0.02, -0.25)
    lidGroup.rotation.x = -0.34
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.05), bodyMat)
    lid.position.set(0, 0.29, 0)
    addInkOutline(lid)
    lidGroup.add(lid)

    const screenMat = new THREE.MeshBasicMaterial({ color: 0x3eb8a6 })
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.46), screenMat)
    screen.position.set(0, 0.29, 0.028)
    lidGroup.add(screen)
    group.add(lidGroup)
  } else if (device.kind === 'sensor') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.22, 6), bodyMat)
    addInkOutline(plinth)
    group.add(plinth)

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 8), trimMat)
    mast.position.y = 0.32
    addInkOutline(mast)
    group.add(mast)

    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 24), ledMat)
    dish.rotation.x = Math.PI / 2.4
    dish.position.y = 0.4
    group.add(dish)

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), ledMat)
    tip.position.y = 0.62
    group.add(tip)
  } else {
    // Public WAN cloud node
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), bodyMat)
    core.name = 'cloud-core'
    addInkOutline(core, 15)
    group.add(core)

    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.022, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0x6de3cb, transparent: true, opacity: 0.6 }),
    )
    orbitRing.name = 'cloud-orbit'
    orbitRing.rotation.x = 1.15
    orbitRing.rotation.y = 0.35
    group.add(orbitRing)
  }

  return group
}

function createFlowCurve(from: Device, to: Device, index: number): THREE.QuadraticBezierCurve3 {
  const start = new THREE.Vector3(from.pos3d[0], from.pos3d[1] + 0.14, from.pos3d[2])
  const end = new THREE.Vector3(to.pos3d[0], to.pos3d[1] + 0.14, to.pos3d[2])
  const mid = start.clone().lerp(end, 0.5)
  const dir = end.clone().sub(start)
  const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize()
  const lateralOffset = ((index % 3) - 1) * 0.24
  mid.addScaledVector(perp, lateralOffset)
  mid.y += 0.45 + (index % 2) * 0.22
  return new THREE.QuadraticBezierCurve3(start, mid, end)
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse(child => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material
    if (Array.isArray(mat)) {
      mat.forEach(item => {
        if ('map' in item && item.map instanceof THREE.Texture) item.map.dispose()
        item.dispose()
      })
    } else if (mat) {
      if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose()
      mat.dispose()
    }
  })
}

export default function NetworkScene({ scenario, selectedId, selectedType, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasHostRef = useRef<HTMLDivElement | null>(null)
  const devicePillRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const packetPillRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [zoomPct, setZoomPct] = useState(100)
  const [viewMode, setViewMode] = useState<'iso' | 'top'>('iso')
  const [autoRotate, setAutoRotate] = useState(false)
  const [hoveredTarget, setHoveredTarget] = useState<{ type: 'device' | 'flow'; id: string } | null>(null)
  const [classFilter, setClassFilter] = useState<'All' | TrafficClassification>('All')
  const [webglUnsupported, setWebglUnsupported] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  // Mutable animation & camera refs to prevent React re-renders inside requestAnimationFrame
  const playingRef = useRef(playing)
  const speedRef = useRef(speed)
  const reducedMotionRef = useRef(reducedMotion)
  const autoRotateRef = useRef(autoRotate)
  const selectedRef = useRef({ id: selectedId, type: selectedType })
  const hoveredRef = useRef(hoveredTarget)
  const classFilterRef = useRef(classFilter)
  const phaseRef = useRef(0)

  const cameraTargetRef = useRef<CameraTarget>({ ...DEFAULT_CAMERA })
  const cameraCurrentRef = useRef<CameraTarget>({ ...DEFAULT_CAMERA })
  const dragRef = useRef<{ x: number; y: number; azimuth: number; polar: number; moved: boolean } | null>(null)
  const wakeRenderRef = useRef<() => void>(() => {})

  useEffect(() => {
    playingRef.current = playing
    wakeRenderRef.current()
  }, [playing])

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    reducedMotionRef.current = reducedMotion
    wakeRenderRef.current()
  }, [reducedMotion])

  useEffect(() => {
    autoRotateRef.current = autoRotate
    wakeRenderRef.current()
  }, [autoRotate])

  useEffect(() => {
    selectedRef.current = { id: selectedId, type: selectedType }
    wakeRenderRef.current()
  }, [selectedId, selectedType])

  useEffect(() => {
    hoveredRef.current = hoveredTarget
    wakeRenderRef.current()
  }, [hoveredTarget])

  useEffect(() => {
    classFilterRef.current = classFilter
    wakeRenderRef.current()
  }, [classFilter])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(media.matches)
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    }
    return undefined
  }, [])

  const applyCameraTarget = useCallback((next: Partial<CameraTarget>) => {
    const merged = { ...cameraTargetRef.current, ...next }
    merged.polar = clamp(merged.polar, 0.12, 1.38)
    merged.distance = clamp(merged.distance, 6.8, 19.5)
    cameraTargetRef.current = merged
    setZoomPct(Math.round((DEFAULT_CAMERA.distance / merged.distance) * 100))
    wakeRenderRef.current()
  }, [])

  const resetCamera = useCallback(() => {
    setViewMode('iso')
    cameraTargetRef.current = { ...DEFAULT_CAMERA }
    setZoomPct(100)
    wakeRenderRef.current()
  }, [])

  const toggleTopView = useCallback(() => {
    setViewMode(prev => {
      const nextMode = prev === 'iso' ? 'top' : 'iso'
      cameraTargetRef.current = nextMode === 'top' ? { ...TOP_CAMERA } : { ...DEFAULT_CAMERA }
      setZoomPct(Math.round((DEFAULT_CAMERA.distance / cameraTargetRef.current.distance) * 100))
      wakeRenderRef.current()
      return nextMode
    })
  }, [])

  const focusSelected = useCallback(() => {
    if (selectedType === 'device' && selectedId) {
      const device = deviceById(selectedId)
      applyCameraTarget({
        targetX: device.pos3d[0],
        targetY: device.pos3d[1],
        targetZ: device.pos3d[2],
        distance: 7.4,
        polar: 0.86,
      })
    } else if (selectedType === 'flow' && selectedId) {
      const flow = scenario.flows.find(item => item.id === selectedId)
      if (flow) {
        const a = deviceById(flow.from)
        const b = deviceById(flow.to)
        applyCameraTarget({
          targetX: (a.pos3d[0] + b.pos3d[0]) / 2,
          targetY: (a.pos3d[1] + b.pos3d[1]) / 2,
          targetZ: (a.pos3d[2] + b.pos3d[2]) / 2,
          distance: 8.4,
        })
      }
    }
  }, [applyCameraTarget, scenario.flows, selectedId, selectedType])

  // Build Three.js scene cleanly and handle scenario changes without recreating the renderer
  const sceneStateRef = useRef<{
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    renderer: THREE.WebGLRenderer
    raycaster: THREE.Raycaster
    deviceMeshes: Map<string, THREE.Group>
    flowGroup: THREE.Group
    flowEntries: {
      flow: Flow
      index: number
      curve: THREE.QuadraticBezierCurve3
      tubeMat: THREE.MeshBasicMaterial
      packets: { mesh: THREE.Object3D; offset: number; speedMult: number }[]
      primaryPacket: THREE.Object3D
    }[]
  } | null>(null)

  const buildScenarioFlows = useCallback((flows: Flow[]) => {
    const state = sceneStateRef.current
    if (!state) return

    disposeObject3D(state.flowGroup)
    state.flowGroup.clear()
    state.flowEntries = []

    const capsuleGeom = new THREE.OctahedronGeometry(0.14, 0)
    capsuleGeom.scale(0.85, 0.85, 1.75)
    const maliciousGeom = new THREE.IcosahedronGeometry(0.16, 0)
    const ringGeom = new THREE.TorusGeometry(0.24, 0.022, 6, 18)

    flows.forEach((flow, index) => {
      const from = deviceById(flow.from)
      const to = deviceById(flow.to)
      const curve = createFlowCurve(from, to, index)
      const tubeGeom = new THREE.TubeGeometry(curve, 24, 0.024, 6, false)
      const tubeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(flow.color),
        transparent: true,
        opacity: 0.34,
      })
      const tubeMesh = new THREE.Mesh(tubeGeom, tubeMat)
      tubeMesh.userData = { pickType: 'flow', pickId: flow.id }
      state.flowGroup.add(tubeMesh)

      const count = flow.classification === 'Malicious' ? 3 : flow.classification === 'Suspicious' ? 2 : 2
      const packets: { mesh: THREE.Object3D; offset: number; speedMult: number }[] = []

      for (let i = 0; i < count; i++) {
        const packetGroup = new THREE.Group()
        packetGroup.userData = { pickType: 'flow', pickId: flow.id }

        const bodyGeom = flow.classification === 'Malicious' ? maliciousGeom.clone() : capsuleGeom.clone()
        const bodyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(flow.color) })
        const body = new THREE.Mesh(bodyGeom, bodyMat)
        body.userData = { pickType: 'flow', pickId: flow.id }
        packetGroup.add(body)

        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff }),
        )
        core.userData = { pickType: 'flow', pickId: flow.id }
        packetGroup.add(core)

        if (flow.classification !== 'Normal') {
          const halo = new THREE.Mesh(
            ringGeom.clone(),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(flow.color),
              transparent: true,
              opacity: 0.7,
            }),
          )
          halo.userData = { pickType: 'flow', pickId: flow.id }
          packetGroup.add(halo)
        }

        state.flowGroup.add(packetGroup)
        packets.push({
          mesh: packetGroup,
          offset: (index * 0.27 + i / count) % 1,
          speedMult: flow.classification === 'Malicious' ? 0.56 : 0.34 + (index % 3) * 0.04,
        })
      }

      state.flowEntries.push({
        flow,
        index,
        curve,
        tubeMat,
        packets,
        primaryPacket: packets[0].mesh,
      })
    })

    capsuleGeom.dispose()
    maliciousGeom.dispose()
    ringGeom.dispose()
    wakeRenderRef.current()
  }, [])

  useEffect(() => {
    const host = canvasHostRef.current
    if (!host || typeof window === 'undefined') return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      })
    } catch {
      setWebglUnsupported(true)
      return
    }

    const adaptiveDpr = reducedMotionRef.current ? 1.25 : Math.min(window.devicePixelRatio || 1, 1.75)
    renderer.setPixelRatio(adaptiveDpr)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80)

    // Lighting tailored for crisp technical hardware readability
    const hemi = new THREE.HemisphereLight(0xcbe8e2, 0x0d1b26, 1.35)
    scene.add(hemi)
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45)
    keyLight.position.set(6, 11, 7)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0x5eead4, 0.7)
    rimLight.position.set(-7, 5, -6)
    scene.add(rimLight)

    // Isometric workbench floor grid & subtle diagnostic rings
    const floorGroup = new THREE.Group()
    const grid = new THREE.GridHelper(16, 24, 0x2f5a67, 0x1e3846)
    grid.position.y = 0
    floorGroup.add(grid)

    const innerCircle = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.63, 64),
      new THREE.MeshBasicMaterial({ color: 0x3b6f7b, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    )
    innerCircle.rotation.x = -Math.PI / 2
    innerCircle.position.y = 0.01
    floorGroup.add(innerCircle)

    const outerCircle = new THREE.Mesh(
      new THREE.RingGeometry(4.35, 4.38, 64),
      new THREE.MeshBasicMaterial({ color: 0x315966, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
    )
    outerCircle.rotation.x = -Math.PI / 2
    outerCircle.position.y = 0.01
    floorGroup.add(outerCircle)
    scene.add(floorGroup)

    // Physical backbone wiring
    const backboneMat = new THREE.MeshBasicMaterial({ color: 0x2c4e5c, transparent: true, opacity: 0.55 })
    physicalBackboneLinks.forEach(([aId, bId]) => {
      const a = deviceById(aId)
      const b = deviceById(bId)
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(a.pos3d[0], 0.04, a.pos3d[2]),
        new THREE.Vector3(b.pos3d[0], 0.04, b.pos3d[2]),
      )
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.025, 6, false), backboneMat)
      scene.add(tube)
    })

    const shadowTex = createSoftShadowTexture()
    const deviceMeshes = new Map<string, THREE.Group>()
    devices.forEach(device => {
      const hw = buildDeviceHardware(device, shadowTex)
      scene.add(hw)
      deviceMeshes.set(device.id, hw)
    })

    const flowGroup = new THREE.Group()
    scene.add(flowGroup)

    const raycaster = new THREE.Raycaster()
    sceneStateRef.current = {
      scene,
      camera,
      renderer,
      raycaster,
      deviceMeshes,
      flowGroup,
      flowEntries: [],
    }

    const resize = () => {
      const rect = host.getBoundingClientRect()
      const width = Math.max(1, rect.width)
      const height = Math.max(1, rect.height)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      wakeRenderRef.current()
    }

    resize()
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    resizeObserver?.observe(host)

    let visibleOnScreen = true
    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(entries => {
            visibleOnScreen = entries[0]?.isIntersecting ?? true
            if (visibleOnScreen) wakeRenderRef.current()
          })
        : null
    intersectionObserver?.observe(host)

    let rafId = 0
    let lastTime: number | null = null
    let dirtyFrames = 12
    const projVec = new THREE.Vector3()
    const tangentVec = new THREE.Vector3()

    const wake = () => {
      dirtyFrames = Math.max(dirtyFrames, 12)
      if (!rafId && !document.hidden && visibleOnScreen) {
        lastTime = null
        rafId = requestAnimationFrame(tick)
      }
    }
    wakeRenderRef.current = wake

    const updateScreenProjections = () => {
      const width = host.clientWidth || 1
      const height = host.clientHeight || 1

      devices.forEach(device => {
        const pill = devicePillRefs.current[device.id]
        if (!pill) return
        projVec.set(device.pos3d[0], device.pos3d[1] + (device.kind === 'server' ? 0.86 : 0.72), device.pos3d[2])
        projVec.project(camera)
        const rawX = (projVec.x * 0.5 + 0.5) * width
        const rawY = (-projVec.y * 0.5 + 0.5) * height
        const px = clamp(rawX, 58, Math.max(58, width - 58))
        const py = clamp(rawY, 54, Math.max(54, height - 58))
        const inFront = projVec.z < 1
        pill.style.left = `${px.toFixed(1)}px`
        pill.style.top = `${py.toFixed(1)}px`
        pill.style.opacity = inFront ? '1' : '0'
        pill.style.transform = 'translate(-50%, -50%)'
      })

      stateUpdatePackets: {
        const st = sceneStateRef.current
        if (!st) break stateUpdatePackets
        st.flowEntries.forEach(entry => {
          const pill = packetPillRefs.current[entry.flow.id]
          if (!pill) return
          const matchesFilter = classFilterRef.current === 'All' || entry.flow.classification === classFilterRef.current
          if (!matchesFilter) {
            pill.style.opacity = '0'
            pill.style.pointerEvents = 'none'
            return
          }
          projVec.copy(entry.primaryPacket.position)
          projVec.y += 0.28
          projVec.project(camera)
          const rawX = (projVec.x * 0.5 + 0.5) * width
          const rawY = (-projVec.y * 0.5 + 0.5) * height
          const px = clamp(rawX, 46, Math.max(46, width - 46))
          const py = clamp(rawY, 52, Math.max(52, height - 56))
          const inFront = projVec.z < 1
          pill.style.left = `${px.toFixed(1)}px`
          pill.style.top = `${py.toFixed(1)}px`
          pill.style.opacity = inFront ? '1' : '0'
          pill.style.pointerEvents = inFront ? 'auto' : 'none'
          pill.style.transform = 'translate(-50%, -100%)'
        })
      }
    }

    const tick = (now: number) => {
      rafId = 0
      if (document.hidden || !visibleOnScreen) return

      const dt = lastTime === null ? 0.016 : Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const activeAnim = playingRef.current && !reducedMotionRef.current
      if (activeAnim) {
        phaseRef.current += dt * 0.55 * speedRef.current
        if (autoRotateRef.current && !dragRef.current) {
          cameraTargetRef.current.azimuth += dt * 0.14
        }
      }

      // Smooth damped camera transition
      const cur = cameraCurrentRef.current
      const tgt = cameraTargetRef.current
      const lerpAmt = reducedMotionRef.current ? 1 : Math.min(1, dt * 10)
      cur.azimuth += (tgt.azimuth - cur.azimuth) * lerpAmt
      cur.polar += (tgt.polar - cur.polar) * lerpAmt
      cur.distance += (tgt.distance - cur.distance) * lerpAmt
      cur.targetX += (tgt.targetX - cur.targetX) * lerpAmt
      cur.targetY += (tgt.targetY - cur.targetY) * lerpAmt
      cur.targetZ += (tgt.targetZ - cur.targetZ) * lerpAmt

      const sinPolar = Math.sin(cur.polar)
      camera.position.set(
        cur.targetX + cur.distance * sinPolar * Math.sin(cur.azimuth),
        cur.targetY + cur.distance * Math.cos(cur.polar),
        cur.targetZ + cur.distance * sinPolar * Math.cos(cur.azimuth),
      )
      camera.lookAt(cur.targetX, cur.targetY, cur.targetZ)

      const cameraSettled =
        Math.abs(tgt.azimuth - cur.azimuth) < 0.0008 &&
        Math.abs(tgt.polar - cur.polar) < 0.0008 &&
        Math.abs(tgt.distance - cur.distance) < 0.002 &&
        Math.abs(tgt.targetX - cur.targetX) < 0.002 &&
        Math.abs(tgt.targetZ - cur.targetZ) < 0.002

      // Update device highlight rings & cloud rotation
      const sel = selectedRef.current
      const hov = hoveredRef.current
      deviceMeshes.forEach((group, id) => {
        const isSelected = sel.type === 'device' && sel.id === id
        const isHovered = hov?.type === 'device' && hov.id === id
        const isConnected =
          sel.type === 'flow' &&
          sceneStateRef.current?.flowEntries.some(
            e => e.flow.id === sel.id && (e.flow.from === id || e.flow.to === id),
          )

        const ring = group.getObjectByName('selection-ring') as THREE.Mesh | undefined
        if (ring && ring.material instanceof THREE.MeshBasicMaterial) {
          ring.material.opacity = isSelected ? 0.92 : isHovered || isConnected ? 0.55 : 0.0
          ring.material.color.setHex(isSelected ? 0x7de0cd : isConnected ? 0xeab65d : 0x9cf3df)
        }

        if (id === 'internet' && activeAnim) {
          const core = group.getObjectByName('cloud-core')
          const orbit = group.getObjectByName('cloud-orbit')
          if (core) core.rotation.y += dt * 0.28
          if (orbit) orbit.rotation.z += dt * 0.45
        }
      })

      // Update packets along curves & spotlight styling
      const state = sceneStateRef.current
      if (state) {
        state.flowEntries.forEach(entry => {
          const matchesFilter = classFilterRef.current === 'All' || entry.flow.classification === classFilterRef.current
          const isSelectedFlow = sel.type === 'flow' && sel.id === entry.flow.id
          const isHoveredFlow = hov?.type === 'flow' && hov.id === entry.flow.id
          const isConnectedToSelectedDevice =
            sel.type === 'device' && (entry.flow.from === sel.id || entry.flow.to === sel.id)
          const hasAnySelection = sel.id !== null

          let opacity = 0.36
          if (!matchesFilter) {
            opacity = 0.05
          } else if (isSelectedFlow || isHoveredFlow || isConnectedToSelectedDevice) {
            opacity = 0.95
          } else if (hasAnySelection) {
            opacity = 0.12
          }
          entry.tubeMat.opacity = opacity

          entry.packets.forEach(pkt => {
            pkt.mesh.visible = matchesFilter
            if (!matchesFilter) return
            const t = (phaseRef.current * pkt.speedMult + pkt.offset) % 1
            entry.curve.getPoint(t, pkt.mesh.position)
            entry.curve.getTangent(t, tangentVec)
            pkt.mesh.quaternion.setFromUnitVectors(UP_VEC, tangentVec)
            const scale = isSelectedFlow || isHoveredFlow ? 1.45 : isConnectedToSelectedDevice ? 1.2 : 1.0
            pkt.mesh.scale.setScalar(scale)
          })
        })
      }

      renderer.render(scene, camera)
      updateScreenProjections()

      if (dirtyFrames > 0) dirtyFrames -= 1
      if (activeAnim || !cameraSettled || dirtyFrames > 0) {
        rafId = requestAnimationFrame(tick)
      }
    }

    const onVisibilityChange = () => {
      if (!document.hidden) wake()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    wake()

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      disposeObject3D(scene)
      renderer.dispose()
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement)
      }
      sceneStateRef.current = null
    }
  }, [])

  // Rebuild flows whenever scenario changes
  useEffect(() => {
    buildScenarioFlows(scenario.flows)
  }, [buildScenarioFlows, scenario])

  // Raycast helper for clicking & hovering 3D hardware or packet meshes
  const pickFromPointer = useCallback((clientX: number, clientY: number): { type: 'device' | 'flow'; id: string } | null => {
    const state = sceneStateRef.current
    const host = canvasHostRef.current
    if (!state || !host) return null
    const rect = host.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null

    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    state.raycaster.setFromCamera(ndc, state.camera)

    const targets: THREE.Object3D[] = [...state.flowGroup.children, ...state.deviceMeshes.values()]
    const hits = state.raycaster.intersectObjects(targets, true)
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object
      while (node) {
        const data = node.userData as { pickType?: 'device' | 'flow'; pickId?: string }
        if (data.pickType && data.pickId) {
          return { type: data.pickType, id: data.pickId }
        }
        node = node.parent
      }
    }
    return null
  }, [])

  const visibleFlowStats = useMemo(() => {
    const counts: Record<TrafficClassification, number> = { Normal: 0, Suspicious: 0, Malicious: 0 }
    scenario.flows.forEach(flow => {
      counts[flow.classification] += 1
    })
    return counts
  }, [scenario.flows])

  const hoveredLabel = useMemo(() => {
    if (!hoveredTarget) return null
    if (hoveredTarget.type === 'device') {
      const dev = deviceById(hoveredTarget.id)
      return `${dev.name} · ${dev.role} (${dev.address})`
    }
    const flow = scenario.flows.find(item => item.id === hoveredTarget.id)
    if (!flow) return null
    return `${flow.id} · ${flow.protocol} :${flow.port} [${flow.classification}]`
  }, [hoveredTarget, scenario.flows])

  return (
    <div
      className="scene-shell"
      ref={containerRef}
      tabIndex={0}
      aria-label={`Interactive 3D network laboratory: ${scenario.label}`}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'q' || event.key === 'Q') {
          applyCameraTarget({ azimuth: cameraTargetRef.current.azimuth - 0.25 })
        } else if (event.key === 'e' || event.key === 'E') {
          applyCameraTarget({ azimuth: cameraTargetRef.current.azimuth + 0.25 })
        } else if (event.key === 'r' || event.key === 'R') {
          resetCamera()
        } else if (event.key === '+' || event.key === '=') {
          applyCameraTarget({ distance: cameraTargetRef.current.distance - 1.2 })
        } else if (event.key === '-') {
          applyCameraTarget({ distance: cameraTargetRef.current.distance + 1.2 })
        } else if (event.key === ' ') {
          event.preventDefault()
          setPlaying(value => !value)
        }
      }}
    >
      <div className="scene-topline">
        <span className="scene-status-group">
          <span className={`live-dot ${!playing ? 'paused' : ''} ${scenario.mode === 'malicious' ? 'alert' : ''}`} />
          <span>{playing ? '3D LIVE SIMULATION' : 'PAUSED'}</span>
          {scenario.mode === 'malicious' && (
            <span className="threat-badge">
              <ShieldAlert size={11} /> THREAT SCENARIO
            </span>
          )}
        </span>

        <div className="classification-pills" role="group" aria-label="Highlight traffic classification">
          {(['All', 'Normal', 'Suspicious', 'Malicious'] as const).map(kind => {
            const count = kind === 'All' ? scenario.flows.length : visibleFlowStats[kind]
            const active = classFilter === kind
            return (
              <button
                key={kind}
                type="button"
                className={`class-filter-pill ${active ? 'active' : ''}`}
                onClick={() => setClassFilter(kind)}
                aria-pressed={active}
              >
                {kind !== 'All' && (
                  <span className="pill-dot" style={{ background: CLASSIFICATION_COLORS[kind] }} />
                )}
                <span>{kind}</span>
                <span className="pill-count">{count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 3D WebGL Viewport + Pointer Interactions */}
      <div
        ref={canvasHostRef}
        className={`webgl-stage ${hoveredTarget ? 'pointer-hover' : ''}`}
        onWheel={event => {
          event.preventDefault()
          const delta = event.deltaY > 0 ? 0.95 : -0.95
          applyCameraTarget({ distance: cameraTargetRef.current.distance + delta })
        }}
        onPointerDown={event => {
          if ((event.target as Element).closest('.overlay-pill')) return
          dragRef.current = {
            x: event.clientX,
            y: event.clientY,
            azimuth: cameraTargetRef.current.azimuth,
            polar: cameraTargetRef.current.polar,
            moved: false,
          }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          if (dragRef.current) {
            const dx = event.clientX - dragRef.current.x
            const dy = event.clientY - dragRef.current.y
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
              dragRef.current.moved = true
            }
            applyCameraTarget({
              azimuth: dragRef.current.azimuth - dx * 0.0075,
              polar: dragRef.current.polar - dy * 0.0055,
            })
            return
          }
          const picked = pickFromPointer(event.clientX, event.clientY)
          setHoveredTarget(prev =>
            prev?.type === picked?.type && prev?.id === picked?.id ? prev : picked,
          )
        }}
        onPointerUp={event => {
          const wasDrag = dragRef.current?.moved ?? false
          dragRef.current = null
          if (!wasDrag) {
            const picked = pickFromPointer(event.clientX, event.clientY)
            if (picked) {
              onSelect(picked.type, picked.id)
            }
          }
        }}
        onPointerLeave={() => {
          dragRef.current = null
          setHoveredTarget(null)
        }}
      >
        {webglUnsupported && (
          <svg
            className="network-svg"
            viewBox="0 0 960 550"
            role="img"
            aria-label={`Network topology fallback: ${scenario.label}`}
          >
            <rect width="960" height="550" fill="#152432" />
            {scenario.flows.map(flow => {
              const from = deviceById(flow.from)
              const to = deviceById(flow.to)
              return (
                <line
                  key={flow.id}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={flow.color}
                  strokeWidth="2"
                  opacity="0.65"
                />
              )
            })}
          </svg>
        )}
      </div>

      {/* Projected 2D Callout Layer (provides crisp labels, keyboard access, & SSR DOM targets) */}
      <div className="overlay-callout-layer" aria-label="Interactive topology nodes and packets">
        {devices.map(device => {
          const isSelected = selectedType === 'device' && selectedId === device.id
          const isHovered = hoveredTarget?.type === 'device' && hoveredTarget.id === device.id
          return (
            <button
              key={device.id}
              type="button"
              ref={el => {
                devicePillRefs.current[device.id] = el
              }}
              className={`overlay-pill device-pill ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
              style={{
                left: `${(device.x / 960) * 100}%`,
                top: `${(device.y / 550) * 100}%`,
              }}
              aria-label={`Inspect ${device.name}`}
              aria-pressed={isSelected}
              onClick={() => onSelect('device', device.id)}
              onMouseEnter={() => setHoveredTarget({ type: 'device', id: device.id })}
              onMouseLeave={() => setHoveredTarget(null)}
            >
              <span className={`node-kind-tag kind-${device.kind}`} />
              <span>{device.name}</span>
            </button>
          )
        })}

        {scenario.flows.map(flow => {
          const from = deviceById(flow.from)
          const to = deviceById(flow.to)
          const isSelected = selectedType === 'flow' && selectedId === flow.id
          const isHovered = hoveredTarget?.type === 'flow' && hoveredTarget.id === flow.id
          const midX = ((from.x + to.x) / 2 / 960) * 100
          const midY = ((from.y + to.y) / 2 / 550) * 100
          return (
            <button
              key={flow.id}
              type="button"
              ref={el => {
                packetPillRefs.current[flow.id] = el
              }}
              className={`overlay-pill packet-pill class-${flow.classification.toLowerCase()} ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
              style={{ left: `${midX}%`, top: `${midY}%` }}
              aria-label={`Inspect packet ${flow.id}`}
              aria-pressed={isSelected}
              onClick={() => onSelect('flow', flow.id)}
              onMouseEnter={() => setHoveredTarget({ type: 'flow', id: flow.id })}
              onMouseLeave={() => setHoveredTarget(null)}
            >
              <span className="pill-dot" style={{ background: flow.color }} />
              <span>{flow.protocol}</span>
              {flow.classification !== 'Normal' && <span className="pill-flag">!</span>}
            </button>
          )
        })}
      </div>

      {/* Hover Tooltip Banner */}
      {hoveredLabel && (
        <div className="scene-hover-readout" role="status">
          {hoveredLabel}
        </div>
      )}

      {/* Corner Technical Reticle Marks */}
      <svg className="scene-reticle" viewBox="0 0 960 550" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M18 42V18h24 M918 18h24v24 M18 508v24h24 M918 532h24v-24"
          fill="none"
          stroke="#7ba8a4"
          strokeWidth="1.2"
          opacity="0.45"
        />
      </svg>

      {/* Bottom 3D View Controls + Speed Slider */}
      <div className="scene-bottom">
        <div className="scene-controls" role="toolbar" aria-label="Network 3D view controls">
          <button
            type="button"
            aria-label={playing ? 'Pause packets' : 'Play packets'}
            title={playing ? 'Pause packet animation' : 'Resume packet animation'}
            onClick={() => setPlaying(value => !value)}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <span className="control-divider" />
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => applyCameraTarget({ distance: cameraTargetRef.current.distance + 1.2 })}
          >
            <Minus size={15} />
          </button>
          <span className="zoom-readout" aria-label="Zoom level">
            {zoomPct}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => applyCameraTarget({ distance: cameraTargetRef.current.distance - 1.2 })}
          >
            <Plus size={15} />
          </button>
          <span className="control-divider" />
          <button
            type="button"
            aria-label="Rotate left"
            title="Orbit left (Q)"
            onClick={() => applyCameraTarget({ azimuth: cameraTargetRef.current.azimuth - 0.35 })}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            aria-label="Rotate right"
            title="Orbit right (E)"
            onClick={() => applyCameraTarget({ azimuth: cameraTargetRef.current.azimuth + 0.35 })}
          >
            <RotateCw size={15} />
          </button>
          <button
            type="button"
            aria-label={viewMode === 'iso' ? 'View from above' : 'Isometric view'}
            title={viewMode === 'iso' ? 'Top-down view' : 'Isometric 3D view'}
            className={viewMode === 'top' ? 'control-active' : ''}
            onClick={toggleTopView}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            aria-label="Turntable auto-rotate"
            title="Toggle turntable auto-rotate"
            className={autoRotate ? 'control-active' : ''}
            aria-pressed={autoRotate}
            onClick={() => setAutoRotate(value => !value)}
          >
            <Compass size={15} />
          </button>
          {selectedId && (
            <button
              type="button"
              aria-label="Focus selected"
              title="Zoom to selected item"
              onClick={focusSelected}
            >
              <Crosshair size={15} />
            </button>
          )}
          <button
            type="button"
            aria-label="Reset camera"
            title="Reset camera (R)"
            onClick={resetCamera}
          >
            <Maximize2 size={15} />
          </button>
        </div>

        <label className="speed-control">
          <span>SPEED</span>
          <input
            type="range"
            min="0.25"
            max="2.5"
            step="0.25"
            value={speed}
            onChange={event => setSpeed(Number(event.target.value))}
            aria-label="Packet speed"
          />
          <span className="speed-value">{speed.toFixed(2).replace(/\.00$/, '')}×</span>
        </label>
      </div>
    </div>
  )
}
