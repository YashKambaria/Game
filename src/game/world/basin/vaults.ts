import type { Species } from '../../creatures/registry.ts'
import { smooth } from '../../../utils/math.ts'

export const vaults = [
  { id: 'briar', name: 'Briar Below', form: 'rabbit', x: -164, z: -56, y: 10, xp: 100, entry: 9 },
  { id: 'caravan', name: 'Lost Caravan', form: 'wolf', x: -62, z: -186, y: 11, xp: 150, entry: 10 },
  {
    id: 'bastion',
    name: 'Cloud Bastion',
    form: 'eagle',
    x: -300,
    z: -610,
    y: 70,
    xp: 200,
    entry: 1,
  },
] as const
export type Vault = (typeof vaults)[number]
export const [briar, camp, tower] = vaults
export const deck = 22
export const scentPath = [
  [0, 10],
  [0.4, 6],
  [-0.6, 2],
  [0, -3],
  [0.7, -6],
  [0, -9],
].map(([x, z]) => [camp.x + x, camp.z + z])

export function gradeVaults(x: number, z: number, y: number) {
  for (const v of vaults) {
    const u = Math.abs(x - v.x),
      w = z - v.z
    if (u > 26 || Math.abs(w) > 26) continue
    const weight = smooth(23, 10, u) * smooth(25, 16, Math.abs(w))
    // Excavate the same slope beneath the GLB roof for probes, rendering and Rapier.
    const cut =
      v === briar
        ? Math.max(-3, Math.min(0, 0.3 * (w - 6))) * smooth(8, 4, u) * smooth(-18, -12, w)
        : 0
    return y + (v.y + cut - y) * weight
  }
  return y
}
export function underground(x: number, y: number, z: number) {
  return Math.abs(x - briar.x) < 3.2 && z < briar.z + 6 && z > briar.z - 12 && y < briar.y + 1
}
export type Visitor = {
  x: number
  y: number
  z: number
  form: Species
  grounded: boolean
  crouch: boolean
  scent: number
  use: boolean
}
const milestones = {
  briar: ['tunnel', 'chamber'],
  caravan: ['scent', 'tracked', 'carrying'],
  bastion: ['land', 'raised'],
} as const
export type Stage = 'start' | 'complete' | (typeof milestones)[keyof typeof milestones][number]
export type Stages = Partial<Record<Vault['id'], Stage>>
export function restoredStages(
  raw: string | null,
  receipts: Record<string, unknown>,
  sandbox: boolean,
): Stages {
  const stages: Stages = {}
  try {
    const data = JSON.parse(raw ?? '{}')
    for (const { id } of vaults) {
      const value = data?.[id]
      if (milestones[id].some((s) => value === s) || (sandbox && value === 'complete'))
        stages[id] = value
    }
  } catch {
    /* A damaged side save never invalidates XP receipts. */
  }
  for (const { id } of vaults) if (receipts['challenge:' + id]) stages[id] = 'complete'
  return stages
}
export function explore(v: Vault, stage: Stage, p: Visitor) {
  const u = p.x - v.x,
    w = p.z - v.z,
    h = p.y - v.y
  const near = (z: number, r: number, x = 0) => Math.hypot(u - x, w - z) < r
  const hint = (text: string, next = stage) => ({ text, next })
  if (stage === 'complete')
    return hint(
      v === briar
        ? 'Chest opened · C through the arches and Space over the root to exit south.'
        : v === camp
          ? 'Medicine returned to the wagon.'
          : 'Chest opened · Shift to Eagle and launch south from the open edge.',
    )
  if (v === briar) {
    if (p.form !== 'rabbit') return hint('Shift to Rabbit and enter from the south.')
    if (!underground(p.x, p.y, p.z) || w > 4.5)
      return hint('Hold C + W through the low roots facing north.', 'start')
    if (stage === 'start')
      return hint(
        'Stay low with C through the first arch.',
        p.crouch && Math.abs(u) < 0.6 ? 'tunnel' : stage,
      )
    if (w > 0) return hint('Release C. Jump the fallen root with Space, then crouch again.')
    if (stage === 'tunnel')
      return hint(
        'Hold C to slip through the second arch.',
        p.crouch && w < -4.3 && Math.abs(u) < 0.6 ? 'chamber' : stage,
      )
    if (!near(-10, 1.85) || !p.grounded)
      return hint('Follow the mushrooms to the chest at the back.')
    return hint('G · Open the root chest', p.use ? 'complete' : stage)
  }
  if (v === camp) {
    if (p.form !== 'wolf') return hint('Shift to Wolf by the wrecked wagon.')
    if (!p.grounded || Math.abs(h) > 0.4) return hint('Return to the clearing on foot.')
    if (stage === 'carrying')
      return near(10, 2)
        ? hint('G · Return the medicine to the wagon', p.use ? 'complete' : stage)
        : hint('Carry the medicine south to the wagon.')
    if (stage === 'start')
      return hint(
        'Press E at the wagon to pick up the lost scent.',
        near(10, 3) && p.scent > 0 ? 'scent' : stage,
      )
    if (stage === 'scent' && near(0, 2.5) && p.scent > 0)
      return hint('Follow the trail to the roots.', 'tracked')
    if (!p.scent) return hint('Press E again when ready to resume tracking.')
    if (stage === 'scent' && w < -2.5) return hint('Return between the tents with scent active.')
    return stage === 'tracked' && near(-9.6, 1.95)
      ? hint('G · Dig out the medicine under the roots', p.use ? 'carrying' : stage)
      : hint('Follow the pale violet scent north between the tents.')
  }
  if (stage === 'start') {
    if (p.form === 'eagle' && !p.grounded && near(4, 3.5) && h > deck + 0.2 && h < deck + 7)
      return hint('S to brake · L to land in the gold circle', 'land')
    return hint(
      p.form === 'eagle'
        ? 'Enter from the south with S held. Aim 3 m above the deck · ' +
            Math.round(h - deck) +
            ' m now'
        : 'Fly to the south opening as Eagle. Aim just above the gold circle.',
    )
  }
  if (p.form !== 'eagle' && h < deck - 1) return hint('Fly back to the south opening as Eagle.')
  if (!p.grounded || Math.abs(h - deck) > 0.4)
    return hint('Brake with S and press L over the gold circle.')
  if (p.form !== 'human') return hint('Shift to Human with 1 on the landing deck.')
  if (stage === 'land')
    return near(0.4, 2.25, -2)
      ? hint('G · Pull the winch to raise the gate', p.use ? 'raised' : stage)
      : hint('Approach the brass winch left of the gate.')
  return near(-4, 1.4) && w < -2.8
    ? hint('G · Open the lookout chest', p.use ? 'complete' : stage)
    : hint('Walk through the raised gate to the chest.')
}
