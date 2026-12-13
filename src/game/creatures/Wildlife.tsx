import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Quaternion, Vector3 } from 'three'
import { ground } from '../world/terrain'
import { species, type Species } from './registry'
import { useCreature } from './asset'
import { useGame } from '../../stores/game'

interface Display {
  animal: Species
  x: number
  z: number
  heading: number
  sequence: string[]
}
const residents: Display[] = [
  {
    animal: 'rabbit',
    x: -1.83,
    z: 11.86,
    heading: -2.06,
    sequence: ['sniff', 'idle', 'earTwitch', 'sit', 'lookAround'],
  },
  {
    animal: 'rabbit',
    x: -2.36,
    z: 11.48,
    heading: -0.93,
    sequence: ['sit', 'lookAround', 'sniff', 'idle'],
  },
  { animal: 'wolf', x: -29.7, z: 4.88, heading: -2.22, sequence: ['idle', 'sniff', 'sit', 'howl'] },
  { animal: 'eagle', x: 33, z: 17, heading: 0, sequence: ['glide', 'flap', 'bankLeft', 'glide'] },
]
function Resident({ animal, x, z, heading, sequence }: Display) {
  const { root, animator } = useCreature(species[animal])
  const slope = useMemo(() => {
    if (animal === 'eagle') return new Quaternion()
    const span = animal === 'wolf' ? 0.45 : 0.17
    const up = new Vector3(0, 1, 0)
    const normal = new Vector3(
      ground(x - span, z) - ground(x + span, z),
      2 * span,
      ground(x, z - span) - ground(x, z + span),
    ).normalize()
    return new Quaternion()
      .setFromUnitVectors(up, normal)
      .multiply(new Quaternion().setFromAxisAngle(up, heading))
  }, [x, z, heading, animal])
  const group = useRef<Group>(null!)
  const timer = useRef({ clock: 0, index: -1 })
  useFrame(({ camera }, dt) => {
    if (useGame.getState().paused) return
    const t = timer.current
    const obj = group.current
    t.clock += Math.min(0.09, dt)
    if (animal === 'eagle') {
      const a = t.clock * 0.36
      obj.position.set(x + 10 * Math.cos(a), 24 + Math.sin(a * 2), z + 10 * Math.sin(a))
      obj.rotation.y = Math.PI - a
    }
    obj.visible = obj.position.distanceToSquared(camera.position) < (animal === 'eagle' ? 87 : 36) ** 2
    if (!obj.visible) return
    const i = Math.floor(t.clock / 4) % sequence.length
    if (i !== t.index) {
      animator.play(sequence[i], { fade: 0.36 })
      t.index = i
    }
    animator.update(Math.min(0.09, dt))
  })
  return (
    <group ref={group} position={[x, ground(x, z), z]} quaternion={slope}>
      <primitive object={root} />
    </group>
  )
}
export function Wildlife() {
  return residents.map((resident) => <Resident key={resident.x} {...resident} />)
}
