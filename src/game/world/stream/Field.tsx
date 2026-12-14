import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, TrimeshCollider, useAfterPhysicsStep, useRapier } from '@react-three/rapier'
import type { Group, FogExp2 } from 'three'
import { Horizon } from '../Horizon'
import { useGame } from '../../../stores/game'
import { startStream, type Area, type Stream } from './runtime'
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

export function Field({ area }: { area: Area }) {
  const { world, rapier } = useRapier()
  const walls = useMemo(() => perimeter(area.config), [area])
  const root = useRef<Group>(null!)
  const active = useRef<Stream | null>(null)
  const last = useRef(0)
  useEffect(() => {
    const stream = startStream(area, root.current, { world, rapier })
    active.current = stream
    if (!import.meta.env.DEV)
      return () => {
        active.current = null
        stream.dispose()
      }
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyB' && !e.repeat && !e.metaKey && !e.ctrlKey && !useGame.getState().paused)
        stream.frame.grid = !stream.frame.grid
    }
    window.addEventListener('keydown', key)
    Object.assign(window, { streaming: stream.stats })
    return () => {
      window.removeEventListener('keydown', key)
      Reflect.deleteProperty(window, 'streaming')
      Reflect.deleteProperty(window, 'renderInfo')
      active.current = null
      stream.dispose()
    }
  }, [area, world, rapier])
  useAfterPhysicsStep(() => active.current?.afterStep())
  useFrame(({ gl, scene }, dt) => {
    const stream = active.current
    if (!stream) return
    const { paused, quality } = useGame.getState()
    stream.tick(dt, quality, paused, (scene.fog as FogExp2).density)
    if (!import.meta.env.DEV) return
    const now = performance.now()
    if (now - last.current < 200) return
    last.current = now
    const s = stream.stats()
    Object.assign(window, {
      renderInfo: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
    })
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    const panel = document.getElementById('stream-stats')
    if (!panel) return
    panel.hidden = paused || (!!area.config.basin && !stream.frame.grid)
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
      <Horizon follow expanded={area.config.basin} />
      <group ref={root} />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={walls} />
      </RigidBody>
    </>
  )
}
