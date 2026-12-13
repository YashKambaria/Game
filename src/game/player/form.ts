import type { RapierContext, RapierCollider, RapierRigidBody } from '@react-three/rapier'
import type { CreatureDefinition } from '../creatures/registry'

export type Physics = Pick<RapierContext, 'world' | 'rapier'>
export interface MovementInput {
  keys: Set<string>
  pressed: Set<string>
  jumpBuffer: number
  yaw: number
}
export interface Surface {
  ground(x: number, z: number): number
  water(x: number, z: number): number
}
export type FlightState =
  | 'grounded'
  | 'takeoff'
  | 'flapping'
  | 'gliding'
  | 'diving'
  | 'approach'
  | 'landing'
  | 'perched'
export function newMotion() {
  return {
    speed: 0,
    grounded: false,
    vertical: 0,
    landing: 0,
    facing: 0,
    crouch: false,
    idle: 0,
    flight: 'grounded' as FlightState,
    airTime: 0,
    bank: 0,
    altitude: 0,
    canLand: false,
    scent: 0,
    scentCooldown: 0,
    howlCooldown: 0,
    vision: false,
    action: '',
    actionTime: 0,
    notice: '',
    noticeTime: 0,
  }
}
export type Motion = ReturnType<typeof newMotion>
export interface Movement {
  motion: Motion
  stop(): void
  activate(): void
  step(
    form: CreatureDefinition,
    body: RapierRigidBody,
    collider: RapierCollider,
    input: MovementInput,
    yaw: number,
  ): void
  dispose(): void
}
export function notify(m: Motion, text: string) {
  m.notice = text
  m.noticeTime = 2
}
