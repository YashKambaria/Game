import { visitAdventure } from '../../stores/adventures'
import { visitVault } from '../../stores/vaults'
import { testing } from '../core/mode.ts'
import { prepareResume } from './resume'
import { arena, recoil, striking } from '../combat/session'
import { resourceSession } from '../resources/session'
import type { Camp } from '../resources/forage'
import { controller, useTrial, type Port } from '../../stores/trials'
import { observe } from '../../stores/quests'
import { pose } from '../world/navigation/pose'
import type { PlaySurface } from './form'
import { useCreature } from '../creatures/asset'
import { species, type Species } from '../creatures/registry'
import { climate } from '../environment/climate'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CapsuleCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from '@react-three/rapier'
import * as T from 'three'
import { GameInput } from '../core/input'
import { chaseCamera } from '../camera/chase'
import { useGame } from '../../stores/game'
import { ease, smooth } from '../../utils/math'
import { createMovement, profiles } from './ground'
import { animate } from './poses'
import { airborne } from './flight'
import { instruments } from './instruments'
import { ScentTrails } from '../world/ScentTrails'
import { STEP, presets } from '../../config/game'
import { forms, ShiftEngine } from '../transformations/engine'
import { createAura } from '../transformations/aura'
import { chimes } from '../transformations/sound'
import { installShape, placement, skin, shapeFor } from '../transformations/clearance'

type Rigs = Map<Species, ReturnType<typeof useCreature> & { airway: T.Object3D }>
type Aura = ReturnType<typeof createAura>
function PlayerRig({ id, rigs, aura }: { id: Species; rigs: Rigs; aura: Aura }) {
  const rig = useCreature(species[id], true)
  useLayoutEffect(() => {
    rig.root.visible = id === useGame.getState().form
    for (const mesh of rig.skins) {
      mesh.material = aura.skin
      mesh.customDepthMaterial = aura.depth
    }
    const { joint, offset } = species[id].breathing
    const airway = new T.Object3D()
    airway.position.set(...offset)
    rig.root.getObjectByName(joint)!.add(airway)
    rigs.set(id, { ...rig, airway })
    return () => {
      airway.removeFromParent()
      rigs.delete(id)
    }
  }, [rig, id, rigs, aura])
  return <primitive object={rig.root} />
}

