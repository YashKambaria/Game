import { Shapes } from '../shapes'
import { randomStream } from '../../../utils/math'

export function crown(simple: boolean) {
  const s = new Shapes(),
    rand = randomStream(512)
  s.branch([0, -0.9, 0], [0, 5.1, 0], 0.4, 0.17, '#684735', 6)
  for (let i = 0; i < (simple ? 3 : 7); i++) {
    const a = i * 2.4,
      x = Math.cos(a) * 1.69,
      z = Math.sin(a) * 1.69,
      y = 4.1 + 0.39 * i + rand() * 0.8
    if (!simple) s.branch([0, 1.6 + 0.35 * i, 0], [x, y, z], 0.18, 0.08, '#725238', 5)
    const col = i < 2 ? '#347551' : i < 4 ? '#509147' : '#88b94d'
    s.clump([x, y, z], [2.44, 1.83, 2.25], col, 0, [0.19, a, 0.05])
  }
  s.clump([0, 6.63, 0], [2.72, 2.18, 2.71], '#89b94c', simple ? 0 : 1)
  return s.geometry()
}
export function reed() {
  const s = new Shapes()
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      x = Math.cos(a) * 0.37,
      z = Math.sin(a) * 0.37,
      h = 0.8 + i * 0.075
    s.tri(
      [x - 0.08, -0.3, z],
      [x + 0.08, -0.3, z],
      [x * 1.38, h, z * 1.38],
      i % 2 ? '#8bab44' : '#577f40',
    )
    if (i % 3 === 0) s.clump([x * 1.36, h, z * 1.36], [0.05, 0.19, 0.06], '#9a693e')
  }
  return s.geometry()
}
