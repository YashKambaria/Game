import { maximum } from '../resources/config.ts'
import { species, type Species } from '../creatures/registry.ts'

export const forms = Object.keys(species) as Species[]
export const rules = { duration: 0.9, cooldown: 1, maximum: maximum.energy, groundedOnly: true }
export type Phase =
  | 'stable'
  | 'validating'
  | 'awakening'
  | 'dissolving'
  | 'switching'
  | 'forming'
  | 'recovering'
  | 'failed'
export type Failure =
  | 'invalid'
  | 'active'
  | 'busy'
  | 'cooldown'
  | 'locked'
  | 'energy'
  | 'air'
  | 'space'
  | 'environment'
  | 'burrow'
  | 'failed'
export type Cue = Failure | 'start' | 'success'
export interface Identity {
  form: Species
  level: number
  energy: number
  unlocked: readonly Species[]
  unlockAll: boolean
  discoveredCreatures: readonly Species[]
  trials: readonly Species[]
}

export function locked(player: Identity, id: Species) {
  const def = species[id]
  return (
    !player.unlockAll &&
    (player.level < def.level ||
      !player.unlocked.includes(id) ||
      (def.requires?.discovery && !player.discoveredCreatures.includes(id)) ||
      (def.requires?.trial && !player.trials.includes(id)))
  )
}
export function available(
  player: Identity,
  id: Species,
  grounded: boolean,
  cooldown: number,
  config = rules,
): Failure | undefined {
  if (!Object.hasOwn(species, id)) return 'invalid'
  if (player.form === id) return 'active'
  if (config.groundedOnly && !grounded) return 'air'
  if (locked(player, id)) return 'locked'
  if (cooldown > 0) return 'cooldown'
  if (player.energy < species[id].energy.activation) return 'energy'
}

export interface ShiftPort {
  read(): Identity
  grounded(): boolean
  restriction(id: Species): Failure | undefined
  fits(id: Species): boolean
  // Installs the shape and prepares the rig, restoring the old shape on error.
  install(change: Pick<Identity, 'form' | 'energy'>): void
  cue(event: Cue, id: Species): void
}

// All steps are synchronous. The world is held still for this player only.
// No model loading, event queues or wall-clock timers during a transaction.
export class ShiftEngine {
  phase: Phase = 'stable'
  cooldown = 0
  progress = 0
  target: Species
  origin: Species
  private port: ShiftPort
  private config: typeof rules
  constructor(port: ShiftPort, config = rules) {
    this.port = port
    this.config = config
    this.origin = this.target = port.read().form
  }
  private validate(id: Species) {
    return (
      available(this.port.read(), id, this.port.grounded(), this.cooldown, this.config) ??
      this.port.restriction(id) ??
      (this.port.fits(id) ? undefined : 'space')
    )
  }
  request(id: Species) {
    if (this.phase !== 'stable') return 'busy'
    this.phase = 'validating'
    let failure: Failure | undefined
    try {
      failure = this.validate(id)
    } catch {
      failure = 'failed'
    }
    if (failure) {
      this.phase = 'stable'
      this.port.cue(failure, id)
      return failure
    }
    this.origin = this.port.read().form
    this.target = id
    this.progress = 0
    this.phase = 'awakening'
    this.port.cue('start', id)
  }
  private commit() {
    const id = this.target
    this.phase = 'switching'
    let failure: Failure | undefined
    try {
      failure = this.validate(id)
      if (!failure) {
        const energy = this.port.read().energy - species[id].energy.activation
        this.port.install({ form: id, energy })
      }
    } catch {
      failure = 'failed'
    }
    if (failure) {
      this.phase = 'failed'
      this.port.cue(failure, id)
    } else {
      this.phase = 'forming'
      this.port.cue('success', id)
    }
  }
  step(dt: number) {
    if (this.phase === 'stable') {
      this.cooldown = Math.max(0, this.cooldown - dt)
      return
    }
    this.progress = Math.min(1, this.progress + dt / this.config.duration)
    if (this.progress >= 0.2 && this.phase === 'awakening') this.phase = 'dissolving'
    if (this.progress >= 0.5 - 1e-8 && this.phase === 'dissolving') this.commit()
    if (this.progress >= 0.84 && this.phase === 'forming') this.phase = 'recovering'
    if (this.progress >= 1 - 1e-8) {
      if (this.phase !== 'failed') this.cooldown = this.config.cooldown
      this.progress = 0
      this.phase = 'stable'
    }
  }
}
