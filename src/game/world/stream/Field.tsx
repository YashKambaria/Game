import { roles } from '../basin/districts'
import { useGLTF } from '@react-three/drei'
import type { Library } from '../basin/ecology'
import { testing } from '../../core/mode.ts'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, TrimeshCollider, useAfterPhysicsStep, useRapier } from '@react-three/rapier'
import type { Group, FogExp2 } from 'three'
import { perimeter as outline } from '../plan/frontiers'
import { Horizon } from '../Horizon'
import { useGame } from '../../../stores/game'
import { startStream, type Area, type Stream } from './runtime'
// A single persistent perimeter. Short faces keep convex queries accurate
// at large extents and avoid rebuilding walls during a cold relocation.
function perimeter({ limit, size, basin }: Area['config']) {
  const r = limit - 3
  const points = basin
    ? outline
    : [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r],
      ]
  const vertices: number[] = [],
    indices: number[] = []
  points.forEach(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length]
    const steps = Math.ceil(Math.hypot(u - x, v - z) / size)
    for (let j = 0; j < steps; j++) {
      const k = vertices.length / 3
      for (const t of [j / steps, (j + 1) / steps]) {
        const a = x + (u - x) * t,
          b = z + (v - z) * t
        vertices.push(a, -70, b, a, 230, b)
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  })
  return [new Float32Array(vertices), new Uint32Array(indices)] as [Float32Array, Uint32Array]
}

export function Field({ area }: { area: Area }) {
  return area.config.basin ? <BasinField area={area} /> : <Tiles area={area} />
}
const costumes = roles.map((role) => '/models/' + role + '.glb')
function BasinField({ area }: { area: Area }) {
  const woods = useGLTF('/environment/woods.glb', false, false)
  const biomes = useGLTF('/environment/biomes.glb', false, false)
  const sedge = useGLTF('/environment/sedge.glb', false, false)
  const adventures = useGLTF('/environment/adventures.glb', false, false)
  const secrets = useGLTF('/environment/secrets.glb', false, true)
  const civil = useGLTF('/environment/civil.glb', false, false)
  const people = useGLTF(costumes, false, false)
  const library = useMemo(
    () => ({
      ...woods.nodes,
      ...biomes.nodes,
      ...sedge.nodes,
      ...civil.nodes,
      ...secrets.nodes,
      ...adventures.nodes,
      ...Object.fromEntries(
        people.map(({ scene, animations }, i) => [roles[i], Object.assign(scene, { animations })]),
      ),
    }),
    [woods, biomes, sedge, civil, secrets, adventures, people],
  )
  return <Tiles area={area} library={library} />
}
function Tiles({ area, library }: { area: Area; library?: Library }) {
  const { world, rapier } = useRapier()
  const walls = useMemo(() => perimeter(area.config), [area])
  const root = useRef<Group>(null!)
  const active = useRef<Stream | null>(null)
  const last = useRef(0)
  useEffect(() => {
    const stream = startStream(area, root.current, { world, rapier }, library)
    active.current = stream
    if (!testing)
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
  }, [area, world, rapier, library])
  useAfterPhysicsStep(() => active.current?.afterStep())
  useFrame(({ gl, scene, camera }, dt) => {
    const stream = active.current
    if (!stream) return
    const { paused, quality } = useGame.getState()
    stream.tick(dt, quality, paused, (scene.fog as FogExp2).density, camera.position)
    if (!testing) return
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
