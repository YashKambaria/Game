import * as T from 'three'
export type Point = [number, number, number]
type Shade = string | T.Color
const solids = new Map<number, T.BufferGeometry>()
// Batch colored faces into one non-indexed mesh. Coordinates stay in model space.
export class Shapes {
  private positions: number[] = []
  private colors: number[] = []
  private tint = new T.Color()
  tri(a: Point, b: Point, c: Point, color: Shade) {
    this.positions.push(...a, ...b, ...c)
    const { r, g, b: blue } = this.tint.set(color)
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
  }
  add(g: T.BufferGeometry, p: Point, size: Point, color: Shade, rot: Point = [0, 0, 0]) {
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...rot))
      .scale(new T.Vector3(...size))
      .setPosition(...p)
    const v = new T.Vector3()
    const pos = g.getAttribute('position')
    const { r, g: green, b } = this.tint.set(color)
    for (let i = 0; i < (g.index?.count ?? pos.count); i++) {
      v.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(m)
      this.positions.push(v.x, v.y, v.z)
      this.colors.push(r, green, b)
    }
  }
  clump(p: Point, size: Point, color: Shade, detail = 0, rot?: Point) {
    if (!solids.has(detail)) solids.set(detail, new T.IcosahedronGeometry(1, detail))
    this.add(solids.get(detail)!, p, size, color, rot)
  }
  branch(a: Point, b: Point, r: number, end: number, color: Shade, sides = 7) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b)
    const delta = to.clone().sub(from)
    const g = new T.CylinderGeometry(end, r, delta.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
    this.add(g, from.lerp(to, 0.5).toArray(), [1, 1, 1], color)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    return g
  }
}
