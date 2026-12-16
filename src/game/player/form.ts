import type { RapierContext, RapierCollider, RapierRigidBody } from '@react-three/rapier'
import type { CreatureDefinition, Species } from '../creatures/registry'

export type Physics = Pick<RapierContext, 'world' | 'rapier'>
export interface Guidance {
  steer: number
  vertical: number
  speed: number
  recovery: boolean
}
export interface MovementInput {
  assist?: Guidance
  keys: Set<string>
  pressed: Set<string>
  jumpBuffer: number
  pitch: number
  yaw: number
}
export interface PlaySurface extends Surface {
  sources?:Map<string,import('../resources/forage').Source[]>
  visit?(x: number, z: number): void
  restrict?(
    pos: { x: number; y: number; z: number },
    id: Species,
  ): 'burrow' | 'environment' | undefined
  canStep?(x: number, z: number): boolean
}
export interface Surface {
  continuousGround?(a: number, b: number): boolean
  flight?: { border: number; ceiling: number; probe: number }
  ground(x: number, z: number): number
  water(x: number, z: number): number
  current?(x: number, z: number): { x: number; y: number; z: number }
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
export type WaterState = 'dry' | 'wading' | 'swimming' | 'floating' | 'submerged'
export function newMotion() {
  return {
    water: 'dry' as WaterState,
    paddling: false,
    drive: 0,
    speed: 0,
    grounded: false,
    vertical: 0,
    landing: 0,
    facing: 0,
    crouch: false,
    camp: false,
    idle: 0,
    flight: 'grounded' as FlightState,
    airTime: 0,
    impactTime: 0,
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
