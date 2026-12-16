import { fire } from '../world/region.ts'
import { hamlet, station, type Routine } from '../world/basin/districts.ts'
import type { Point } from '../world/plan/coordinates.ts'
import type { Objective, Quest } from './engine.ts'

// The compass follows a stable coordinate pair as each resident walks their aisle.
export const contacts = new Map<Routine['role'], { point: [number, number]; live: boolean }>()
for (const district of [hamlet, station])
  for (const r of district.residents)
    contacts.set(r.role, { point: [district.x + r.start[0], district.z + r.start[1]], live: false })

type Action = Extract<Objective, { kind: 'interact' }>
function action(id: string, point: Point, text: string, dialogue: string, radius = 1.8): Action {
  return { id, object: id, kind: 'interact', point, text, dialogue, radius }
}
function talk(id: string, npc: Routine['role'], text: string, dialogue: string): Action {
  return { ...action(id, contacts.get(npc)!.point, text, dialogue, 2.65), npc }
}
export const apples: Point[] = [
  [-39, 199],
  [-36, 198],
  [-33, 196],
  [-36, 194],
  [-39, 195],
]
export const planks: Point[] = [
  [-35, 191.7],
  [-32, 192],
  [-29, 192],
]
const beginner = { kind: 'Village', level: 1 } as const
export const village: Quest[] = [
  {
    ...beginner,
    id: 'harvest',
    title: 'Orchard Harvest',
    xp: 150,
    intro:
      'Start at Orchard Row, south of camp. Press E beside the market merchant. Follow the gold star to each apple bush.',
    stages: [
      [
        talk(
          'harvest-order',
          'merchant',
          'Ask the market merchant about apples',
          '“Pick one apple from each of the five bushes east of the well. Bring them here.”',
        ),
      ],
      apples.map((p, i) =>
        action('apple-' + i, p, 'Pick an apple', 'One apple added to your delivery.', 1.44),
      ),
      [
        talk(
          'deliver-apples',
          'merchant',
          'Give the merchant all five apples',
          '“Five good apples! The market can open. The villager by the bench needs help with the well.”',
        ),
      ],
    ],
  },
  {
    ...beginner,
    id: 'well',
    title: 'Broken Well',
    xp: 250,
    intro:
      'A villager at Orchard Row needs help with the well. The pottery workshop is northeast of the square.',
    stages: [
      [
        talk(
          'well-order',
          'villager',
          'Ask the villager by the bench about the well',
          '“The bucket rope snapped. Take the coil outside the pottery workshop.”',
        ),
      ],
      [
        action(
          'rope',
          [-31, 191.5],
          'Take the rope outside the workshop',
          'Rope secured. Return to the stone well.',
        ),
      ],
      [
        action(
          'tie',
          [-43, 198],
          'Tie the rope to the well bucket',
          'The new rope holds. The bucket can draw water again. Head north toward camp for A Borrowed Heartbeat.',
          2.7,
        ),
      ],
    ],
  },
  {
    ...beginner,
    id: 'planking',
    title: 'Across the River',
    xp: 200,
    intro:
      'Talk to the worker in Orchard Row. The timber is outside the pottery workshop. The bridge is east at Sedge Crossing.',
    stages: [
      [
        talk(
          'wood-order',
          'worker',
          'Ask the worker about the bridge',
          '“Collect three boards outside the workshop. Patch the east edge of the wooden bridge.”',
        ),
      ],
      planks.map((p, i) =>
        action('board-' + i, p, 'Collect a bridge plank', 'Board secured.', 1.45),
      ),
      [
        action(
          'patch',
          [801.65, 234],
          'Fix the damaged east edge of the south bridge deck',
          'Three new boards cover the splintered edge.',
          2.25,
        ),
      ],
    ],
  },
  {
    ...beginner,
    id: 'supplies',
    title: 'Missing Supplies',
    xp: 250,
    intro:
      'The villager near the Orchard Row bench lost a parcel. Look by the abandoned wagon southwest of the well.',
    stages: [
      [
        talk(
          'lost-order',
          'villager',
          'Ask the villager about the lost parcel',
          '“Look for a green bundle by the abandoned wagon.”',
        ),
      ],
      [
        action(
          'parcel',
          [-47, 202],
          'Retrieve the bundle beside the wagon',
          'Supplies recovered. Return to the villager.',
        ),
      ],
      [
        talk(
          'deliver-parcel',
          'villager',
          'Return the parcel to the villager',
          '“Everything is here. Thank you for finding it.”',
        ),
      ],
    ],
  },
  {
    ...beginner,
    id: 'mill',
    title: 'Silent Mill',
    xp: 450,
    intro:
      'Save the trip east for Eagle flight. At Sedge Crossing, enter the mill via the south ramp and read the ledger on the back wall.',
    stages: [
      [
        {
          ...action(
            'mill-order',
            [790, 228.16],
            'Read the repair order in the mill ledger',
            'Missing drive pin. Open the chest on the right, then fit the spare at the opposite runner.',
            2.1,
          ),
          object: 'Mill.book',
          site: true,
        },
      ],
      [
        {
          ...action(
            'pin',
            [792, 231.45],
            'Open the mill chest for the drive pin',
            'Drive pin collected. Fit it to the runner on the left.',
            2,
          ),
          object: 'Mill.chest',
          site: true,
        },
      ],
      [
        action(
          'install',
          [787.8, 231],
          'Fit the drive pin to the west runner',
          'Pin fitted. Pull the lever to the right of the entrance.',
          2.19,
        ),
      ],
      [
        {
          ...action(
            'restart',
            [792.14, 234],
            'Start the waterwheel with the lever',
            'The drive pin holds and the wheel turns again.',
            2.3,
          ),
          object: 'Mill.mill',
          site: true,
        },
      ],
    ],
  },
  {
    ...beginner,
    id: 'survey',
    title: 'Ranger’s Request',
    xp: 550,
    intro:
      'Read the ranger’s request at the campfire. Observe a live animal nearby and leave your report for the researcher at the same fire.',
    stages: [
      [
        action(
          'survey-order',
          [fire.x, fire.z],
          'Read the ranger’s note by the campfire',
          '“Face a nearby animal and press O. Even a familiar species counts.”',
        ),
      ],
      [
        {
          kind: 'observe',
          id: 'sighting',
          text: 'Face any nearby animal and record it',
          point: [-3, 10],
          radius: 12,
        },
      ],
      [
        action(
          'report',
          [fire.x, fire.z],
          'Leave the researcher’s report by the campfire',
          'Report filed. Open J to check shrine trials at the Ancient Ruins north of camp.',
        ),
      ],
    ],
  },
]
