// Ephemeral development protocol. No player or world identifiers.
export const probeRoom = 'sync_probe'
export interface ProbeState {
  readonly clients: number
  readonly ticks: number
  readonly count: number
}
export interface ProbeInput {
  delta: 1 | -1
}
