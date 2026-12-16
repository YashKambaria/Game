import { village } from './village.ts'
import { waterLevel } from '../world/basin/field.ts'
import { sites } from '../world/basin/routes.ts'
import { locations as valley, shrineSite } from '../world/region.ts'
import type { Point } from '../world/plan/coordinates.ts'
import type { Objective, Quest, Option } from './engine.ts'

const locations = [...valley, ...sites]
type Site = (typeof locations)[number]['id']
function site(id: Site, dx = 0, dz = 0): Point {
  const p = locations.find((s) => s.id === id)!
  return [p.x + dx, p.z + dz]
}
function read(
  object: string,
  point: Point,
  text: string,
  dialogue: string,
  radius = 1.85,
): Extract<Objective, { kind: 'interact' }> {
  return { id: object, object, point, text, dialogue, radius, kind: 'interact' }
}
function search(
  id: string,
  point: Point,
  text: string,
  dialogue: string,
  options: Option[],
  hints?: string[],
): Objective {
  return { ...read(id, point, text, dialogue, 10), options, hints }
}
export const glyphs: Option[] = [
  { object: 'moon-disc', point: site('ruins', -3, -3), text: 'Touch the moon' },
  { object: 'sun-disc', point: site('ruins', 3, -3), text: 'Touch the sun' },
  { object: 'star-disc', point: site('ruins', 0, -0.3), text: 'Touch the star' },
]
const shrine: Point = [shrineSite.x, shrineSite.z]
function tune(id: string, answer: string, text: string, hint: string, dialogue: string) {
  return [
    search(
      id,
      shrine,
      text,
      dialogue,
      glyphs.map((v) =>
        v.object === answer ? v : { ...v, mistake: 'A dull echo. The lit seals hold.' },
      ),
      ['Read the verse in the journal. Follow the sky from dawn to dusk.', hint],
    ),
  ]
}
function pass(id: string, point: Point, text: string, radius = 6): Objective {
  return { id, kind: 'checkpoint', point, text, radius }
}
export const bridgeDeck = waterLevel(...site('span')) + 9
const catalog: Quest[] = [
  ...village,
  {
    id: 'ring',
    title: 'The Silent Ring',
    kind: 'Adventure',
    level: 1,
    xp: 150,
    intro:
      'Read the ring north of camp. “First the fire of morning, then the first spark at dusk, last the sickle of night.”',
    stages: [
      [
        read(
          'verse',
          shrine,
          'Read the ring just north of the arch',
          'Morning fire • evening spark • silver sickle. Three seals surround the ring.',
          4,
        ),
      ],
      tune(
        'dawn',
        'sun-disc',
        'Touch the sun east of the ring',
        'The eastern sun rises first.',
        'A golden thread catches in the stone.',
      ),
      tune(
        'dusk',
        'star-disc',
        'Touch the star south of the ring',
        'Look south for the evening star.',
        'A second note joins the first.',
      ),
      tune(
        'night',
        'moon-disc',
        'Touch the moon west of the ring',
        'The western crescent answers last.',
        'The ring sings. A frightened heartbeat answers from the western trail.',
      ),
    ],
  },
  {
    id: 'echoes',
    title: 'A Borrowed Heartbeat',
    kind: 'Adventure',
    level: 2,
    xp: 350,
    intro:
      'A leveret is caught on the west trail. Watch the wolves before you kneel. Circle south and keep four metres away while carrying it.',
    stages: [
      [
        read(
          'snare',
          [-25, 9],
          'Untie the hare on the west trail',
          'Carry it to the clearing. Give the pack a wide berth.',
          2.3,
        ),
      ],
      [
        read(
          'release',
          [-3, 13],
          'Release the hare beside camp',
          'The little one ducks beneath the ferns, safe with its colony.',
          3,
        ),
      ],
    ],
  },
  {
    id: 'oath',
    title: 'The Sunward Oath',
    kind: 'Adventure',
    level: 3,
    requires: ['echoes'],
    xp: 450,
    intro:
      'At Sunken Court, step inside the Solarium. The two bronze mirrors should throw light inward to the altar. Work from the inner edge of each bowl.',
    stages: [
      [-1, 1].map((sign) => {
        const x = -354 + sign * 2.76
        return search(
          sign < 0 ? 'west-lens' : 'east-lens',
          [x, -99.9],
          sign < 0 ? 'Tilt the west mirror inward' : 'Tilt the east mirror inward',
          'Light strikes the altar.',
          [
            {
              object: 'inward' + sign,
              point: [x - sign * 1.2, -100.85],
              text: 'Tilt the lens inward',
            },
            {
              object: 'outward' + sign,
              point: [x, -98],
              text: 'Turn lens toward courtyard',
              mistake: 'Light scatters into the courtyard.',
            },
          ],
          ['Walk around the bowl.', 'Stand between the bowl and the altar.'],
        )
      }),
      [
        read(
          'ignite',
          [-354, -103.1],
          'Depress the altar sun pin',
          'Both beams lock. The old sun burns above the court.',
          2.5,
        ),
      ],
    ],
  },
  {
    id: 'return',
    title: 'Three Shadows',
    kind: 'Adventure',
    level: 4,
    requires: ['oath'],
    xp: 500,
    intro:
      'Three surveyors vanished from Orchard Row. Examine the abandoned wagon and ask at the market. Which trail did they take?',
    stages: [
      [
        read(
          'manifest',
          [-48.5, 202.85],
          'Examine the expedition wagon',
          'Three dry bedrolls. A muddy boot print is painted on the wheel.',
          3.3,
        ),
        read(
          'witness',
          [-51, 198],
          'Ask the market merchant',
          '“They left their boots here. All three borrowed climbing ropes.”',
          3.8,
        ),
      ],
      [
        search(
          'verdict',
          [-42, 194],
          'Inspect rope marks on the freight northeast of the well',
          'Three rope scars lead over the wall. Their signal pennant rises again.',
          [
            {
              object: 'well',
              point: [-43, 198],
              text: 'Follow wet tracks into the well',
              mistake: 'The wet tracks belong to the water carrier.',
            },
            { object: 'freight', point: [-37, 191.3], text: 'Trace the rope marks on the freight' },
            {
              object: 'bench',
              point: [-46.8, 195],
              text: 'Follow boot prints by the bench',
              mistake: 'The prints repeat exactly. Another stamp.',
            },
          ],
          [
            'Whose boots were left behind?',
            'Search the freight northeast of the well for rope scars.',
          ],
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
      'Enter the mill west of Sedge Crossing bridge. Diagnose the failing axle in the ledger, stop the wheel before fitting its bearing, then restart it.',
    stages: [
      [
        {
          ...read(
            'Mill.book',
            [790, 228.16],
            'Read the mill ledger',
            'Flood damage. Shut the race at the lever near the entrance before fitting the spare.',
            2.1,
          ),
          site: true,
        },
      ],
      [
        {
          ...read(
            'Mill.chest',
            [792, 231.45],
            'Open the bearing chest',
            'Take the bronze bearing to the runner opposite the chest.',
            2,
          ),
          site: true,
        },
      ],
      [
        read(
          'bearing',
          [787.8, 231],
          'Seat the bearing on the west runner',
          'The bronze collar clicks into place. Engage the sluice by the entrance.',
          2.19,
        ),
      ],
      [
        {
          ...read(
            'Mill.mill',
            [792.14, 234],
            'Start the repaired wheel',
            'The axle runs true. The runner turns with the wheel.',
            2.3,
          ),
          site: true,
        },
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
      'Enter Moonstone Cavern from the south. The passage forks around a central spine. Either side can open the buried chamber.',
    stages: [
      [pass('mouth', site('grot', 0, 7), 'Approach the split passage from the south', 2)],
      [
        search(
          'fork',
          site('grot', 0, 2),
          'Take either side and use its glowing seal',
          'Stone slides aside. Follow the light into the hidden chamber.',
          [-1, 1].map((sign) => ({
            object: sign < 0 ? 'root' : 'stream',
            point: site('grot', sign * 1.95, 0.5),
            text: sign < 0 ? 'Pull the root latch' : 'Press the water seal',
          })),
        ),
      ],
      [
        search(
          'heart',
          site('grot', 0, -2.45),
          'Walk through the opening and touch the crystal',
          'The chamber fills with moonlight.',
          [-1, 1].map((sign) => ({
            object: sign < 0 ? 'left-heart' : 'right-heart',
            point: site('grot', sign * 1.65, -2.75),
            text: 'Walk through the opening and touch the crystal',
          })),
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
      'Two broken spars block Silverflow Arch. As Human, approach from the west and jump each spar heading east. Land on the far bank to clear the debris.',
    stages: [
      [pass('approach', site('span', -33), 'Approach Silverflow from the west')],
      ...[-6, 6].map((offset, i): Objective[] => [
        {
          kind: 'vault',
          id: 'jump' + i,
          point: site('span', offset),
          radius: 3.6,
          deck: bridgeDeck,
          text: 'Jump east over the ' + (i ? 'second' : 'first') + ' spar (Space)',
        },
      ]),
      [pass('landing', site('span', 33), 'Land on the east bank', 5)],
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
          text: 'Rabbit (2) · Hold C on the west trail',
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
          text: 'Wolf (3) · Stand still and press E at camp',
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
          text: 'As Wolf, stop at the ruins and howl with R',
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
      [pass('fork', site('waystones'), 'Reach the fork at Waystone Meadow', 14)],
      [pass('bend', [-66, 258], 'Follow the trail southwest of Waystone Meadow', 16)],
      [pass('court', site('court'), 'Walk between the Court of the Sun pillars', 5)],
      [pass('home', [0, 14], 'Return to the clearing', 7)],
    ],
  },
]

// One ordered list drives the journal, navigation, interaction dispatch and save migration.
const route = ['harvest', 'well', 'echoes', 'survey', 'mill']
export const quests = route.map((id) => catalog.find((q) => q.id === id)!)
export const archivedQuests = catalog.filter((q) => !route.includes(q.id))
