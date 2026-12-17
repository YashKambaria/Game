import type {
  AccountId,
  Membership,
  PlayerKey,
  World,
  WorldId,
  WorldPlayer,
} from '../../shared/world.ts'
import type { EncounterLedger } from '../../shared/hunting.ts'

export interface FrozenWorld {
  readonly version: 1
  readonly revision: number
  readonly world: World
  readonly players: readonly WorldPlayer[]
  readonly encounters: readonly EncounterLedger[]
}

export interface WorldRepository {
  membership(worldId: WorldId, accountId: AccountId): Promise<Membership | null>
  player(key: PlayerKey): Promise<WorldPlayer | null>
  restore(worldId: WorldId): Promise<FrozenWorld | null>
  // Commit the complete snapshot only if its base revision is still current.
  save(snapshot: FrozenWorld): Promise<'committed' | 'conflict'>
}

export interface AuthoritativeSimulation {
  readonly worldId: WorldId
  step(deltaMs: number): void
  freeze(): FrozenWorld
}

export interface SimulationFactory {
  restore(snapshot: FrozenWorld): AuthoritativeSimulation
}
