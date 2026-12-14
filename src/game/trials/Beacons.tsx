import { useGame } from '../../stores/game'
import { useTrial } from '../../stores/trials'
import { ground } from '../world/terrain'
import { Sparkles } from '@react-three/drei'

export function Beacons() {
  const course = useTrial((s) => (s.phase === 'running' ? s.course : undefined))
  const index = useTrial((s) => s.index)
  const reduced = useGame((s) => s.reduced)
  if (!course) return null
  const gate = course.steps[index]
  const [x, z] = gate.point
  const air = gate.kind === 'fly' || gate.kind === 'glide'
  const flat = gate.kind === 'perch' || gate.kind === 'fragment'
  const r = air ? gate.radius : flat ? gate.radius * 0.72 : gate.kind === 'creep' ? 0.24 : 1
  if (gate.kind === 'takeoff') return null
  const y = gate.y ?? ground(x, z)
  return (
    <group position={[x, y + (flat ? 0.16 : air ? 0 : r), z]}>
      <group rotation={[flat ? Math.PI / 2 : 0, flat ? 0 : course.yaw, 0]}>
        <mesh>
          <torusGeometry args={[r, 0.036 * r, 6, 56]} />
          <meshBasicMaterial color="#ffe18a" toneMapped={false} />
        </mesh>
        <mesh>
          <torusGeometry args={[r * 1.11, 0.01 * r, 6, 56]} />
          <meshBasicMaterial color="#78fff5" toneMapped={false} />
        </mesh>
      </group>
      {gate.kind === 'fragment' && (
        <mesh position-y={0.8} scale={[0.27, 0.6, 0.27]}>
          <octahedronGeometry />
          <meshStandardMaterial color="#ffda77" emissive="#ff9421" emissiveIntensity={1.4} />
        </mesh>
      )}
      {!reduced && (
        <Sparkles count={24} size={3} speed={0.45} color="#fff4b0" scale={[r * 2, r * 2, 1]} />
      )}
    </group>
  )
}
