import { useEffect, useMemo } from 'react'
import { RigidBody } from '@react-three/rapier'
import type { Material } from 'three'
import { randomStream } from '../../utils/math'
import { Grove } from '../world/Grove'
import type { Instance } from '../world/flora'
import { Shapes, type Point } from '../world/shapes'
import { ground } from '../world/terrain'
import { lane, length, logs, narrows, project } from './escape'

// The shrine swaps the valley props for this temporary forest, retaining the
// original height mesh. Rendered wood is also the fixed collision surface.
function buildForest() {
  const trees: Instance[][] = [[], [], [], []]
  const wood = new Shapes(),
    paint = new Shapes(),
    light = new Shapes(),
    leaf = new Shapes()
  const rand = randomStream(1142)
  function point(m: number, side = 0, lift = 0): Point {
    const [x, z] = lane(m, side)
    return [x, ground(x, z) + lift, z]
  }
  for (let x = -54; x <= 19; x += 3.3)
    for (let z = -54; z <= 55; z += 3.3) {
      const u = x + rand() * 2,
        v = z + rand() * 2
      const { at, distance } = project(u, v)
      if (distance < (at < 4 ? 5 : 3.65) || distance > 16 || Math.hypot(u + 8, v + 18) < 5) continue
      const size = 1 + rand() * 0.85,
        k = Math.floor(rand() * 4),
        y = ground(u, v)
      trees[k].push({ x: u, y, z: v, size, angle: rand() * 6.28 })
      const r = (k < 2 ? 0.23 : 0.41) * size
      wood.branch([u, y - 1, v], [u, y + 4.6 * size, v], r, r * 0.43, '#54382a')
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1 + u
        const p = u + Math.sin(a) * 1.38,
          q = v + Math.cos(a) * 1.38
        wood.branch([u, y + 0.8, v], [p, ground(p, q) - 0.12, q], r * 0.86, 0.08, '#66402c')
        leaf.clump([p, ground(p, q), q], [0.53, 0.37, 0.54], j ? '#648338' : '#9aae44')
      }
    }
  // Small triangles hug the same terrain diagonal as the player. A warm
  // translucent wash surrounds each pair of bright, tapered chevrons.
  for (let m = 0; m < length - 2; m += 0.25) {
    const width = 1.22 + 0.12 * Math.sin(m * 1.8) + rand() * 0.08
    for (let side = -1; side <= 0; side++) {
      const a = point(m, side * width, 0.032),
        b = point(m, (side + 1) * width, 0.032)
      const c = point(m + 0.25, side * width, 0.032),
        d = point(m + 0.25, (side + 1) * width, 0.032)
      paint.tri(a, b, c, '#d99745')
      paint.tri(c, b, d, '#d99745')
    }
  }
  for (let m = 1; m < length - 2; m += 2.35) {
    if (logs.some((l) => Math.abs(m - l) < 0.95)) continue
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const edge = (j: number, t: number) => point(m - j * 0.15 + t, side * j * 0.14, 0.105)
        const a = edge(i, 0),
          b = edge(i + 1, 0),
          c = edge(i, 0.28 - i * 0.04),
          d = edge(i + 1, 0.24 - i * 0.04)
        light.tri(a, b, c, '#ffdf72')
        light.tri(b, d, c, '#ffed96')
      }
      for (let j = 0; j < 3; j++)
        light.clump(
          point(m + j * 0.62, side * (0.79 + rand() * 0.14), 0.1),
          [0.043, 0.035, 0.06],
          '#ffcc52',
        )
    }
  }
  for (const m of logs) {
    wood.branch(point(m, -1.45, 0.23), point(m, 1.45, 0.23), 0.34, 0.27, '#65402b', 11)
    for (const side of [-1, 1]) {
      wood.branch(
        point(m, 1.45 * side, 0.23),
        point(m, 1.48 * side, 0.23),
        0.21,
        0.21,
        '#e0ab69',
        10,
      )
      wood.branch(point(m, side, 0.3), point(m + 0.15, side * 1.13, 0.69), 0.13, 0.075, '#74523a')
      leaf.clump(point(m, side * 0.76, 0.51), [0.38, 0.09, 0.29], '#92aa40')
    }
  }
  for (const m of narrows)
    for (const sign of [-1, 1]) {
      wood.branch(point(m, sign * 3, -0.32), point(m, sign * 1.47, 1.8), 1, 0.54, '#62422d')
      wood.branch(point(m, sign * 1.47, 1.8), point(m + 1, sign * 2.5, 3.5), 0.54, 0.13, '#72513a')
      for (const j of [-1, 1])
        wood.branch(
          point(m, sign * 1.6, 1.6),
          point(m + j * 2, sign * 2.25, -0.2),
          0.36,
          0.14,
          '#865734',
        )
      leaf.clump(point(m, sign * 2, 2.8), [0.86, 0.63, 0.95], '#779f38', 1)
    }
  const [x, z] = lane(length),
    y = ground(x, z)
  for (const side of [-1, 1]) {
    // A 0.94 m throat fits the Rabbit but rejects the wolf's 1.12 m sweep.
    wood.branch(
      [x + side * 0.94, y - 1, z + 1.65],
      [x + side * 0.94, y + 1.36, z + 1.65],
      0.47,
      0.47,
      '#704631',
      12,
    )
    wood.clump([x + side * 2, y, z], [1.43, 2.3, 2.72], '#60412e', 2)
    wood.branch(
      [x + side * 1.4, y + 1.5, z + 1.2],
      [x + side * 2.6, y - 1.2, z + 4],
      0.67,
      0.2,
      '#805331',
    )
    for (let j = 0; j < 9; j++)
      leaf.clump(
        [x + side * (0.45 + rand() * 2), y + 1.5 + rand(), z + rand() * 2 - 1],
        [0.95, 0.69, 0.93],
        j % 2 ? '#577731' : '#86a33c',
        1,
      )
    for (let j = 0; j < 6; j++) {
      const u = x + side * (0.52 + j * 0.14),
        v = z + 1.8 + j * 0.23,
        h = ground(u, v)
      leaf.branch([u, h, v], [u, h + 0.21, v], 0.04, 0.03, '#efdb9d')
      light.clump([u, h + 0.23, v], [0.13, 0.074, 0.13], '#ffc349', 1)
    }
  }
  wood.clump([x, y + 1.86, z], [2.4, 0.91, 2.24], '#563728', 2)
  wood.clump([x, y, z - 2.35], [2.95, 2.38, 1.1], '#60412e', 1)
  wood.branch([x, y + 1, z], [x + 0.28, y + 7, z], 1.28, 0.81, '#583d2a', 12)
  return {
    trees,
    wood: wood.geometry(),
    paint: paint.geometry(),
    light: light.geometry(),
    leaf: leaf.geometry(),
  }
}
export function EscapeForest({ canopy }: { canopy: Material }) {
  const forest = useMemo(buildForest, [])
  useEffect(
    () => () => {
      forest.wood.dispose()
      forest.paint.dispose()
      forest.light.dispose()
      forest.leaf.dispose()
    },
    [forest],
  )
  return (
    <>
      {forest.trees.map((items, i) => (
        <Grove key={i} species={i} items={items} material={canopy} />
      ))}
      <RigidBody type="fixed" colliders="trimesh">
        <mesh geometry={forest.wood} castShadow receiveShadow>
          <meshStandardMaterial vertexColors flatShading />
        </mesh>
      </RigidBody>
      <mesh geometry={forest.leaf} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={forest.paint}>
        <meshBasicMaterial side={2} vertexColors transparent opacity={0.26} depthWrite={false} />
      </mesh>
      <mesh geometry={forest.light}>
        <meshBasicMaterial side={2} vertexColors toneMapped={false} />
      </mesh>
    </>
  )
}
