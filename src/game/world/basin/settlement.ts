import { create } from 'zustand'
import { profileKey } from '../../core/mode.ts'

export const houses = [
  {
    name: 'Mill',
    x: 790,
    z: 231,
    y: 8.25,
    yaw: 0,
    depth: 4,
    clue: 'The miller’s book ends at high water. “Close the race before the river takes the bearings.”',
    supply: 'A spare bronze bearing wrapped in sailcloth.',
  },
  {
    name: 'Joinery',
    x: 779,
    z: 242,
    y: 8.15,
    yaw: Math.PI / 2,
    depth: 3.5,
    clue: 'Three repair orders for the same crossing. The last is marked “ferry only”.',
    supply: 'A bundle of cedar pegs and an unfinished wheel spoke.',
  },
  {
    name: 'Lodge',
    x: 794,
    z: 252,
    y: 8.32,
    yaw: Math.PI,
    depth: 3.5,
    clue: 'The ferry log lists a final passage at dawn. Everyone left together.',
    supply: 'A brass ferry token and a child’s drawing of the mill.',
  },
] as const
export function sedgeRoofs() {
  return houses.flatMap((h) => {
    const [w, height, rise] =
      h.name === 'Mill'
        ? [4, 4.6, 2.63]
        : h.name === 'Joinery'
          ? [4.4, 3.46, 1.74]
          : [3.5, 3.85, 3.24]
    const side = h.name === 'Joinery'
    return [
      {
        x: h.x,
        z: h.z,
        halfX: side ? h.depth + 0.53 : 1.14 * w,
        halfZ: side ? 1.14 * w : h.depth + 0.53,
        peak: h.y + height + rise + 0.1,
        pitchX: side ? 0 : rise / w,
        pitchZ: side ? rise / w : 0,
      },
      {
        x: h.x + Math.sin(h.yaw) * (h.depth + 0.7),
        z: h.z + Math.cos(h.yaw) * (h.depth + 0.7),
        halfX: side ? 0.95 : 2.17,
        halfZ: side ? 2.17 : 0.95,
        peak: h.y + 3.15,
      },
    ]
  })
}

export type House = (typeof houses)[number]
type Action = 'door' | 'chest' | 'book' | 'mill'
type Choice = { house: House; action: Action }
const key = profileKey('wildmorph.sedge.v1')
const flag = (c: Choice) => c.house.name + '.' + c.action
export function readFlags(raw: string | null) {
  const result = new Set<string>()
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.version === 1 && Array.isArray(data.flags))
      for (const h of houses)
        for (const action of ['door', 'chest', 'book', 'mill'] as const) {
          const k = flag({ house: h, action })
          if (data.flags.includes(k)) result.add(k)
        }
  } catch {
    /* An invalid settlement record never affects the adventure save. */
  }
  return result
}
function load() {
  try {
    return typeof window === 'undefined' ? new Set<string>() : readFlags(localStorage.getItem(key))
  } catch {
    return new Set<string>()
  }
}
const flags = load()
export const enabled = (house: House, action: Action) => flags.has(flag({ house, action }))
export const useSite = create(() => ({ prompt: '', message: '' }))
let choice: Choice | undefined,
  timer = 0
function local(h: House, p: { x: number; z: number }) {
  const x = p.x - h.x,
    z = p.z - h.z,
    c = Math.cos(h.yaw),
    s = Math.sin(h.yaw)
  return { u: c * x - s * z, v: s * x + c * z }
}
export function nearby(p: { x: number; y: number; z: number }): Choice | undefined {
  for (const house of houses) {
    const { depth } = house
    const { u, v } = local(house, p)
    if (Math.abs(p.y - house.y) > 0.85 || Math.abs(u) > 4.2) continue
    if (
      house.name === 'Mill' &&
      u > 0.65 &&
      v > 1.45 &&
      v < 3.78 &&
      Math.hypot(u - 2.14, v - 3) < 2.12
    )
      return { house, action: 'mill' }
    if (Math.abs(u) < 1.33 && Math.abs(v - depth) < 1.94) return { house, action: 'door' }
    if (Math.abs(v) > depth - 0.22) continue

    if (Math.hypot(u - 2, v - 0.45) < 1.72) return { house, action: 'chest' }
    if (Math.hypot(u, v + depth - 1.16) < 1.97) return { house, action: 'book' }
  }
}
export function sitePrompt(next?: Choice) {
  choice = next
  const { house, action } = next ?? {}
  let prompt = ''
  if (house && action) {
    const on = enabled(house, action)
    prompt =
      action === 'book'
        ? (on ? 'Reread' : 'Inspect') + ' ' + house.name + ' ledger'
        : action === 'mill'
          ? (on ? 'Stop' : 'Start') + ' waterwheel'
          : (on ? 'Close ' : 'Open ') + house.name + (action === 'door' ? ' door' : ' chest')
  }
  if (useSite.getState().prompt !== prompt) useSite.setState({ prompt, message: '' })
}
export function operate(p: { x: number; y: number; z: number }) {
  const next = nearby(p)
  if (!choice || !next || flag(choice) !== flag(next)) return
  const { house, action } = next
  const on = enabled(house, action)
  let message = ''
  let event: string | undefined
  if (action === 'door' && on && Math.abs(local(house, p).v - house.depth) < 0.9) {
    message = 'Step clear of the doorway.'
  } else {
    if (on && action !== 'book') flags.delete(flag(next))
    else flags.add(flag(next))
    if (action === 'book') message = house.clue
    if (action === 'chest' && !on) message = house.supply
    if (action === 'mill')
      message = on
        ? 'The wheel coasts to a stop.'
        : 'Water catches the paddles. The millstone turns.'
    try {
      localStorage.setItem(key, JSON.stringify({ version: 1, flags: [...flags] }))
    } catch {
      message += ' Changes could not be saved.'
    }
    if (action === 'book' || !on) event = flag(next)
    sitePrompt(next)
  }
  clearTimeout(timer)
  useSite.setState({ message })
  timer = window.setTimeout(() => useSite.setState({ message: '' }), 5100)
  return event
}
