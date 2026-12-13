import { visit } from '../world/discovery'
import { climate } from '../environment/climate'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BallCollider,
  CapsuleCollider,
  CuboidCollider,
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
import { ease } from '../../utils/math'
import { ground } from '../world/terrain'
import type { Form, Movement } from './form'

export function Player({ form }: { form: Form }) {
  const physics = useRapier()
  const gl = useThree((s) => s.gl)
  const body = useRef<RapierRigidBody>(null!),
    collider = useRef<RapierCollider>(null!)
  const feet = useRef<T.Group>(null!)
  const position = useMemo(() => new T.Vector3(), [])
  const input = useMemo(() => new GameInput(), [])
  const rig = useMemo(() => form.createModel(), [form])
  const orbit = useMemo(() => chaseCamera(physics, input), [physics, input])
  const debug = useMemo(() => ({ position, distance: 0, yaw: 0, pitch: 0 }), [position])
  const motor = useRef<Movement | null>(null)
  useEffect(() => input.attach(gl.domElement), [gl, input])
  useEffect(() => {
    const movement = form.createMovement(physics.world)
    motor.current = movement
    if (import.meta.env.DEV)
      Object.assign(window, {
        primal: Object.assign(debug, {
          motion: movement.motion,
          climate,
          input,
          relocate(x: number, z: number, yaw = 0, pitch = 0.12) {
            body.current.setTranslation({ x, y: ground(x, z) + form.centerHeight + 0.04, z }, true)
            input.yaw = yaw
            input.pitch = pitch
            movement.motion.facing = yaw
          },
        }),
      })
    return () => {
      if (import.meta.env.DEV) Reflect.deleteProperty(window, 'primal')
      motor.current = null
      movement.dispose()
      rig.root.traverse((child) => {
        if (child instanceof T.Mesh) {
          child.geometry.dispose()
          child.material.dispose()
        }
      })
    }
  }, [form, physics.world, rig, debug])
  useBeforePhysicsStep(() => {
    if (body.current && collider.current)
      motor.current?.step(body.current, collider.current, input, orbit.yaw)
  })
  useFrame(({ camera }, delta) => {
    if (!body.current || !motor.current || useGame.getState().paused) return
    const dt = Math.min(delta, 0.08)
    const m = motor.current.motion
    const diff = m.facing - rig.root.rotation.y
    rig.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * ease(17, dt)
    rig.animate(m, dt)
    feet.current.getWorldPosition(position)
    visit(position.x, position.z)
    const distance = orbit.update(camera, body.current, position, form.focusHeight, dt)
    rig.root.visible = distance > 0.73
    const compass = document.getElementById('bearings')
    if (compass)
      compass.style.transform = 'translateX(' + ((orbit.yaw / (Math.PI * 2)) % 1) * 720 + 'px)'
    if (import.meta.env.DEV) {
      debug.distance = distance
      debug.yaw = orbit.yaw
      debug.pitch = input.pitch
    }
  }, -1)
  const shape = form.collider
  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[0, ground(0, 14) + form.centerHeight + 0.025, 14]}
      enabledRotations={[false, false, false]}
    >
      {shape.shape === 'capsule' ? (
        <CapsuleCollider ref={collider} args={shape.args} />
      ) : shape.shape === 'box' ? (
        <CuboidCollider ref={collider} args={shape.args} />
      ) : (
        <BallCollider ref={collider} args={shape.args} />
      )}
      <group ref={feet} position-y={-form.centerHeight - 0.014}>
        <primitive object={rig.root} />
      </group>
    </RigidBody>
  )
}
