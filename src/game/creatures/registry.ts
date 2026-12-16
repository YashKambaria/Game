export interface Adaptation {
  eatsFish?: boolean
  heatResistance: number
  coldResistance: number
  metabolicEfficiency: number
  hydrationEfficiency: number
  diet: 'omnivore' | 'herbivore' | 'carnivore' | 'specialist'
}
export interface Breathing {
  seconds: number
  medium: 'air' | 'water' | 'both'
  joint: string
  // Local metres from the animated joint in GLB bone axes (right, forward, up).
  offset: [number, number, number]
}
export interface CreatureDefinition {
  id: string
  name: string
  description: string
  asset: string
  scale: number
  category: 'humanoid' | 'hopping' | 'quadruped' | 'flying'
  clips: Record<string, string>
  once: readonly string[]
  protected: readonly string[]
  stride: Record<string, number>
  // Joint clearance above a flat floor in model metres.
  contacts?: { joints: string[]; height: number }
  ground: { gaits: [number, string][]; jump: boolean; sprint: boolean }
  speed: number
  sprint: number
  jump: { enabled: boolean; velocity: number }
  collider:
    | { shape: 'capsule'; args: [number, number] }
    | { shape: 'box'; args: [number, number, number] }
    | { shape: 'ball'; args: [number] }
  centerHeight: number
  camera: { offset: [number, number, number]; distance: number }
  level: number
  requires?: { discovery?: boolean; trial?: boolean }
  adaptation: Adaptation
  swimming: { speed: number; stamina: number; draft: number; diveSpeed: number }
  breathing: Breathing
  abilities: readonly string[]
  advantages: readonly string[]
  limitations: readonly string[]
  mastery: { ranks: number; pointsPerRank: number }
  preview: { height: number; distance: number }
}
function define(
  data: Omit<CreatureDefinition, 'asset' | 'scale' | 'clips' | 'mastery'> & { animations: string },
): CreatureDefinition {
  const { animations, ...rest } = data
  return {
    ...rest,
    asset: (import.meta.env?.BASE_URL ?? '/') + 'models/' + rest.id + '.glb',
    scale: 1,
    clips: Object.fromEntries(
      animations.split(' ').map((name) => [name[0].toLowerCase() + name.slice(1), name]),
    ),
    mastery: { ranks: 5, pointsPerRank: 100 },
  }
}
export const species = {
  human: define({
    id: 'human',
    adaptation: {
      heatResistance: 0.2,
      coldResistance: 0.2,
      metabolicEfficiency: 1,
      hydrationEfficiency: 1,
      diet: 'omnivore',
    },
    name: 'Human',
    description: 'A trail scout carrying a brass-bound pack and the colours of Emerald Valley.',
    category: 'humanoid',
    ground: {
      gaits: [
        [5.5, 'sprint'],
        [3.6, 'run'],
        [0.18, 'walk'],
      ],
      jump: true,
      sprint: true,
    },
    level: 1,
    speed: 3.15,
    sprint: 6.8,
    jump: { enabled: true, velocity: 7.65 },
    collider: { shape: 'capsule', args: [0.61, 0.32] },
    centerHeight: 0.93,
    camera: { offset: [0, 1.72, 0], distance: 5.72 },
    swimming: { speed: 2.55, stamina: 2.4, draft: 1.18, diveSpeed: 1.9 },
    breathing: { seconds: 40, medium: 'air', joint: 'Head', offset: [0, 0.209, 0.179] },
    abilities: ['interact'],
    advantages: ['marked trails'],
    limitations: ['strong currents', 'high ledges'],
    animations: 'Idle Walk Run Sprint Jump Fall Land Turn Crouch Interact Strike',
    once: ['jump', 'land', 'turn', 'interact', 'strike'],
    protected: ['land'],
    stride: { walk: 1.68, run: 2.56, sprint: (6.8 * 14) / 30 },
    contacts: { joints: ['BootL', 'BootR'], height: 0.1 },
    preview: { height: 0.99, distance: 3.88 },
  }),
  rabbit: define({
    id: 'rabbit',
    adaptation: {
      heatResistance: 0.1,
      coldResistance: 0.35,
      metabolicEfficiency: 0.87,
      hydrationEfficiency: 0.95,
      diet: 'herbivore',
    },
    name: 'Rabbit',
    description: 'A cinnamon-coated meadow rabbit with dark ear tips and powerful haunches.',
    category: 'hopping',
    ground: {
      gaits: [
        [5.6, 'fastHop'],
        [0.08, 'hop'],
      ],
      jump: true,
      sprint: true,
    },
    level: 2,
    requires: { trial: true },
    speed: 5,
    sprint: 10,
    jump: { enabled: true, velocity: 9.5 },
    collider: { shape: 'capsule', args: [0.067, 0.167] },
    centerHeight: 0.234,
    camera: { offset: [0, 0.53, 0], distance: 3.45 },
    swimming: { speed: 1.55, stamina: 3.5, draft: 0.18, diveSpeed: 0.95 },
    breathing: { seconds: 20, medium: 'air', joint: 'Nose', offset: [0, 0.019, 0.008] },
    abilities: ['small-body', 'squeeze', 'high-jump'],
    advantages: ['burrows', 'thickets'],
    limitations: ['strong currents'],
    animations: 'Idle EarTwitch LookAround Hop FastHop HighJump Fall Land Crouch Sniff Sit Kick',
    once: ['earTwitch', 'lookAround', 'highJump', 'land', 'sniff', 'kick'],
    protected: ['land'],
    stride: { hop: 1.7, fastHop: 2.45 },
    preview: { height: 0.35, distance: 1.53 },
  }),
  wolf: define({
    id: 'wolf',
    adaptation: {
      heatResistance: 0.15,
      coldResistance: 0.65,
      metabolicEfficiency: 0.91,
      hydrationEfficiency: 0.9,
      diet: 'carnivore',
    },
    name: 'Wolf',
    description: 'A silver forest runner with an ink-dark mantle, amber eyes and a white throat.',
    category: 'quadruped',
    ground: {
      gaits: [
        [10, 'sprint'],
        [4, 'run'],
        [1.85, 'trot'],
        [0.12, 'walk'],
      ],
      jump: true,
      sprint: true,
    },
    level: 5,
    requires: { trial: true },
    speed: 6,
    sprint: 14,
    jump: { enabled: true, velocity: 9.05 },
    collider: { shape: 'capsule', args: [0.12, 0.42] },
    centerHeight: 0.54,
    camera: { offset: [0, 1.13, 0], distance: 5 },
    swimming: { speed: 3.45, stamina: 2, draft: 0.65, diveSpeed: 1.6 },
    breathing: { seconds: 30, medium: 'air', joint: 'Head', offset: [0, 0.429, 0.012] },
    abilities: ['track', 'howl', 'night-vision'],
    advantages: ['forest paths'],
    limitations: ['narrow burrows'],
    animations: 'Idle Walk Trot Run Sprint Jump Fall Land Sniff Howl Sit Attack',
    once: ['jump', 'land', 'sniff', 'howl', 'attack'],
    protected: ['land', 'attack'],
    stride: { walk: 1.14, trot: 1.88, run: 2.65, sprint: 3.9 },
    contacts: { joints: ['PawFrontL', 'PawFrontR', 'PawRearL', 'PawRearR'], height: 0.081 },
    preview: { height: 0.65, distance: 3.35 },
  }),
  eagle: define({
    id: 'eagle',
    adaptation: {
      heatResistance: 0.4,
      coldResistance: 0.5,
      metabolicEfficiency: 1.05,
      hydrationEfficiency: 1.15,
      eatsFish: true,
      diet: 'carnivore',
    },
    name: 'Eagle',
    description: 'A highland raptor with an ivory crown, copper coverts and dark flight feathers.',
    category: 'flying',
    ground: { gaits: [[0.08, 'walk']], jump: false, sprint: false },
    level: 7,
    requires: { trial: true },
    speed: 1.17,
    sprint: 16,
    jump: { enabled: false, velocity: 0 },
    collider: { shape: 'ball', args: [0.32] },
    centerHeight: 0.32,
    camera: { offset: [0, 0.86, 0], distance: 5.4 },
    swimming: { speed: 1.8, stamina: 4, draft: 0.4, diveSpeed: 1.15 },
    breathing: { seconds: 15, medium: 'air', joint: 'Head', offset: [0, 0.238, 0.134] },
    abilities: ['flight', 'glide', 'dive-flight', 'perch'],
    advantages: ['ridge platforms'],
    limitations: ['enclosed spaces'],
    animations:
      'Idle LookAround Walk Stretch Takeoff Flap Glide BankLeft BankRight Dive Land Perch Talon',
    once: ['lookAround', 'stretch', 'takeoff', 'land', 'talon'],
    protected: ['land'],
    stride: { walk: 0.48 },
    preview: { height: 0.48, distance: 2.24 },
  }),
}
export type Species = keyof typeof species
