import { current, type Log, type Objective, type Quest } from './engine.ts'
import { enabled, houses } from '../world/basin/settlement.ts'

const places: Record<string, string> = {
  ring: 'Ancient Ruins',
  echoes: 'West trail',
  oath: 'Sunken Court · Solarium',
  return: 'Orchard Row',
  water: 'Sedge Crossing · Mill',
  moon: 'Moonstone Cavern',
  crossing: 'Silverflow Arch',
  roots: 'West trail',
  chorus: 'Ancient Forest',
  courier: 'Southern trail',
  survey: 'Campfire',
  mill: 'Sedge Crossing · Mill',
}
const destinations: Record<string, string> = {
  release: 'Camp',
  home: 'Camp',
  call: 'Ancient Ruins',
  track: 'Camp',
  patch: 'Sedge Crossing · Bridge',
  pin: 'Sedge Crossing · Mill',
  install: 'Sedge Crossing · Mill',
  restart: 'Sedge Crossing · Mill',
  sighting: 'Look nearby · camp is a fallback',
  fork: 'Waystone Meadow',
  court: 'Court of the Sun',
  report: 'Campfire',
}
const advice: Record<string, string> = {
  harvest: 'South of camp, follow the road past Waystone Meadow. The market is west of the well.',
  well: 'The workshop is the pottery building northeast of the well. The rope is outside.',
  planking:
    'Find the boards at the pottery workshop. Approach the bridge from the south beside the mill.',
  supplies: 'Look on the ground on the east side of the wagon southwest of the well.',
  mill: 'Enter the mill from the south ramp. The chest and lever are on the right. The runner is on the left.',
  survey: 'Look for the fire just east of the starting clearing. Press E beside it as Human.',
  ring: 'Stand next to each glowing seal in order. Start east, then go south, then west.',
  echoes:
    'Stay at least four metres from wolves. Follow the trail southeast toward camp. If the hare escapes, return to the snare.',
  oath: 'Enter the Solarium from the south. Stand between each bowl and the altar to aim inward.',
  return: 'Ignore the wet footprints. The rope marks are on freight northeast of the well.',
  water:
    'Walk up the south ramp and open the door. The ledger is on the back wall. Stop the wheel before fitting the bearing.',
  moon: 'Enter from the south. Use either seal, then continue north on the same side through the open gap.',
  crossing:
    'Face east as Human. Walk forward and press Space about one metre before each striped spar.',
  roots: 'After the Rabbit trial, press 2 to change form and hold C on the west trail.',
  chorus: 'After the Wolf trial, press 3. Release movement keys before using E or R.',
  courier: 'Leave camp southward. Take the southwest bend to the Court of the Sun.',
}
const steps: Record<string, string> = {
  'deliver-apples': 'Return to the market stall west of the well. Press E near the merchant.',
  tie: 'Stand beside the well in the square and press E to fasten the rope.',
  'deliver-parcel': 'The villager walks between the bench and the wagon. Follow the moving star.',
  patch: 'Approach the bridge from the south. Stand on the wooden deck at the star and press E.',
  pin: 'Walk up the ramp south of the wheel. Press E at the door, then at the chest on your right.',
  install: 'Face the entrance from outside. The runner is on the left inside, opposite the chest.',
  report: 'Return to the campfire east of the clearing and press E to file the sighting.',
  sighting:
    'Any live animal counts. Get within 15 m and center it until the Observe prompt appears.',
  snare: 'Wait for the wolves to pass before picking up the hare.',
  heart: 'Continue north through the gap on the same side as the seal you opened.',
  'mill-order': 'Enter the south door with E and walk straight to the ledger on the back wall.',
  'Mill.book':
    'Walk up the south ramp, press E at the mill door, then go straight to the rear wall.',
  'Mill.chest': 'The chest sits to the right as you enter. If open, close it first.',
  landing: 'Continue east beyond the sloping end of the bridge.',
  hide: 'Press 2 for Rabbit, then hold C while standing on the marked trail.',
  track: 'Press 3 for Wolf and stand still by the campfire. Press E once.',
  call: 'Stand still at the ruins as Wolf. Press R once.',
}
export function instruction(o: Objective) {
  if (o.kind === 'interact') return 'E · ' + o.text
  if (o.kind === 'observe') return 'O · ' + o.text
  if (o.kind === 'ability' || o.kind === 'vault') return o.text
  return 'WASD · ' + o.text
}
export function guidance(quest: Quest, log: Log) {
  const done = log.active[quest.id] ?? []
  const o = current(quest, done)[0]
  let objective = o
  if (o.kind === 'interact') {
    const option = o.options?.find(
      (v) =>
        !v.mistake &&
        (o.id !== 'heart' ||
          v.object === (log.choices?.fork === 'root' ? 'left-heart' : 'right-heart')),
    )
    if (option) objective = { ...o, point: option.point }
    if (['bearing', 'install', 'restart', 'Mill.mill'].includes(o.id) && enabled(houses[0], 'mill'))
      objective = {
        ...o,
        point: [792.14, 234],
        text: 'Stop the wheel at the lever by the entrance',
      }
    if (o.object === 'Mill.chest' && enabled(houses[0], 'chest'))
      objective = { ...o, text: 'Close the chest, then open it again' }
  }
  const destination =
    quest.id === 'moon' ? places.moon : (destinations[o.id] ?? places[quest.id] ?? 'Orchard Row')
  const count = (prefix: string) => done.filter((id) => id.startsWith(prefix)).length
  const items =
    quest.id === 'harvest'
      ? 'Apples ' + count('apple-') + '/5'
      : quest.id === 'planking'
        ? 'Planks ' + count('board-') + '/3'
        : done.includes('rope')
          ? 'Rope 1/1'
          : done.includes('parcel')
            ? 'Parcel 1/1'
            : done.includes('pin') && !done.includes('install')
              ? 'Drive pin 1/1'
              : done.includes('sighting')
                ? 'Sighting 1/1'
                : ''
  const hint = o.id.startsWith('apple-')
    ? 'Pick one apple per marked bush east of the well. The star moves to the next bush.'
    : o.id.startsWith('board-')
      ? 'The three planks lie in a row south of the pottery workshop. Press E once at each plank.'
      : (steps[o.id] ??
        (o.kind === 'interact' && o.hints?.length ? o.hints[o.hints.length - 1] : advice[quest.id]))
  return { quest, objective, destination, items, hint }
}
