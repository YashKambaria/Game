import * as T from 'three'
import { Shapes, type Point } from '../../src/game/world/shapes.ts'

const coat = '#106067',
  trim = '#279394',
  gold = '#ffc15b',
  pants = '#313042'
const leather = '#67382b',
  strap = '#9c4d28',
  boot = '#43272a',
  dark = '#2d2029'
const skin = '#d48758',
  red = '#d8361b',
  scarlet = '#ff5926'
class Part extends Shapes {
  box(p: Point, size: Point, c: string, rot?: Point) {
    this.add(new T.BoxGeometry(), p, size, c, rot)
  }
  ring(y: number, h: number, bottom: number, top: number, depth: number, c: string) {
    this.add(new T.CylinderGeometry(top, bottom, h, 10), [0, y, 0], [1, 1, depth], c)
  }
}
function buildRig() {
  const root = new T.Group()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true })
  function bone(parent: T.Object3D, p: Point, draw: (s: Part) => void) {
    const s = new Part()
    draw(s)
    const obj = new T.Mesh(s.geometry(), mat)
    obj.position.set(...p)
    obj.castShadow = true
    obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  const torso = bone(root, [0, 0.86, 0], (s) => {
    s.ring(0.235, 0.41, 0.191, 0.255, 0.699, coat)
    s.ring(0.006, 0.21, 0.265, 0.19, 0.75, coat)
    s.ring(-0.094, 0.027, 0.269, 0.259, 0.75, gold)
    s.ring(-0.062, 0.03, 0.26, 0.248, 0.75, trim)
    s.ring(0.097, 0.081, 0.224, 0.215, 0.8, leather)
    s.box([0, 0.1, -0.174], [0.097, 0.074, 0.028], gold)
    s.box([0, 0.1, -0.194], [0.06, 0.041, 0.018], leather)
    s.box([-0.224, 0.061, 0], [0.117, 0.138, 0.148], strap)
    s.box([-0.227, 0.09, -0.07], [0.12, 0.067, 0.033], leather)
    s.ring(0.48, 0.15, 0.105, 0.097, 1, skin)
    for (const side of [-1, 1]) {
      s.box([0.146 * side, 0.301, -0.134], [0.054, 0.32, 0.038], leather, [0, 0, -side * 0.21])
      s.box([0.167 * side, 0.372, -0.155], [0.061, 0.04, 0.013], gold)
      s.box([0.179 * side, 0.448, 0], [0.06, 0.041, 0.31], strap)
    }
    // Scarf collar and folded edge.
    s.ring(0.466, 0.105, 0.212, 0.154, 0.99, red)
    s.ring(0.494, 0.049, 0.202, 0.169, 1, scarlet)
    s.clump([0.152, 0.473, 0.122], [0.093, 0.075, 0.074], red, 1)
    s.box([0, 0.44, -0.193], [0.065, 0.065, 0.017], gold, [0, 0, Math.PI / 4])
    s.box([0, 0.44, -0.205], [0.038, 0.038, 0.012], coat, [0, 0, Math.PI / 4])
    // Framed leather pack with a rolled blanket, bindings and brass clasp.
    s.box([0, 0.243, 0.204], [0.342, 0.357, 0.183], boot)
    s.box([0, 0.235, 0.229], [0.323, 0.324, 0.199], strap)
    s.box([0, 0.141, 0.321], [0.257, 0.138, 0.072], '#bd672e')
    s.box([0, 0.191, 0.358], [0.26, 0.041, 0.015], leather)
    s.box([0, 0.316, 0.33], [0.341, 0.13, 0.048], '#c97735')
    for (const side of [-1, 1]) {
      s.box([side * 0.117, 0.253, 0.358], [0.038, 0.29, 0.021], leather)
      s.box([side * 0.117, 0.257, 0.373], [0.046, 0.052, 0.014], gold)
      s.box([side * 0.117, 0.257, 0.381], [0.026, 0.03, 0.009], boot)
      s.box([side * 0.18, 0.183, 0.222], [0.072, 0.16, 0.117], leather)
    }
    s.box([0, 0.318, 0.36], [0.063, 0.063, 0.012], gold, [0, 0, Math.PI / 4])
    s.box([0, 0.318, 0.371], [0.032, 0.032, 0.012], coat, [0, 0, Math.PI / 4])
    s.branch([-0.248, 0.456, 0.258], [0.248, 0.456, 0.258], 0.077, 0.077, '#a4ac85', 12)
    for (const side of [-1, 1]) {
      s.branch([0.249 * side, 0.456, 0.258], [0.254 * side, 0.456, 0.258], 0.052, 0.052, '#667666', 12)
      s.branch([0.101 * side, 0.456, 0.258], [0.143 * side, 0.456, 0.258], 0.081, 0.081, leather, 12)
    }
  })
  const head = bone(torso, [0, 0.507, 0], (s) => {
    s.clump([0, 0.172, -0.012], [0.214, 0.231, 0.206], skin, 2)
    s.clump([0, 0.179, -0.209], [0.029, 0.033, 0.033], skin)
    for (const side of [-1, 1]) {
      s.clump([side * 0.205, 0.164, 0], [0.043, 0.064, 0.04], skin, 1)
      s.clump([side * 0.211, 0.111, 0.009], [0.02, 0.032, 0.021], gold)
      s.clump([side * 0.088, 0.19, -0.196], [0.031, 0.04, 0.019], dark, 1)
      s.clump([side * 0.084, 0.204, -0.215], [0.008, 0.012, 0.007], '#fff5d0')
      s.box([side * 0.089, 0.244, -0.192], [0.081, 0.015, 0.02], dark, [0, side * -0.3, side * 0.12])
    }
    // Smiling mouth, cheek freckles and a hammered gold scarf clasp.
    for (const side of [-1, 1]) {
      s.branch([0, 0.106, -0.197], [side * 0.044, 0.115, -0.19], 0.006, 0.004, '#732d24')
      for (let i = 0; i < 3; i++)
        s.clump(
          [side * (0.104 + i * 0.014), 0.15 + 0.008 * (i % 2), -0.19 + i * 0.01],
          [0.005, 0.005, 0.005],
          '#994529',
        )
    }
    s.clump([0, 0.273, 0.036], [0.258, 0.224, 0.249], dark, 1)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4
      const h = 0.252 - 0.082 * Math.cos(a)
      s.clump(
        [Math.sin(a) * 0.173, h, 0.048 + Math.cos(a) * 0.158],
        [0.092, 0.165, 0.093],
        ['#3c2530', '#482830', '#2d202b'][i % 3],
        0,
        [0.25, a, 0.36],
      )
    }
    for (let i = 0; i < 6; i++)
      s.clump(
        [0.14 * Math.sin(i), 0.404, 0.09 * Math.cos(i)],
        [0.104, 0.12, 0.126],
        i % 2 ? '#432632' : '#573036',
        0,
        [0.62, i, 0.49],
      )
    s.clump([0.024, 0.483, 0.109], [0.083, 0.082, 0.072], red)
    s.clump([0.024, 0.557, 0.142], [0.101, 0.113, 0.127], dark, 1, [-0.48, 0, 0])
  })
  const tails = [0, 1].map((i) =>
    bone(torso, [0.17, 0.467, 0.155], (s) => {
      s.box([0.017, 0.002, 0.161], [i ? 0.075 : 0.106, 0.024, 0.36], i ? red : scarlet)
      s.box([0.017, 0.001, 0.306], [i ? 0.061 : 0.093, 0.028, 0.02], gold)
      s.clump([0.015, 0, 0.353], [0.052, 0.017, 0.093], red)
    }),
  )
  const limbs = [-1, 1].map((side) => {
    const arm = bone(torso, [side * 0.256, 0.388, 0], (s) => {
      s.clump([0, -0.051, 0], [0.117, 0.133, 0.127], trim, 1)
      s.ring(-0.129, 0.157, 0.086, 0.103, 1, coat)
      s.ring(-0.193, 0.034, 0.093, 0.095, 1, gold)
      s.ring(-0.247, 0.08, 0.064, 0.074, 1, skin)
    })
    const elbow = bone(arm, [0, -0.279, 0], (s) => {
      s.ring(-0.049, 0.135, 0.065, 0.063, 1, skin)
      s.ring(-0.166, 0.155, 0.063, 0.086, 1, leather)
      s.ring(-0.104, 0.039, 0.088, 0.091, 1, strap)
      s.ring(-0.221, 0.023, 0.069, 0.07, 1, gold)
      s.clump([0, -0.286, -0.008], [0.069, 0.092, 0.077], boot, 1)
      s.clump([-side * 0.048, -0.269, -0.049], [0.031, 0.053, 0.038], strap)
    })
    const thigh = bone(root, [side * 0.121, 0.834, 0], (s) => {
      s.ring(-0.191, 0.388, 0.087, 0.114, 0.99, pants)
      s.ring(-0.225, 0.047, 0.105, 0.107, 1, leather)
    })
    const knee = bone(thigh, [0, -0.365, 0], (s) => {
      s.clump([0, 0, 0], [0.09, 0.097, 0.091], pants, 1)
      s.ring(-0.205, 0.313, 0.078, 0.102, 1, boot)
      s.ring(-0.078, 0.078, 0.11, 0.116, 1, strap)
      s.ring(-0.105, 0.022, 0.116, 0.116, 1, leather)
      s.ring(-0.295, 0.044, 0.088, 0.089, 1, strap)
      s.clump([0, -0.381, -0.037], [0.098, 0.091, 0.154], leather, 1)
      s.box([0, -0.443, -0.04], [0.171, 0.05, 0.257], dark)
    })
    return { arm, elbow, thigh, knee, side }
  })
  torso.name = 'Chest'
  head.name = 'Head'
  tails.forEach((t, i) => (t.name = 'Ribbon' + i))
  for (const { arm, elbow, thigh, knee, side } of limbs) {
    const suffix = side === 1 ? 'R' : 'L'
    arm.name = 'Arm' + suffix
    elbow.name = 'Elbow' + suffix
    thigh.name = 'Thigh' + suffix
    knee.name = 'Shin' + suffix
  }
  return root
}

// Preserve the original costume geometry as an offline input to the Blender rig.
const rig = buildRig()
rig.updateMatrixWorld()
const parts: object[] = []
rig.traverse((m) => {
  if (!(m instanceof T.Mesh)) return
  parts.push({
    bone: m.name,
    parent: m.parent?.name || 'Body',
    at: m.getWorldPosition(new T.Vector3()).toArray(),
    points: Array.from(m.geometry.attributes.position.array),
    colors: Array.from(m.geometry.attributes.color.array),
  })
})
process.stdout.write(JSON.stringify(parts))
