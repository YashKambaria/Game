import type { CreatureForm, Id, PlayerKey, WorldId } from './world.ts'

export interface EncounterKey {
  readonly worldId: WorldId
  readonly encounterId: Id<'encounter'>
}

export interface Participant extends EncounterKey, PlayerKey {}

export type ContributionType = 'scout' | 'mark' | 'track' | 'combat'

// Server evidence only. Form describes the event and never partitions the ledger.
export interface Contribution extends Participant {
  readonly eventId: Id<'authoritative-event'>
  readonly type: ContributionType
  readonly form: CreatureForm
  readonly value: number
  readonly timestamp: number // server Unix milliseconds
}

export interface EncounterLedger extends EncounterKey {
  readonly entries: readonly Contribution[]
  readonly status: 'open' | 'settled'
}

// Phase 11.6C port. Implementations must serialize writes per encounter.
// Keep evidence through shifts, disconnects and world suspension.
export interface ContributionLedger {
  read(key: EncounterKey): Promise<EncounterLedger | null>
  // Unique server event per encounter. Scout and mark each count once per participant.
  // Track/combat need distinct validated progress and bounded credit, even with fresh IDs.
  append(
    event: Contribution,
  ): Promise<
    'accepted' | 'duplicate-event' | 'already-credited' | 'no-progress' | 'capped' | 'closed'
  >
  // Atomically close the encounter and write at most one personal receipt per participant.
  // Retrying the same (world, encounter) must never pay again.
  settleOnce(key: EncounterKey): Promise<'settled' | 'already-settled' | 'unknown'>
}
