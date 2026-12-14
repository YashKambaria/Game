import { sites } from '../world/basin/routes.ts'
import { locations as valley, shrineSite, fire } from '../world/region.ts'
import type { Point } from '../world/plan/coordinates.ts'
import type { Objective, Quest } from './engine.ts'

const locations = [...valley, ...sites]
type Site = (typeof locations)[number]['id']
function site(id: Site, dx = 0, dz = 0): Point {
  const p = locations.find((s) => s.id === id)!
  return [p.x + dx, p.z + dz]
}
function discover(id: Site, text: string): Objective {
  return {
    id,
    kind: 'discover',
    landmark: id,
    text,
    point: site(id),
    radius: locations.find((p) => p.id === id)!.r,
  }
}
function read(object: string, point: Point, text: string, dialogue: string, radius = 4): Objective {
  return { id: object, kind: 'interact', object, point, text, dialogue, radius }
}
function pass(id: string, point: Point, text: string, radius = 6): Objective {
  return { id, kind: 'checkpoint', point, text, radius }
}
const shrine: Point = [shrineSite.x, shrineSite.z]
export const quests: Quest[] = [
  {
    id: 'ring',
    title: 'The Silent Ring',
    kind: 'Main',
    level: 1,
    xp: 150,
    intro:
      'A ring of stone stands beyond the arch north of camp. Its carvings show a human shadow splitting into three animal shapes.',
    stages: [
      [discover('ruins', 'Find the ruins north of camp')],
      [
        read(
          'shrine',
          shrine,
          'Read the ancient ring',
          '“I wore the ears of a hare before I wore a crown. Listen where the roots drink and the lake holds the sky.”',
        ),
      ],
    ],
  },
  {
    id: 'echoes',
    title: 'A Borrowed Heartbeat',
    kind: 'Main',
    level: 2,
    requires: ['ring'],
    xp: 250,
    intro:
      'Two marks stir on the ring. Trace the roots and the reflection in either order, then bring their rhythm back to the stones.',
    stages: [
      [
        discover('forest', 'Find the old forest west of camp'),
        discover('lake', 'Find the lake below the falls'),
      ],
      [
        read(
          'shrine',
          shrine,
          'Listen to the ring again',
          '“A borrowed shape remembers its home. Follow the southern stones to the court where we made our promise.”',
        ),
      ],
    ],
  },
  {
    id: 'oath',
    title: 'The Sunward Oath',
    kind: 'Main',
    level: 3,
    requires: ['echoes'],
    xp: 450,
    intro:
      'Follow the southern trail out of the valley. At the standing stones, take the southwest path to the twin pillars.',
    stages: [
      [
        {
          kind: 'reach',
          id: 'meadow',
          point: site('waystones'),
          radius: 13,
          text: 'Reach the meadow of standing stones',
        },
      ],
      [
        read(
          'court',
          site('court'),
          'Read the sun court inscription',
          '“We took the wolf’s stride to lead the lost home. We took the eagle’s sight to see where the rivers began.”',
          5,
        ),
      ],
    ],
  },
  {
    id: 'return',
    title: 'Three Shadows',
    kind: 'Main',
    level: 4,
    requires: ['oath'],
    xp: 500,
    intro:
      'The last line of the oath has worn away. Climb the ridge east of camp to see the valley as the eagle did, then return to the ring.',
    stages: [
      [pass('ridge', site('ridge'), 'Climb to the ridge above camp', 8)],
      [
        read(
          'shrine',
          shrine,
          'Speak the oath at the ring',
          '“To borrow a shape is to guard the life it came from.” Three shadows fold into yours. The ring falls silent.',
        ),
      ],
    ],
  },
  {
    id: 'water',
    title: 'The River’s Memory',
    kind: 'Side',
    level: 1,
    xp: 200,
    intro:
      'The water beside camp carries a faint second voice. Follow it upstream and return to the fire to make out the words.',
    stages: [
      [discover('falls', 'Find the waterfall above the lake')],
      [
        read(
          'campfire',
          [fire.x, fire.z],
          'Listen beside the campfire',
          '“When the flood came, the smallest feet found the only way out.” The voice fades into the crackle of wood.',
          5,
        ),
      ],
    ],
  },
  {
    id: 'moon',
    title: 'Under the Elderwood',
    kind: 'Side',
    level: 2,
    requires: ['ring'],
    xp: 400,
    intro:
      'Beyond the western grove, a seam of blue light cuts through the cliffs. Approach the hidden cavern from the south.',
    stages: [
      [discover('grove', 'Find the hidden western grove')],
      [discover('grot', 'Search northwest for a cave')],
      [
        read(
          'crystals',
          site('grot', 0, -2),
          'Examine the blue crystals',
          'The crystal holds a tiny reflection. A hare slips through a gap in the rock and vanishes into daylight.',
          3,
        ),
      ],
    ],
  },
  {
    id: 'crossing',
    title: 'Above the Silverflow',
    kind: 'Exploration',
    level: 2,
    xp: 350,
    intro:
      'Take the northbound trail from the lakeside pier. Cross the stone arch on foot, from its western approach to the far bank.',
    stages: [
      [pass('west', site('span', -34), 'Reach the west approach')],
      [pass('deck', site('span'), 'Cross the middle of the arch', 4)],
      [pass('east', site('span', 34), 'Step onto the east bank')],
    ],
  },

  {
    id: 'roots',
    title: 'The Smallest Scout',
    kind: 'Exploration',
    level: 2,
    trial: 'rabbit',
    xp: 750,
    intro:
      'After earning Rabbit, scout the western forest. Take cover among the roots, then report back at camp.',
    stages: [
      [pass('edge', [-24, 9], 'Find the west trail beneath the trees', 5)],
      [
        {
          kind: 'ability',
          id: 'hide',
          form: 'rabbit',
          ability: 'crouch',
          text: 'As Rabbit, crouch with C on the west trail',
          point: [-24, 9],
          radius: 6,
        },
      ],
      [pass('home', [0, 14], 'Return to camp')],
    ],
  },
  {
    id: 'chorus',
    title: 'The Pack’s Reply',
    kind: 'Exploration',
    level: 5,
    trial: 'wolf',
    xp: 800,
    intro:
      'After earning Wolf, pick up the trail by the fire. Search the woodland and call to the pack from the ancient ruins.',
    stages: [
      [
        {
          kind: 'ability',
          id: 'track',
          form: 'wolf',
          ability: 'sniff',
          text: 'As Wolf, stand still and press E at camp',
          point: [0, 14],
          radius: 6,
        },
      ],
      [pass('glade', [-26, 9], 'Trace the scent into the western forest', 5)],
      [
        {
          kind: 'ability',
          id: 'call',
          form: 'wolf',
          ability: 'howl',
          text: 'Stop at the ruins and howl with R',
          point: site('ruins'),
          radius: 8,
        },
      ],
    ],
  },
  {
    id: 'courier',
    title: 'The Long Road Home',
    kind: 'Exploration',
    level: 3,
    xp: 900,
    intro:
      'Retrace the sun court courier route. Follow the southwest fork past the meadow, then return with news of the southern pass.',
    stages: [
      [pass('fork', site('waystones'), 'Find the southern fork', 14)],
      [pass('bend', [-66, 258], 'Follow the southwest bend', 16)],
      [pass('court', site('court'), 'Pass between the pillars', 5)],
      [pass('home', [0, 14], 'Return to the clearing', 7)],
    ],
  },
]