export function Player({ surface }: { surface: PlaySurface }) {
  const { ground } = surface
  // RapierContext changes on pause. Only a new world should recreate the transaction or orbit.
  const { world, rapier } = useRapier()
  const physics = useMemo(() => ({ world, rapier }), [world, rapier])
  const gl = useThree((s) => s.gl)
  const body = useRef<RapierRigidBody>(null!),
    collider = useRef<RapierCollider>(null!)
  const feet = useRef<T.Group>(null!),
    facing = useRef<T.Group>(null!)
  const position = useMemo(() => new T.Vector3(), [])
  const visualOrigin = useMemo(() => new T.Vector3(), [])
  const breath = useMemo(() => new T.Vector3(), [])
  const combat = arena(surface)
  const input = useMemo(() => new GameInput(species.human.camera.distance), [])
  const orbit = useMemo(() => chaseCamera(physics, input), [physics, input])
  const rigs = useMemo<Rigs>(() => new Map(), [])
  const aura = useMemo(createAura, [])
  const debug = useMemo(() => ({ position, distance: 0, yaw: 0, pitch: 0 }), [position])
  const resume = useRef<ReturnType<typeof prepareResume> | null>(null)
  const previousEvent = useRef('')
  const transferring = useRef(false)
  const session = useRef<ReturnType<typeof resourceSession> | null>(null)
  const trial = useRef<ReturnType<typeof controller> | null>(null)
  const motor = useRef<ReturnType<typeof createMovement> | null>(null)
  const engine = useRef<ShiftEngine | null>(null)
  const offset = useMemo<[number, number, number]>(() => [...species.human.camera.offset], [])
  useEffect(() => input.attach(gl.domElement), [gl, input])
  useEffect(() => () => aura.dispose(), [aura])
  useEffect(() => {
    const movement = createMovement(physics, surface, useGame.getState().resources)
    motor.current = movement
    const audio = chimes()
    const stopListening = useGame.subscribe((next, prev) => {
      if (next.sounds && !prev.sounds) audio.enable()
    })
    let sequence = 0
    const state = useGame.getState
    let plan: ReturnType<typeof placement> = null
    const shifts = new ShiftEngine({
      read: state,
      grounded: () =>
        movement.motion.grounded &&
        movement.motion.vertical === 0 &&
        input.jumpBuffer <= 0 &&
        !airborne(movement.motion),
      restriction(id) {
        if (combat.player.move || movement.motion.drive) return 'busy'
        if (!rigs.has(id) || !body.current.isValid() || !collider.current.isValid())
          return 'invalid'
        return surface.restrict?.(body.current.translation(), id)
      },
      fits(id) {
        plan = placement(physics, body.current, species[id])
        return !!plan
      },
      install(change) {
        const next = rigs.get(change.form)!
        installShape(body.current, collider.current, plan!, () => {
          next.animator.play('idle', { force: true, restart: true, fade: 0 })
          next.animator.update(0)
          movement.activate()
          input.clear()
          state().set(change)
        })
      },
      cue(event, id) {
        if (event === 'start') {
          movement.stop()
          input.clear()
        }
        state().set({ notice: { event, id, sequence: ++sequence }, choosing: false })
        if (state().sounds) audio.play(event)
      },
    })
    const transfer: Port = {
      ground,
      yaw: () => input.yaw,
      move(id, pos, yaw, restore) {
        const b = body.current,
          c = collider.current,
          def = species[id]
        // Direct moves are prevalidated (shrine, resident spawn or swept airborne resume).
        const target = restore
          ? { shape: shapeFor(physics, def), height: def.centerHeight, y: pos.y }
          : placement(physics, b, def, pos)
        if (!target) return false
        const next = rigs.get(id)!
        installShape(b, c, target, () => {
          next.animator.play('idle', { force: true, restart: true, fade: 0 })
          next.animator.update(0)
          movement.activate()
          combat.reset(movement.motion)
          movement.motion.facing = yaw
          movement.motion.grounded = false
          facing.current.rotation.y = input.yaw = yaw
          input.clear()
          state().set({ form: id, choosing: false, notice: undefined })
        })
        const foot = { ...pos, y: target.y }
        b.setTranslation(foot, true)
        b.setNextKinematicTranslation(foot)
        transferring.current = true
        return true
      },
    }
    if (surface.visit) {
      const player = state()
      if (player.resources.hp > 0 && (player.resume || player.supplies.checkpoint !== 'clearing')) {
        resume.current = prepareResume(
          physics, surface, player, player.resume, player.supplies.checkpoint,
          transfer, movement.motion, input,
        )
      }
      let homePitch: number | undefined
      trial.current = controller({
        ...transfer,
        move(id, pos, yaw, restore) {
          if (!transfer.move(id, pos, yaw, restore)) return false
          combat.resetTrial(movement.motion, input, restore)
          homePitch ??= input.pitch
          input.pitch = restore ? homePitch : 0.18
          if (restore) homePitch = undefined
          return true
        },
      })
      const foot = ({ spawn: { x, z } }: Camp) => ({ x, z, y: ground(x, z) + 0.025 })
      const clear = (a: T.Vector3Like, b: T.Vector3Like) => {
        const ray = new rapier.Ray(
          { x: a.x, y: a.y + 0.45, z: a.z },
          { x: b.x - a.x, y: b.y - a.y - 0.21, z: b.z - a.z },
        )
        return !world.castRay(ray, 1, true, rapier.QueryFilterFlags.ONLY_FIXED, 0x00010001)
      }
      session.current = resourceSession(
        surface,
        clear,
        (c) => !!placement(physics, body.current, species.human, foot(c)),
        (c) => transfer.move('human', foot(c), 0, c.id === 'clearing'),
      )
    }
    engine.current = shifts
    const requestForm = (id: Species) => {
      if (
        !resume.current &&
        !state().paused &&
        state().resources.hp > 0 &&
        useTrial.getState().phase !== 'running'
      )
        shifts.request(id)
    }
    state().set({
      requestForm,
      snapshot: () => {
        if (resume.current || useTrial.getState().phase === 'running') return undefined
        const m = movement.motion
        const flying = airborne(m)
        if (
          !body.current?.isValid() || state().resources.hp <= 0 ||
          combat.player.move || m.drive || combat.focus.phase !== 'Normal' ||
          shifts.phase !== 'stable' || m.impactTime || (!m.grounded && !flying) ||
          (flying && !['flapping', 'gliding', 'diving'].includes(m.flight))
        ) return null
        const { x, y, z } = body.current.translation()
        return {
          version: 1, x, y, z, form: state().form, facing: m.facing,
          yaw: input.yaw, pitch: input.pitch, flying,
        }
      },
    })
    if (testing)
      Object.assign(window, {
        primal: Object.assign(debug, {
          motion: movement.motion,
          climate,
          input,
          forage: () => Array.from(surface.sources?.values() ?? []).flat(),
          inspect() {
            const player = state(),
              b = body.current,
              c = collider.current
            return {
              form: player.form,
              combat: { ...combat.player },
              huntPhase: combat.focus.phase,
              lockAltitude: combat.focus.altitude,
              prey: combat.focus.locked?.n.id,
              facing: facing.current.rotation.y,
              hunt: player.supplies.hunt,
              ...player.resources,
              airway: breath.toArray(),
              water: surface.water(breath.x, breath.z),
              phase: shifts.phase,
              progress: shifts.progress,
              cooldown: shifts.cooldown,
              clip: rigs.get(player.form)?.animator.state,
              rigs: rigs.size,
              visible: [...rigs].filter(([, r]) => r.root.visible).map(([id]) => id),
              bodies: physics.world.bodies.len(),
              colliders: physics.world.colliders.len(),
              playerColliders: b.numColliders(),
              body: b.handle,
              collider: c.handle,
              height: c.translationWrtParent()?.y,
              radius: c.radius(),
              programs: gl.info.programs?.length,
              ...gl.info.memory,
            }
          },
          relocate(x: number, z: number, yaw = 0, pitch = 0.12) {
            if (shifts.phase !== 'stable' || useTrial.getState().phase === 'running') return
            pose.relocated = true
            movement.activate()
            movement.motion.grounded = false
            const pos = { x, y: ground(x, z) + 0.045, z }
            body.current.setTranslation(pos, true)
            body.current.setNextKinematicTranslation(pos)
            input.yaw = yaw
            input.pitch = pitch
            combat.reset(movement.motion)
            movement.motion.facing = yaw
          },
        }),
      })
    return () => {
      if (testing) Reflect.deleteProperty(window, 'primal')
      state().set({ requestForm: undefined })
      motor.current = engine.current = null
      session.current?.dispose()
      state().set({ snapshot: undefined })
      session.current = null
      trial.current = null
      movement.dispose()
      stopListening()
      audio.dispose()
    }
  }, [physics, input, debug, rigs, gl, surface, ground])
  useBeforePhysicsStep(() => {
    const shifts = engine.current
    if (!shifts || !motor.current || !body.current || !collider.current) return
    if (resume.current) {
      if (resume.current(body.current)) {
        resume.current = null
        useGame.setState({ resume: null })
        session.current?.flush()
      }
      return
    }
    if (shifts.phase === 'stable' && session.current?.revive(motor.current.motion)) {
      input.clear()
      return
    }
    if (surface.canStep) {
      const pos = body.current.translation()
      if (!surface.canStep(pos.x, pos.z)) {
        body.current.setNextKinematicTranslation(pos)
        return
      }
    }
    if (
      useTrial.getState().course &&
      trial.current?.(body.current.translation(), motor.current.motion, shifts.phase === 'stable')
    )
      return
    if (surface.visit)
      combat.tick(
        motor.current.motion,
        body.current.translation(),
        input,
        shifts.phase === 'stable',
        facing.current.rotation.y,
      )
    if (surface.visit && shifts.phase === 'stable' && useTrial.getState().phase !== 'running') {
      const use = input.pressed.has('KeyG') && !useGame.getState().choosing && !combat.player.move
      const playerPos = body.current.translation()
      visitVault(playerPos, motor.current.motion, use)
      visitAdventure(playerPos, motor.current.motion, use)
    }
    const action = input.pressed.has('KeyK')
      ? 'rest'
      : input.pressed.has('KeyI')
        ? 'collect'
        : input.pressed.has('KeyY')
          ? 'eat'
          : input.pressed.has('KeyU')
            ? 'drink'
            : undefined
    if (shifts.phase !== 'stable') {
      input.clear()
      body.current.setNextKinematicTranslation(body.current.translation())
    } else
      motor.current.step(
        species[useGame.getState().form],
        body.current,
        collider.current,
        input,
        orbit.yaw,
      )
    shifts.step(STEP)
    if (session.current) {
      const m = motor.current.motion
      let event: string = m.flight === 'grounded' ? useGame.getState().form : m.flight
      if (m.impactTime) event = 'impact'
      if (shifts.phase !== 'stable') event = 'shifting'
      if (combat.player.move || m.drive || combat.focus.phase !== 'Normal') event = 'combat'
      if (previousEvent.current !== event) {
        previousEvent.current = event
        session.current.flush()
      }
    }
    // Use the animated pose relative to the body. Render interpolation may lag
    // behind Rapier, particularly on transfer or a multi-step frame.
    const pos = body.current.translation()
    const airway = rigs.get(useGame.getState().form)!.airway
    airway.getWorldPosition(breath)
    breath.sub(visualOrigin.setFromMatrixPosition(feet.current.parent!.matrixWorld)).add(pos)
    session.current?.tick(
      motor.current.motion,
      pos,
      breath,
      action,
      shifts.phase === 'stable',
    )
  })
  useFrame(({ camera }, delta) => {
    const shifts = engine.current,
      state = useGame.getState()
    if (resume.current || !body.current || !motor.current || !shifts || state.paused) return
    const dt = Math.min(delta, 0.08)
    const m = motor.current.motion
    const id = state.form,
      rig = rigs.get(id)!,
      form = species[id]
    const diff = m.facing - facing.current.rotation.y
    facing.current.rotation.y +=
      Math.atan2(Math.sin(diff), Math.cos(diff)) * ease(input.assist ? 42 : profiles[form.category].turn, dt)
    if (!striking(combat.player, rig.animator, dt)) animate(form, rig.animator, m, dt)
    facing.current.rotation.z = state.reduced ? 0 : recoil(combat.player)
    combat.hud(dt)
    instruments(
      m,
      state.resources,
      gl.domElement,
      climate.day,
      state.reduced,
      state.form,
    )
    const flying = airborne(m)
    if (flying && input.assist && !state.reduced) facing.current.rotation.z += m.bank * 0.72
    facing.current.rotation.order = 'YXZ'
    const pitch = flying
      ? Math.max(-0.18, Math.min(0.26, m.vertical * 0.035))
      : m.paddling && id === 'human' ? -0.38 : 0
    facing.current.rotation.x += (pitch - facing.current.rotation.x) * ease(7, dt)
    feet.current.getWorldPosition(position)
    // Rapier can interpolate the rendered feet across the valley for one frame.
    // Keep the camera, discoveries and quest zones at the real destination.
    if (transferring.current) {
      const { x, y, z } = body.current.translation()
      transferring.current = Math.hypot(position.x - x, position.z - z) > 0.2
      position.set(x, y - skin, z)
    }
    if (!flying && useTrial.getState().phase !== 'running') surface.visit?.(position.x, position.z)
    const shifting = shifts.phase !== 'stable'
    const from = shifting ? shifts.origin : id
    const to = shifting && shifts.phase !== 'failed' ? shifts.target : id
    const blend = smooth(0.27, 0.9, shifts.progress)
    for (let i = 0; i < 3; i++)
      offset[i] = T.MathUtils.lerp(
        species[from].camera.offset[i],
        species[to].camera.offset[i],
        blend,
      )
    // Look over the standing stones when perched. The orbit damps this change.
    if (m.flight === 'perched') offset[1] += 0.62 * (1 - blend)
    const zoom = T.MathUtils.lerp(species[from].camera.distance, species[to].camera.distance, blend)
    const distance = orbit.update(
      camera,
      body.current,
      position,
      offset,
      dt,
      zoom / species.human.camera.distance,
      flying,
      m.speed,
      m.vertical,
      state.reduced,
    )
    combat.focus.render(input, camera, position, m, combat.clear, state.reduced)
    const aiming = id === 'eagle' && input.focus && !input.assist
    for (const [key, instance] of rigs)
      instance.root.visible = key === id && !aiming && distance > (input.assist ? 1.4 : 0.73)
    const h = rig.stats.dimensions.y
    const envelope = shifting
      ? Math.max(
          h,
          rigs.get(shifts.origin)!.stats.dimensions.y,
          rigs.get(shifts.target)!.stats.dimensions.y,
        )
      : h
    aura.update(shifts, h, envelope, presets[state.quality].particles, state.reduced)
    if (distance < 0.73) aura.group.visible = false
    const line = document.getElementById('shift-time')
    if (line) {
      const text = shifting
        ? 'Shifting'
        : shifts.cooldown > 0
          ? shifts.cooldown.toFixed(1) + ' s'
          : 'Ready'
      if (line.textContent !== text) line.textContent = text
    }
    if (surface.visit) {
      pose.x = position.x
      pose.y = position.y
      pose.z = position.z
      pose.heading = -facing.current.rotation.y
      pose.yaw = orbit.yaw
      pose.flying = flying
      pose.ready = true
      if (useTrial.getState().phase !== 'running')
        observe(
          m.grounded && !shifting && !flying,
          m.actionTime > 0 ? m.action : m.crouch ? 'crouch' : flying ? m.flight : '',
        )
    }
    const compass = document.getElementById('bearings')
    if (compass)
      compass.style.transform = 'translateX(' + ((orbit.yaw / (Math.PI * 2)) % 1) * 720 + 'px)'
    if (testing) {
      debug.distance = distance
      debug.yaw = orbit.yaw
      debug.pitch = input.pitch
    }
  }, -1)
  const initial = species.human
  return (
    <>
      <ScentTrails ground={ground} motor={motor} />
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[0, ground(0, 14) + 0.025, 14]}
        enabledRotations={[false, false, false]}
      >
        <CapsuleCollider
          ref={collider}
          args={initial.collider.args as [number, number]}
          position={[0, initial.centerHeight, 0]}
        />
        <group ref={feet} position-y={-skin}>
          <group ref={facing}>
            {forms.map((id) => (
              <PlayerRig key={id} {...{ id, rigs, aura }} />
            ))}
          </group>
          <primitive object={aura.group} />
        </group>
      </RigidBody>
    </>
  )
}
