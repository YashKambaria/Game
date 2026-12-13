import type { Animator } from '../creatures/animation'
import type { CreatureDefinition } from '../creatures/registry'
import type { RapierRigidBody, RapierCollider, RapierContext } from '@react-three/rapier'
import type { GameInput } from '../core/input'

export interface Motion {
  speed: number
  grounded: boolean
  vertical: number
  landing: number
  facing: number
}
export interface Movement {
  motion: Motion
  stop: () => void
  step: (
    form: CreatureDefinition,
    body: RapierRigidBody,
    collider: RapierCollider,
    input: GameInput,
    yaw: number,
  ) => void
  dispose: () => void
}
export interface GroundController {
  createMovement: (world: RapierContext['world']) => Movement
  animate: (form: CreatureDefinition, animator: Animator, motion: Motion, dt: number) => void
}
