// Wire and persistence boundaries only. IDs serialize as strings, but are not interchangeable.
declare const identity: unique symbol
export type Id<Kind extends string> = string & { readonly [identity]: Kind }
export type AccountId = Id<'account'>
export type WorldId = Id<'world'>
export type PlayerId = Id<'world-player'>
export type CreatureForm = 'human' | 'rabbit' | 'wolf' | 'eagle'
export type Trial = Exclude<CreatureForm, 'human'>

export interface Account {
  readonly accountId: AccountId
}

export interface PlayerKey {
  readonly worldId: WorldId
  readonly playerId: PlayerId
}

// One stable player per (world, account), independent of online sessions.
export interface Membership extends PlayerKey {
  readonly accountId: AccountId
}

export interface Receipt {
  readonly amount: number
  readonly at: number
}

export interface World {
  readonly worldId: WorldId
  readonly creator: AccountId
  readonly access: 'invite-only'
  readonly capacity: number // target 10–50, validated when creation is implemented
  readonly pvpEnabled: boolean
  readonly missions: Readonly<Record<string, { stage: string; completed: boolean }>>
  // Read directly for every member, including later arrivals. Never copy into personal XP.
  readonly missionRewards: Readonly<Record<string, Receipt>>
}

export interface WorldPlayer extends PlayerKey {
  readonly checkpoint: string
  readonly form: CreatureForm
  readonly resources: Readonly<
    Record<'hp' | 'stamina' | 'oxygen' | 'satiety' | 'hydration', number>
  >
  readonly huntingRewards: Readonly<Partial<Record<Id<'encounter'>, Receipt>>>
  readonly trials: Readonly<Partial<Record<Trial, Receipt>>>
  readonly unlocked: readonly CreatureForm[]
}
