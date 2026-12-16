import { useMemo, useEffect } from 'react'
import { DoubleSide } from 'three'
import { RigidBody } from '@react-three/rapier'
import { model } from '../resources/ForageField'
import { context, useQuests } from '../../stores/quests'
import { apples, planks } from './village'
import { ground } from '../world/terrain'

function Resource({ kind, x, z }: { kind: 'fruit' | 'bundle'; x: number; z: number }) {
  const geometry = useMemo(() => model(kind), [kind])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[x, ground(x, z), z]}>
      <meshStandardMaterial vertexColors flatShading side={DoubleSide} />
    </mesh>
  )
}
function Board({ x, y, z, bad = false }: { x: number; y: number; z: number; bad?: boolean }) {
  return (
    <mesh position={[x, y, z]} rotation-y={bad ? 0.38 : 0} castShadow>
      <boxGeometry args={[bad ? 0.77 : 1.55, 0.09, 0.35]} />
      <meshStandardMaterial color={bad ? '#543525' : '#be8346'} />
    </mesh>
  )
}
export function VillageProps() {
  const active = useQuests((s) => s.log.active)
  const done = (id: string) => context().has('quest:' + id)
  return (
    <>
      {active.harvest?.includes('harvest-order') &&
        apples.map(
          ([x, z], i) =>
            !active.harvest.includes('apple-' + i) && <Resource key={i} x={x} z={z} kind="fruit" />,
        )}
      {active.supplies?.includes('lost-order') && !active.supplies.includes('parcel') && (
        <Resource x={-47} z={202} kind="bundle" />
      )}
      {active.planking?.includes('wood-order') &&
        planks.map(
          ([x, z], i) =>
            !active.planking.includes('board-' + i) && (
              <Board key={i} x={x} y={ground(x, z) + 0.09} z={z} />
            ),
        )}
      {(active.planking || done('planking')) &&
        [-1, 0, 1].map((i) => (
          <Board key={i} x={801.6} y={10.09} z={234 + i * 0.37} bad={!done('planking')} />
        ))}
      {done('planking') && (
        <RigidBody type="fixed" position={[802.28, 10.52, 234]}>
          <mesh>
            <boxGeometry args={[0.12, 0.14, 3.3]} />
            <meshStandardMaterial color="#ae7447" />
          </mesh>
          {[-1.5, 1.5].map((z) => (
            <mesh position={[0, -0.24, z]} key={z}>
              <boxGeometry args={[0.13, 0.65, 0.13]} />
              <meshStandardMaterial color="#74452a" />
            </mesh>
          ))}
        </RigidBody>
      )}
      {active.well?.includes('well-order') &&
        !active.well.includes('rope') &&
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[-31, 6.32 + i * 0.08, 191.5]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.34, 0.05, 7, 28]} />
            <meshStandardMaterial color="#daaa5f" />
          </mesh>
        ))}
      {done('well') && (
        <group position={[-43, 6.2, 198]}>
          <mesh position-y={1.7}>
            <cylinderGeometry args={[0.027, 0.027, 1.8, 8]} />
            <meshStandardMaterial color="#dbb16c" />
          </mesh>
          <mesh position-y={1.07}>
            <cylinderGeometry args={[0.26, 0.2, 0.39, 10]} />
            <meshStandardMaterial color="#885232" />
          </mesh>
        </group>
      )}
      {(active.mill?.includes('install') || done('mill')) && (
        <mesh position={[787.8, 9.94, 231]}>
          <cylinderGeometry args={[0.12, 0.12, 0.55, 8]} />
          <meshStandardMaterial color="#dda841" />
        </mesh>
      )}
    </>
  )
}
