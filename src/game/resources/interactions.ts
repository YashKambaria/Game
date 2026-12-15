import { claim, yields, type Drop } from './hunt'
import { useGame } from '../../stores/game'
import { notify, type Motion, type PlaySurface } from '../player/form'
import { species } from '../creatures/registry'
import {
  access,
  canEat,
  drink,
  foods,
  harvest,
  nearbyFood,
  waterAccess,
  type Position,
  type Clear,
} from './forage'

export type Action = 'collect' | 'rest' | 'eat' | 'drink' | undefined
export function prompt(text = '') {
  const el = document.getElementById('forage-hint')
  if (el && el.textContent !== text) el.textContent = text
}
export function interact(
  surface: PlaySurface,
  clear: Clear,
  m: Motion,
  pos: Position,
  action: Action,
  flush: () => void,
) {
  const { resources: v, supplies, form } = useGame.getState()
  if (!m.grounded || !surface.sources) {
    prompt()
    if (action) notify(m, 'Land before eating or drinking')
    return
  }
  const now = Date.now()
  const node = nearbyFood(surface.sources, pos, form, clear)
  const water = waterAccess(pos, surface, true, clear)
  const hints = []
  let found: { id: string; d: Drop } | undefined,
    best = access.food
  for (const [id, record] of Object.entries(supplies.hunt.entries)) {
    const d = record.drop
    if (!d || record.until <= now || (!d.meat && !d.material) || Math.abs(d.y - pos.y) > 0.85)
      continue
    const dist = Math.hypot(d.x - pos.x, d.z - pos.z)
    if (dist <= best && clear(pos, d)) {
      found = { id, d }
      best = dist
    }
  }
  if (found) {
    const item = yields[found.d.kind]
    if (found.d.material) hints.push('I Gather ' + item.material)
    if (found.d.meat)
      hints.push((canEat('meat', form) ? 'Y Eat ' : 'Carnivores only · ') + item.name)
  }
  if (node && !found?.d.meat) {
    const wait = Math.ceil((supplies.until[node.id] - now) / 1000)
    const name = foods[node.kind].name
    hints.push(
      wait > 0
        ? name + ' · ' + wait + ' s'
        : canEat(node.kind, form)
          ? 'Y Eat ' + name
          : name + ' · Incompatible diet',
    )
  }
  if (water) hints.push(water === 'salt' ? 'Saltwater · Undrinkable' : 'U Drink fresh water')
  prompt(hints.join('　·　'))
  if (!action || action === 'rest') return
  if (m.speed > 0.25 || m.actionTime > 0 || m.landing > 0) {
    notify(m, 'Stand still and finish your current action')
    return
  }
  const result =
    action === 'collect' || (action === 'eat' && found?.d.meat)
      ? found
        ? claim(supplies.hunt, found.id, action, form, v, now)
        : { ok: false, text: 'Move closer to materials' }
      : action === 'drink'
        ? drink(v, water)
        : node
          ? harvest(v, form, node, supplies, now)
          : { ok: false, text: 'Move closer to food' }
  notify(m, result.text)
  if (!result.ok) return
  const clips = species[form].clips
  m.action = clips.interact ? 'interact' : clips.sniff ? 'sniff' : 'lookAround'
  m.actionTime = access.action
  prompt()
  flush()
}
