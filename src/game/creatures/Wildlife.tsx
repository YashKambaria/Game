import { threat } from '../../stores/adventures'
import { checkPack } from '../../stores/quests'
import { useTrial } from '../../stores/trials'
import { testing } from '../core/mode.ts'
import { arena, recoil, striking } from '../combat/session'
import { sense, spatial, shelter, type Sight } from './ecosystem'
import { bushes } from '../world/flora'
import { climate } from '../environment/climate'
import { useObservation } from '../../stores/observations'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { Group, Quaternion, Vector3 } from 'three'
import { useGame } from '../../stores/game'
import type { Area } from '../world/stream/runtime'
import { pose } from '../world/navigation/pose'
import { species } from './registry'
import { useCreature } from './asset'
import {
  cadence,
  distance,
  ecology,
  kinds,
  inView,
  population,
  type Agent,
  type Habitat,
  type Kind,
} from './wildlifeAI'
import type { Point } from '../world/plan/coordinates'

type Slot = { kind: Kind; agent?: Agent; active: boolean }
const up = new Vector3(0, 1, 0)
function Resident({
  slot,
  habitat,
  combat,
}: {
  slot: Slot
  habitat: Habitat
  combat: ReturnType<typeof arena>
}) {
  const { root, animator } = useCreature(species[slot.kind], true)
  const group = useRef<Group>(null!)
  const timer = useMemo(
    () => ({
      agent: undefined as Agent | undefined,
      t: 0,
      animation: 0,
      from: new Vector3(),
      normal: new Vector3(),
      target: new Quaternion(),
      turn: new Quaternion(),
      forward: new Vector3(),
      interval: 0.1,
    }),
    [],
  )
  useFrame(({ camera }, delta) => {
    const obj = group.current,
      agent = slot.agent,
      t = timer
    if (!obj || useGame.getState().paused) return
    if (!agent) {
      obj.visible = slot.active = false
      t.agent = undefined
      return
    }
    const w = combat.residents.get(agent)
    const { a } = agent
    const d = distance(a, camera.position)
    obj.visible = slot.active =
      inView(slot.kind, a, camera.position, pose.flying) && (w?.hp !== 0 || w.defeat > 0)
    if (!obj.visible) return
    const dt = Math.min(delta, 0.09)
    if (t.agent !== agent) {
      t.agent = agent
      t.t = t.animation = 0
      obj.position.set(a.x, a.y, a.z)
      t.from.copy(obj.position)
      animator.play(a.clip, { restart: true, force: true, fade: 0 })
      obj.rotation.set(0, a.yaw, 0)
    }
    if (w?.hp === 0) {
      const fraction = w.defeat / 0.55
      obj.scale.setScalar(fraction * (2 - fraction))
      root.rotation.z = useGame.getState().reduced ? 0 : (1 - fraction) * 0.9
      return
    }
    obj.scale.setScalar(1)
    t.t += dt
    while (t.t >= t.interval) {
      t.from.set(a.x, a.y, a.z)
      if (
        !w?.reaction &&
        ((!w?.warning && !w?.move) ||
          (slot.kind === 'wolf' && a.state === 'pursue' && a.target === (w?.prey || 'player')))
      )
        agent.update(habitat, pose, t.interval)
      t.t -= t.interval
      t.interval = cadence(d)
    }
    obj.position.lerpVectors(t.from, a, Math.min(1, t.t / t.interval))
    t.normal.set(a.dx, 1, a.dz).normalize()
    t.target.setFromUnitVectors(up, t.normal).multiply(t.turn.setFromAxisAngle(up, a.yaw))
    obj.quaternion.slerp(t.target, 1 - Math.exp(-dt * 12))
    if (w) {
      t.forward.set(0, 0, -1).applyQuaternion(obj.quaternion)
      if (w.view && dt > 0) {
        const v = w.velocity
        const alpha = 1 - Math.exp(-dt * 22)
        for (const k of ['x', 'y', 'z'] as const) {
          const rate = (obj.position[k] - w.view[k]) / dt
          v[k] += ((Math.abs(rate) < 22 ? rate : 0) - v[k]) * alpha
        }
      }
      w.view ??= { x: 0, y: 0, z: 0, yaw: 0 }
      Object.assign(w.view, obj.position)
      w.view.yaw = Math.atan2(-t.forward.x, -t.forward.z)
    }
    root.rotation.x = a.pitch
    root.rotation.z = a.roll + (w && !useGame.getState().reduced ? recoil(w) : 0)
    if (w?.reaction && !useGame.getState().reduced) root.rotation.x += recoil(w)
    if (w && striking(w, animator, dt)) return
    const clip = w?.warning ? (slot.kind === 'wolf' ? 'idle' : 'stretch') : a.clip
    if (animator.state !== clip) animator.play(clip, { next: null, force: true })
    if (a.speed) animator.matchSpeed(a.speed)
    t.animation += dt
    if (d < 25 || t.animation > 0.05) {
      animator.update(t.animation)
      t.animation = 0
    }
  }, -1) // Publish the current pose before the player projects target brackets.
  return (
    <group ref={group} visible={false}>
      <primitive object={root} />
    </group>
  )
}
export function Wildlife({ area }: { area: Area }) {
  const { world, rapier } = useRapier()
  const combat = arena(area.surface)
  const slots = useMemo<Slot[]>(
    () =>
      kinds.flatMap((kind) =>
        Array.from({ length: ecology[kind].limit }, () => ({ kind, active: false })),
      ),
    [],
  )
  const animals = useMemo(population, [])
  const screen = useMemo(() => new Vector3(), [])
  const clock = useRef(1)
  const cover = useMemo(() => spatial(bushes, (p) => p), [])
  const nearby = useRef(spatial<Agent>([], (agent) => agent.a))
  const sight = useMemo<Sight>(
    () => (a, b) => {
      const ray = new rapier.Ray(
        { x: a.x, y: a.y + 0.38, z: a.z },
        { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
      )
      return !world.castRay(
        ray,
        1,
        true,
        rapier.QueryFilterFlags.ONLY_FIXED,
        undefined,
        undefined,
        undefined,
        (c) => c.collisionGroups() !== 0x00020001,
      )
    },
    [world, rapier],
  )
  const contact = useMemo<Sight>(() => {
    const ball = new rapier.Ball(0.055)
    const identity = { x: 0, y: 0, z: 0, w: 1 }
    return (a, b) =>
      !world.castShape(
        { x: a.x, y: a.y + 0.38, z: a.z },
        identity,
        { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z },
        ball,
        0,
        1,
        true,
        rapier.QueryFilterFlags.ONLY_FIXED,
        undefined,
        undefined,
        undefined,
        (c) => c.collisionGroups() !== 0x00020001,
      )
  }, [world, rapier])
  const previousForm = useRef('')
  useEffect(() => () => useObservation.setState({ candidate: undefined }), [])
  const habitat = useMemo<Habitat>(() => {
    const balls = new Map<number, InstanceType<typeof rapier.Ball>>()
    const rotation = { x: 0, y: 0, z: 0, w: 1 }
    return {
      height: area.surface.ground,
      water: area.surface.water,
      supported: (x, z) =>
        Math.max(Math.abs(x), Math.abs(z)) < 64 || !!area.link.stream?.supported(x, z),
      clear(a, b, r, walking) {
        if (walking && distance(pose, b) < r + 0.5 && distance(pose, b) < distance(pose, a))
          return false
        if (walking)
          for (const other of nearby.current(a, 3)) {
            if (
              other.a !== a &&
              distance(other.a, b) < r + ecology[other.n.kind].radius &&
              distance(other.a, b) < distance(other.a, a)
            )
              return false
          }
        let ball = balls.get(r)
        if (!ball) {
          ball = new rapier.Ball(r)
          balls.set(r, ball)
        }
        const origin = { x: a.x, y: a.y + r, z: a.z }
        if (a === b)
          return !world.intersectionWithShape(
            origin,
            rotation,
            ball,
            rapier.QueryFilterFlags.ONLY_FIXED,
            undefined,
            undefined,
            undefined,
            (c) => !area.terrainHandles.has(c.handle),
          )
        const delta = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
        return !world.castShape(
          origin,
          rotation,
          delta,
          ball,
          0,
          1,
          true,
          rapier.QueryFilterFlags.ONLY_FIXED,
          undefined,
          undefined,
          undefined,
          (c) => !area.terrainHandles.has(c.handle),
        )
      },
    }
  }, [world, rapier, area, animals])
  useEffect(
    () => () => {
      useObservation.setState({ candidate: undefined, note: undefined })
    },
    [],
  )
  useEffect(() => {
    if (!testing) return
    Object.assign(window, {
      wildlife: () =>
        slots.flatMap((s) =>
          s.agent
            ? [
                {
                  ...s.agent.a,
                  combat: combat.residents.get(s.agent),
                  id: s.agent.n.id,
                  kind: s.kind,
                  active: s.active,
                },
              ]
            : [],
        ),
    })
    return () => {
      Reflect.deleteProperty(window, 'wildlife')
    }
  }, [slots])
  useFrame(({ camera }, dt) => {
    const scheduler = area.link.stream
    if (!scheduler || useGame.getState().paused) return
    const { event, phase, course } = useTrial.getState()
    if (phase === 'running' && course?.form === 'rabbit' && !event) {
      if (previousForm.current !== 'clearing') {
        for (const slot of slots) slot.agent = undefined
        combat.sync([], contact)
        nearby.current = spatial<Agent>([], (v) => v.a)
        useObservation.setState({ candidate: undefined })
        previousForm.current = 'clearing'
      }
      return
    }
    if (event) {
      if (!slots.some((s) => s.agent === event.agent)) {
        for (const slot of slots) slot.agent = undefined
        slots.find((s) => s.kind === event.agent.n.kind)!.agent = event.agent
        nearby.current = spatial<Agent>([], (v) => v.a)
        combat.sync([event.agent], contact)
        useObservation.setState({ candidate: undefined })
      }
      previousForm.current = ''
      return
    }
    clock.current += dt
    const form = useGame.getState().form
    if (clock.current < 0.25 && previousForm.current === form) return
    previousForm.current = form
    clock.current = 0
    if (Math.max(Math.abs(pose.x), Math.abs(pose.z)) < 32 && !scheduler.supported(0, 0)) return
    const owners = new Map<string, Point>()
    for (const [key, entry] of scheduler.entries)
      if ((pose.flying ? entry.collision : entry.simulate) && scheduler.live.get(key)?.solid())
        owners.set(key, entry.cell)
    animals.refresh(
      owners,
      area.config.size,
      area.config.seed,
      habitat,
      pose,
      (p) => {
        screen.set(p.x, p.y + 0.45, p.z).project(camera)
        return (
          screen.z < 1 && screen.z > 0 && Math.abs(screen.x) < 1.15 && Math.abs(screen.y) < 1.15
        )
      },
      pose.flying ? pose.heading : undefined,
    )
    for (const s of slots) if (s.agent && !animals.live.has(s.agent.n.id)) s.agent = undefined
    const rival = threat.event?.agent
    if (rival) slots.find((s) => s.kind === 'wolf')!.agent = rival
    for (const agent of animals.live.values()) {
      if (slots.some((s) => s.agent === agent)) continue
      const slot = slots.find((s) => s.kind === agent.n.kind && !s.agent)
      if (slot) slot.agent = agent
    }
    const active = slots.flatMap((s) =>
      s.agent && inView(s.kind, s.agent.a, camera.position, pose.flying) ? [s.agent] : [],
    )
    combat.sync(active, contact)
    const awake = active.filter((agent) => combat.residents.get(agent)?.hp)
    if (useTrial.getState().phase !== 'running')
      checkPack(
        awake.some(({ n, a }) => n.kind === 'wolf' && distance(a, pose) < 4 && sight(a, pose)),
      )
    nearby.current = spatial(awake, (v) => v.a)
    let candidate: Agent | undefined,
      closest = Infinity
    for (const agent of awake) {
      const { a, n } = agent
      if (agent === rival) continue
      const signal = sense(
        agent,
        nearby.current(a, n.kind === 'eagle' ? 23 : 12),
        pose,
        form,
        sight,
        climate.day,
      )
      agent.perceive(
        signal,
        climate.day,
        signal?.role === 'prey'
          ? shelter(a, signal.target, cover(a, 8), habitat.height)
          : undefined,
        form,
      )
      if (
        a.state === 'hide' ||
        distance(a, pose) > (pose.flying ? 92 : n.kind === 'eagle' ? 34 : 15)
      )
        continue
      screen.set(a.x, a.y + 0.38, a.z).project(camera)
      const score = Math.hypot(screen.x, screen.y)
      if (
        screen.z > 0 &&
        screen.z < 1 &&
        score < 0.86 &&
        score < closest &&
        sight(pose, a) &&
        sight(camera.position, a)
      ) {
        closest = score
        candidate = agent
      }
    }
    if (candidate !== useObservation.getState().candidate) useObservation.setState({ candidate })
    if (testing) {
      const panel = document.getElementById('wildlife-stats')
      if (panel)
        panel.textContent =
          'Wildlife ' +
          slots.filter((s) => s.agent && s.active).length +
          ' active / ' +
          animals.live.size +
          ' resident\n' +
          kinds
            .map((kind) => {
              const list = slots.filter((s) => s.kind === kind && s.agent)
              return (
                kind +
                ' ' +
                list.length +
                '/' +
                ecology[kind].limit +
                ' ' +
                [...new Set(list.map((s) => (s.active ? s.agent!.a.state : 'sleep')))].join(' ')
              )
            })
            .join('\n')
    }
  })
  return slots.map((slot, i) => <Resident key={i} slot={slot} habitat={habitat} combat={combat} />)
}
