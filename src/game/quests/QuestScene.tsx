import { VillageProps } from './VillageProps'
import { useRef } from 'react'
import { Billboard, Line, Sparkles } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import type { Group } from 'three'
import { context, useQuests } from '../../stores/quests'
import { useGame } from '../../stores/game'
import { useCreature } from '../creatures/asset'
import { species } from '../creatures/registry'
import { ground } from '../world/terrain'
import { pose } from '../world/navigation/pose'
import { crossing } from '../world/basin/routes'
import { bridgeDeck, glyphs } from './catalog'

const gold = '#ffce61',
  teal = '#74ffee'
function Sigil({ index, lit }: { index: number; lit: boolean }) {
  const color = lit ? teal : gold
  return (
    <Billboard>
      <mesh>
        <circleGeometry args={[0.35, 32]} />
        <meshStandardMaterial color="#123032" />
      </mesh>
      <mesh position-z={0.01}>
        <ringGeometry args={[0.3, 0.33, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {index < 2 && (
        <mesh position-z={0.02}>
          <circleGeometry args={[index === 0 ? 0.2 : 0.125, 24]} />
          <meshBasicMaterial color={color} />
        </mesh>
      )}
      {index === 0 ? (
        <mesh position={[0.08, 0.04, 0.03]}>
          <circleGeometry args={[0.17, 24]} />
          <meshBasicMaterial color="#123032" />
        </mesh>
      ) : (
        Array.from({ length: index === 1 ? 8 : 4 }, (_, i) => (
          <group key={i} rotation-z={(i * Math.PI) / (index === 1 ? 4 : 2)}>
            <mesh position={[0, index === 1 ? 0.205 : 0.11, 0.03]}>
              <coneGeometry args={[index === 1 ? 0.04 : 0.07, index === 1 ? 0.106 : 0.26, 4]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        ))
      )}
    </Billboard>
  )
}
function Leveret({ carried, safe }: { carried: boolean; safe: boolean }) {
  const { root, animator } = useCreature(species.rabbit, true)
  const ref = useRef<Group>(null!)
  useFrame((_, dt) => {
    if (useGame.getState().paused) return
    if (carried) {
      const yaw = -pose.heading
      ref.current.rotation.y = yaw
      ref.current.position.set(
        pose.x + 0.28 * Math.sin(yaw),
        pose.y + 0.98,
        pose.z + 0.28 * Math.cos(yaw),
      )
    }
    const clip = safe ? 'sniff' : 'crouch'
    if (animator.state !== clip) animator.play(clip, { next: null, force: true })
    animator.update(dt)
  })
  const x = safe ? -3 : -25,
    z = safe ? 13 : 9
  return (
    <group ref={ref} position={[x, ground(x, z), z]}>
      <group scale={0.74}>
        <primitive object={root} />
      </group>
      {!safe && !carried && (
        <mesh rotation-x={Math.PI / 2} position-y={0.13}>
          <torusGeometry args={[0.35, 0.026, 6, 24]} />
          <meshStandardMaterial color="#ad7545" />
        </mesh>
      )}
    </group>
  )
}
function Slab({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <RigidBody type="fixed" position={[-786 + x, ground(-786, -269) + 1.77, -269 + z]}>
      <mesh castShadow>
        <boxGeometry args={[w, 4, d]} />
        <meshStandardMaterial color="#394357" />
      </mesh>
      {[-1, 1].map((i) => (
        <mesh key={i} position={[i * w * 0.38, 0, d / 2]}>
          <boxGeometry args={[0.055, 3.6, 0.04]} />
          <meshBasicMaterial color="#60bbbb" />
        </mesh>
      ))}
    </RigidBody>
  )
}
export function QuestScene() {
  const { active, choices } = useQuests((s) => s.log)
  const complete = (id: string) => context().has('quest:' + id)
  const lit = (id: string, step: string) => complete(id) || !!active[id]?.includes(step)
  const fork = lit('moon', 'fork')
  return (
    <>
      <VillageProps />
      {(active.ring || complete('ring')) &&
        glyphs.map(({ point: [x, z] }, i) => (
          <group key={i} position={[x, ground(x, z) + 0.88, z]}>
            <Sigil index={i} lit={lit('ring', ['night', 'dawn', 'dusk'][i])} />
          </group>
        ))}
      {complete('ring') && (
        <Sparkles
          position={[-8, ground(-8, -18) + 2.2, -18]}
          count={32}
          scale={2}
          color={teal}
          size={5}
        />
      )}
      {(active.echoes || complete('echoes')) && (
        <Leveret
          key={String(complete('echoes')) + active.echoes?.length}
          carried={!!active.echoes?.includes('snare')}
          safe={complete('echoes')}
        />
      )}
      {(active.oath || complete('oath')) &&
        [-1, 1].map((s) => {
          const on = lit('oath', s < 0 ? 'west-lens' : 'east-lens')
          const x = -354 + s * 2.76
          return (
            <group key={s}>
              <group position={[x, 7.8, -99.9]} rotation-y={on ? -s * 2.45 : 0}>
                <mesh>
                  <cylinderGeometry args={[0.05, 0.09, 1.5, 8]} />
                  <meshStandardMaterial color="#845129" />
                </mesh>
                <mesh position-y={0.6}>
                  <torusGeometry args={[0.52, 0.073, 8, 32]} />
                  <meshStandardMaterial color={gold} />
                </mesh>
                <mesh position-y={0.6}>
                  <circleGeometry args={[0.5, 32]} />
                  <meshBasicMaterial color={on ? gold : '#6fb0be'} side={2} />
                </mesh>
              </group>
              {on && (
                <Line
                  points={[
                    [x, 8.4, -99.9],
                    [-354, 8.1, -103.55],
                  ]}
                  color={gold}
                  lineWidth={3}
                />
              )}
            </group>
          )
        })}
      {complete('oath') && (
        <group position={[-354, 8.1, -103.55]} scale={2}>
          <Sigil index={1} lit={false} />
          <Sparkles count={30} scale={1.6} color={gold} />
        </group>
      )}
      {active.return?.includes('witness') &&
        active.return.includes('manifest') &&
        [
          [-43, 198],
          [-37, 191.3],
          [-46.8, 195],
        ].map(([x, z]) => (
          <group key={x} position={[x, 8.15, z]} scale={0.52}>
            <Sigil index={2} lit={false} />
          </group>
        ))}
      {active.return?.includes('manifest') && (
        <Sparkles position={[-48.5, 7.6, 202.85]} scale={2} count={15} color={teal} />
      )}
      {complete('return') && (
        <group position={[-37, 6.2, 191.3]}>
          <mesh position-y={2}>
            <cylinderGeometry args={[0.04, 0.06, 4]} />
            <meshStandardMaterial color="#694521" />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0.51, 3.85 - i * 0.22, 0]}>
              <boxGeometry args={[1, 0.22, 0.04]} />
              <meshStandardMaterial color={i === 1 ? gold : '#c73529'} />
            </mesh>
          ))}
        </group>
      )}
      {lit('water', 'bearing') && (
        <mesh position={[787.8, 9.68, 231]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.34, 0.08, 8, 24]} />
          <meshStandardMaterial color="#de9140" metalness={0.5} />
        </mesh>
      )}
      {lit('moon', 'mouth') && (
        <>
          <Slab x={0} z={2.1} w={1.35} d={3.65} />
          {!complete('moon') && (
            <Slab
              key={choices?.fork}
              x={!fork ? 0 : choices?.fork === 'root' ? 1 : -1}
              z={-0.94}
              w={fork ? 3.7 : 5.7}
              d={0.44}
            />
          )}
          {[-1, 1].map((s) => (
            <group key={s} position={[-786 + s * 1.95, ground(-786, -269) + 1, -269.55]}>
              <Sigil
                index={s < 0 ? 0 : 2}
                lit={complete('moon') || choices?.fork === (s < 0 ? 'root' : 'stream')}
              />
            </group>
          ))}
          {fork && (
            <Sparkles
              position={[-786, ground(-786, -269) + 1, -271.5]}
              scale={[4, 2, 2]}
              color={teal}
              size={complete('moon') ? 8 : 4}
              count={55}
            />
          )}
        </>
      )}
      {active.crossing?.includes('approach') &&
        [-6, 6].map((dx, i) => (
          <RigidBody type="fixed" key={dx} position={[crossing + dx, bridgeDeck + 0.32, -320]}>
            <mesh castShadow>
              <boxGeometry args={[0.44, 0.64, 7.4]} />
              <meshStandardMaterial color="#633c2a" />
            </mesh>
            {[-3, -2, -1, 0, 1, 2, 3].map((z) => (
              <mesh key={z} position-z={z}>
                <boxGeometry args={[0.46, 0.66, 0.13]} />
                <meshStandardMaterial color={lit('crossing', 'jump' + i) ? teal : gold} />
              </mesh>
            ))}
          </RigidBody>
        ))}
    </>
  )
}
