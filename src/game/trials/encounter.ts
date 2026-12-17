import { animal, ecology, type Habitat, type Position } from '../creatures/wildlifeAI.ts'
import type { Animal } from './course.ts'

export function encounter(
  form: Animal,
  ground: Habitat['height'],
  rival = false,
  spawn?: { id: string; x: number; z: number },
) {
  const hunter = form === 'rabbit' || rival
  const kind = hunter ? 'wolf' : 'rabbit'
  const x = spawn?.x ?? (form === 'rabbit' ? -32 : 0)
  const z = spawn?.z ?? (form === 'rabbit' ? 28 : rival ? 49 : form === 'wolf' ? 41 : 1)
  const agent = animal({
    kind,
    x,
    z,
    y: ground(x, z),
    resident: true,
    seed: 71,
    id: spawn?.id ?? 'trial-' + form + '-' + kind,
    owner: spawn?.id ?? 'trial',
  })
  const { a } = agent
  let direction = 1
  const event = { agent, pursued: false, hunted: false, locked: false, rivalDefeated: false }
  // Use the resident rig and collision queries with a short patrol instead of
  // the open-world territory leash. The chase follows the actual player.
  agent.update = (habitat: Habitat, player: Position, dt: number) => {
    const radius = ecology[kind].radius
    if (!hunter && Math.abs(a.z - z) > 3) direction = a.z > z ? -1 : 1
    const dx = hunter ? player.x - a.x : x - a.x
    const dz = hunter ? player.z - a.z : direction * 3
    const distance = Math.hypot(dx, dz)
    a.target = hunter ? 'player' : ''
    a.role = hunter ? 'predator' : 'prey'
    a.state = hunter ? 'pursue' : 'flee'
    a.yaw = Math.atan2(-dx, -dz)
    a.clip = 'idle'
    a.speed = 0
    // Brake within bite reach before the clearance sweep steers around the player.
    if (hunter && distance < (rival ? 1.55 : 1.1)) return
    const speed = hunter ? (rival ? 6 : 5) : form === 'wolf' ? 2.4 : 1.4
    for (const offset of [0, 0.72, -0.72, 1.35, -1.35]) {
      const yaw = a.yaw + offset
      const u = a.x - Math.sin(yaw) * speed * dt,
        v = a.z - Math.cos(yaw) * speed * dt
      const y = habitat.height(u, v)
      if (
        !habitat.supported(u, v) ||
        y < habitat.water(u, v) ||
        Math.abs(y - a.y) > speed * dt ||
        !habitat.clear(a, { x: u, y, z: v }, radius, true)
      )
        continue
      Object.assign(a, { x: u, y, z: v, yaw, speed, clip: hunter ? 'run' : 'hop' })
      if (hunter) event.pursued = true
      return
    }
    direction *= -1
  }
  return event
}
export type Encounter = ReturnType<typeof encounter>
