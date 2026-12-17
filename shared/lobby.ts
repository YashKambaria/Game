import type { CreatureForm, PlayerId, WorldId } from './world.ts'

export interface LobbyWorld {
  id: WorldId
  name: string
  owner: string
  mine: boolean
  capacity: number
  pvp: boolean
  playerId: PlayerId
  presenceKey: string
  members: { id: PlayerId; name: string; avatar: CreatureForm; owner: boolean }[]
  invites: { id: string; created: string }[]
}
export type LobbyAction =
  'list' | 'create' | 'join' | 'leave' | 'save' | 'invite' | 'remove' | 'revoke' | 'delete'
