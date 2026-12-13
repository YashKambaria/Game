import type { Object3D } from 'three'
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
  step: (body: RapierRigidBody, collider: RapierCollider, input: GameInput, yaw: number) => void
  dispose: () => void
}
export interface Form {
  id: string
  collider:
    | { shape: 'capsule'; args: [number, number] }
    | { shape: 'box'; args: [number, number, number] }
    | { shape: 'ball'; args: [number] }
  centerHeight: number
  focusHeight: number
  createMovement: (world: RapierContext['world']) => Movement
  createModel: () => { root: Object3D; animate: (motion: Motion, dt: number) => void }
}
