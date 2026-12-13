import { useCreature } from '../creatures/asset'
import { species, type Species } from '../creatures/registry'
import { visit } from '../world/discovery'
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
import { pondRadius } from '../world/region'
import { ground, lake } from '../world/terrain'
import { groundController } from './ground'
import { STEP, presets } from '../../config/game'
import { forms, ShiftEngine } from '../transformations/engine'
import { createAura } from '../transformations/aura'
import { chimes } from '../transformations/sound'
import { installShape, placement, skin } from '../transformations/clearance'

type Rigs = Map<Species, ReturnType<typeof useCreature>>
type Aura = ReturnType<typeof createAura>
function PlayerRig({ id, rigs, aura }: { id: Species; rigs: Rigs; aura: Aura }) {
  const rig = useCreature(species[id])
  useLayoutEffect(() => {
    rig.root.visible = id === useGame.getState().form
    for (const mesh of rig.skins) {
      mesh.material = aura.skin
      mesh.customDepthMaterial = aura.depth
    }
    rigs.set(id, rig)
    return () => {
      rigs.delete(id)
    }
  }, [rig, id, rigs, aura])
  return <primitive object={rig.root} />
}

export function Player() {
  // RapierContext changes on pause. Only a new world should recreate the transaction or orbit.
  const { world, rapier } = useRapier()
  const physics = useMemo(() => ({ world, rapier }), [world, rapier])
  const gl = useThree((s) => s.gl)
  const body = useRef<RapierRigidBody>(null!),
    collider = useRef<RapierCollider>(null!)
  const feet = useRef<T.Group>(null!),
    facing = useRef<T.Group>(null!)
  const position = useMemo(() => new T.Vector3(), [])
  const input = useMemo(() => new GameInput(species.human.camera.distance), [])
  const orbit = useMemo(() => chaseCamera(physics, input), [physics, input])
  const rigs = useMemo<Rigs>(() => new Map(), [])
  const aura = useMemo(createAura, [])
  const debug = useMemo(() => ({ position, distance: 0, yaw: 0, pitch: 0 }), [position])
  const motor = useRef<ReturnType<typeof groundController.createMovement> | null>(null)
  const engine = useRef<ShiftEngine | null>(null)
  const offset = useMemo<[number, number, number]>(() => [...species.human.camera.offset], [])
  useEffect(() => input.attach(gl.domElement), [gl, input])
  useEffect(() => () => aura.dispose(), [aura])
  useEffect(() => {
    const movement = groundController.createMovement(physics.world)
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
        (input.jumpBuffer <= 0 || !species[state().form].ground.jump),
      restriction(id) {
        if (!rigs.has(id) || !body.current.isValid() || !collider.current.isValid())
          return 'invalid'
        const pos = body.current.translation()
        if (pondRadius(pos.x, pos.z) < 1.15 && pos.y < lake.y - species[id].centerHeight)
          return 'environment'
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
          state().set(change)
        })
      },
      cue(event, id) {
        if (event === 'start') movement.stop()
        state().set({ notice: { event, id, sequence: ++sequence }, choosing: false })
        if (state().sounds) audio.play(event)
      },
    })
    engine.current = shifts
    const requestForm = (id: Species) => {
      if (!state().paused) shifts.request(id)
    }
    state().set({ requestForm })
    if (import.meta.env.DEV)
      Object.assign(window, {
        primal: Object.assign(debug, {
          motion: movement.motion,
          climate,
          input,
          inspect() {
            const player = state(),
              b = body.current,
              c = collider.current
            return {
              form: player.form,
              energy: player.energy,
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
            if (shifts.phase !== 'stable') return
            movement.stop()
            movement.motion.grounded = false
            const pos = { x, y: ground(x, z) + 0.045, z }
            body.current.setTranslation(pos, true)
            body.current.setNextKinematicTranslation(pos)
            input.yaw = yaw
            input.pitch = pitch
            movement.motion.facing = yaw
          },
        }),
      })
    return () => {
      if (import.meta.env.DEV) Reflect.deleteProperty(window, 'primal')
      state().set({ requestForm: undefined })
      motor.current = engine.current = null
      movement.dispose()
      stopListening()
      audio.dispose()
    }
  }, [physics, input, debug, rigs, gl])
  useBeforePhysicsStep(() => {
    const shifts = engine.current
    if (!shifts || !motor.current || !body.current || !collider.current) return
    if (shifts.phase !== 'stable') {
      input.jumpBuffer = 0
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
  })
  useFrame(({ camera }, delta) => {
    const shifts = engine.current,
      state = useGame.getState()
    if (!body.current || !motor.current || !shifts || state.paused) return
    const dt = Math.min(delta, 0.08)
    const m = motor.current.motion
    const diff = m.facing - facing.current.rotation.y
    facing.current.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * ease(17, dt)
    const id = state.form,
      rig = rigs.get(id)!,
      form = species[id]
    groundController.animate(form, rig.animator, m, dt)
    feet.current.getWorldPosition(position)
    visit(position.x, position.z)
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
    const zoom = T.MathUtils.lerp(species[from].camera.distance, species[to].camera.distance, blend)
    const distance = orbit.update(
      camera,
      body.current,
      position,
      offset,
      dt,
      zoom / species.human.camera.distance,
    )
    for (const [key, instance] of rigs) instance.root.visible = key === id && distance > 0.73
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
    const compass = document.getElementById('bearings')
    if (compass)
      compass.style.transform = 'translateX(' + ((orbit.yaw / (Math.PI * 2)) % 1) * 720 + 'px)'
    if (import.meta.env.DEV) {
      debug.distance = distance
      debug.yaw = orbit.yaw
      debug.pitch = input.pitch
    }
  }, -1)
  const initial = species.human
  return (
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
  )
}
