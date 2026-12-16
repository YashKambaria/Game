import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import type { Group } from 'three'
import { useTrial } from '../../stores/trials'
import { ground } from '../world/terrain'
import { roost, summit } from './course'

function Canyon() {
  return (
    <RigidBody type="fixed" colliders="hull">
      {[-1, 1].flatMap((side) =>
        Array.from({ length: 7 }, (_, i) => {
          const h = 19 + 3 * Math.cos(i * 2 + side),
            z = 42 - 3 * i
          return (
            <mesh
              key={side * 10 + i}
              position={[side * (8.7 + Math.sin(i)), h / 2 - 2, z]}
              rotation-y={i * 1.3}
              castShadow
              receiveShadow
            >
              <cylinderGeometry args={[3.1, 4.4, h, 7]} />
              <meshStandardMaterial flatShading color={['#777669', '#686963', '#837d70'][i % 3]} />
            </mesh>
          )
        }),
      )}
      <mesh position={[roost[0], summit / 2 - 1, roost[1]]}>
        <cylinderGeometry args={[4.9, 3.6, summit + 2, 12]} />
        <meshStandardMaterial color="#656461" flatShading />
      </mesh>
      <mesh position={[roost[0], summit - 0.6, roost[1]]}>
        <cylinderGeometry args={[5, 5, 0.44, 16]} />
        <meshStandardMaterial color="#f1af3c" />
      </mesh>
    </RigidBody>
  )
}
function Roots() {
  return (
    <RigidBody type="fixed" colliders="hull">
      <mesh position={[-32, ground(-32, 16) + 0.31, 16]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.38, 0.43, 4.5, 10]} />
        <meshStandardMaterial color="#6f4530" flatShading />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[-32 + side * 1.05, ground(-32, 12) + 0.32, 12]}>
          <cylinderGeometry args={[0.62, 0.74, 2.2, 9]} />
          <meshStandardMaterial color="#593726" flatShading />
        </mesh>
      ))}
    </RigidBody>
  )
}
export function Beacons() {
  const { course, phase, index, event } = useTrial()
  const marker = useRef<Group>(null!)
  useFrame(() => {
    if (!marker.current || !event) return
    const a = event.agent.a
    marker.current.position.set(a.x, a.y + 1.35, a.z)
  })
  if (phase !== 'running' || !course) return null
  const gate = course.steps[index]
  const [x, z] = gate.point
  const moving = ['hunt', 'defend', 'lock', 'strike'].includes(gate.kind)
  const jump = gate.kind === 'leap'
  const air = gate.kind === 'canyon'
  const markerZ = z + (jump ? 2.7 : 0)
  const markerY = (gate.y ?? ground(x, markerZ)) + (air ? 0 : 0.14)
  const radius = air || gate.kind === 'perch' ? gate.radius * 0.88 : jump ? 0.6 : 0.34
  return (
    <>
      {course.form === 'eagle' && <Canyon />}
      {course.form === 'rabbit' && <Roots />}
      {moving ? (
        <group ref={marker}>
          <mesh rotation-z={Math.PI}>
            <coneGeometry args={[0.19, 0.36, 6]} />
            <meshBasicMaterial color={gate.kind === 'defend' ? '#ff5c38' : '#ffe18a'} />
          </mesh>
        </group>
      ) : (
        !['track', 'trail', 'takeoff'].includes(gate.kind) && (
          <mesh position={[x, markerY, markerZ]} rotation-x={air ? 0 : Math.PI / 2}>
            <torusGeometry args={[radius, 0.055, 6, 56]} />
            <meshBasicMaterial color="#ffe18a" toneMapped={false} />
          </mesh>
        )
      )}
    </>
  )
}
