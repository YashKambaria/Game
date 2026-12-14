import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, TrimeshCollider, useAfterPhysicsStep, useRapier } from '@react-three/rapier'
import type { Group } from 'three'
import { Hud } from '../components/ui/Hud'
import { useGame } from '../stores/game'
import { Game } from '../game/core/Game'
import { Horizon } from '../game/world/Horizon'
import { targets } from '../game/world/plan/coordinates'
import { world } from '../game/world/plan/registry'
import { createSurface, startStream, type Area, type Stream } from '../game/world/stream/runtime'
import './stream.css'

function testArea() {
  const query = new URLSearchParams(location.search)
  const param = (key: string, initial: number, min: number, max: number) => {
    const value = Number(query.get(key) ?? initial)
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : initial
  }
  const size = targets.chunk
  return createSurface(
    {
      size,
      seed: world.seed,
      limit: param('half', world.expansion[2], 256, world.bounds[2]),
      render: 2.4 * size,
      physics: 0.8 * size,
      simulation: 0.38 * size,
      lookahead: 2,
    },
    param('ceiling', 125, 55, 200),
  )
}

// A single persistent perimeter. Short faces keep convex queries accurate
// at large extents and avoid rebuilding walls during a cold relocation.
function perimeter({ limit, size }: Area['config']) {
  const radius = limit - 3,
    segments = Math.ceil((2 * radius) / size)
  const vertices: number[] = [],
    indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const from = -radius + i * ((2 * radius) / segments),
      to = -radius + (i + 1) * ((2 * radius) / segments)
    for (const sign of [-1, 1]) {
      for (const axis of [0, 1]) {
        const index = vertices.length / 3
        for (const distance of [from, to]) {
          const x = axis ? sign * radius : distance,
            z = axis ? distance : sign * radius
          vertices.push(x, -70, z, x, 230, z)
        }
        indices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2)
      }
    }
  }
  return [new Float32Array(vertices), new Uint32Array(indices)] as [Float32Array, Uint32Array]
}

function Field({ area }: { area: Area }) {
  const { world, rapier } = useRapier()
  const walls = useMemo(() => perimeter(area.config), [area])
  const root = useRef<Group>(null!)
  const active = useRef<Stream | null>(null)
  const last = useRef(0)
  useEffect(() => {
    const stream = startStream(area, root.current, { world, rapier })
    active.current = stream
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyB' && !e.repeat && !e.metaKey && !e.ctrlKey && !useGame.getState().paused)
        stream.frame.grid = !stream.frame.grid
    }
    window.addEventListener('keydown', key)
    Object.assign(window, { streaming: stream.stats })
    return () => {
      window.removeEventListener('keydown', key)
      Reflect.deleteProperty(window, 'streaming')
      active.current = null
      stream.dispose()
    }
  }, [area, world, rapier])
  useAfterPhysicsStep(() => active.current?.afterStep())
  useFrame(({ gl }, dt) => {
    const stream = active.current
    if (!stream) return
    const { paused, quality } = useGame.getState()
    stream.tick(dt, quality, paused)
    const now = performance.now()
    if (now - last.current < 200) return
    last.current = now
    const s = stream.stats()
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    const panel = document.getElementById('stream-stats')
    if (!panel) return
    panel.hidden = paused
    const fields = [
      s.failure || (s.waiting ? 'Awaiting collision' : 'Chunk ' + s.cell.join(' / ')),
      s.active + ' active · ' + s.queued + ' queued',
      s.rendered + ' draw · ' + s.physical + ' phys · ' + s.simulated + ' sim',
      s.levels.join(' / ') + '   ·   ' + Math.round(s.triangles / 1000) + 'k tris',
      'Build p50/95  ' + s.generation.p50.toFixed(1) + ' / ' + s.generation.p95.toFixed(1) + ' ms',
      Math.round(1000 / (s.frames.mean || 1)) + ' FPS · ' + s.frames.p95.toFixed(1) + ' ms p95',
      gl.info.memory.geometries + ' geo · ' + gl.info.memory.textures + ' tex',
      (s.bytes / 1048576).toFixed(1) +
        ' MiB tiles' +
        (memory ? ' · ' + Math.round(memory.usedJSHeapSize / 1048576) + ' heap' : ''),
      'B  ' + (s.grid ? 'Hide' : 'Show') + ' boundaries',
    ]
    fields.forEach((v, i) => {
      if (panel.children[i].textContent !== v) panel.children[i].textContent = v
    })
    const map = document.getElementById('stream-map') as HTMLCanvasElement
    const ctx = map.getContext('2d')!
    ctx.clearRect(0, 0, map.width, map.height)
    const [i, j] = s.cell
    for (let v = -3; v <= 3; v++)
      for (let u = -3; u <= 3; u++) {
        const tile = stream.live.get(i + u + ',' + (j + v))
        ctx.fillStyle = tile?.simulated
          ? '#f2cb79'
          : tile?.solid()
            ? '#64ceb1'
            : tile
              ? '#467880'
              : '#223e45'
        ctx.fillRect((u + 3) * 10, (v + 3) * 10, 8, 8)
      }
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(
      (s.x / area.config.size - i + 3) * 10,
      (s.z / area.config.size - j + 3) * 10,
      2.5,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }, -60)
  return (
    <>
      <Horizon follow />
      <group ref={root} />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={walls} />
      </RigidBody>
    </>
  )
}
export function StreamLab() {
  const area = useMemo(testArea, [])
  useEffect(() => {
    useGame.getState().set({ guide: false })
  }, [])
  return (
    <>
      <div className="loading">Preparing terrain</div>
      <Game surface={area.surface}>
        <Field area={area} />
      </Game>
      <Hud title="Streaming range" />
      <aside id="stream-stats">
        <strong>Preparing terrain</strong>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} />
        ))}
        <small>B Show boundaries</small>
        <canvas id="stream-map" width="70" height="70" />
      </aside>
    </>
  )
}
