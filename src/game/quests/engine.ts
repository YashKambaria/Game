import type { Routine } from '../world/basin/districts.ts'
import type { Species } from '../creatures/registry.ts'
import type { Point } from '../world/plan/coordinates.ts'

export type Zone = { point: Point; radius: number }
export type Option = { object: string; point: Point; text: string; mistake?: string }
export type Objective = { id: string; text: string } & (
  | ({ kind: 'reach' | 'checkpoint' } & Zone)
  | ({ kind: 'observe' } & Zone)
  | ({ kind: 'vault'; deck: number } & Zone)
  | ({ kind: 'discover'; landmark: string } & Zone)
  | ({
      kind: 'interact'
      object: string
      dialogue: string
      options?: Option[]
      hints?: string[]
      site?: boolean
      npc?: Routine['role']
    } & Zone)
  | ({ kind: 'ability'; ability: string; form: Species } & Partial<Zone>)
)
export interface Quest {
  id: string
  title: string
  kind: 'Village' | 'Adventure' | 'Side' | 'Exploration' | 'Trial'
  intro: string
  level: number
  requires?: string[]
  trial?: Species
  form?: Species
  xp: number
  // Stages run in order. All objectives in a stage can be completed in any order.
  stages: Objective[][]
}
export type Log = {
  active: Record<string, string[]>
  tracked?: string
  choices?: Record<string, string>
  misses?: Record<string, number>
}
export type Context = { level: number; form: Species; has: (key: string) => boolean }
export type Event =
  | { kind: 'danger' }
  | { kind: 'observe'; species: Exclude<Species, 'human'> }
  | { kind: 'vault'; point: Point; height: number }
  | { kind: 'accept'; id: string }
  | { kind: 'track'; id: string }
  | { kind: 'position'; point: Point }
  | { kind: 'discover'; landmark: string }
  | { kind: 'interact'; object: string; point: Point }
  | { kind: 'ability'; ability: string; point?: Point }

export function status(q: Quest, log: Log, c: Context) {
  if (c.has('quest:' + q.id)) return 'Completed'
  if (log.active[q.id]) return 'Active'
  if (
    c.level < q.level ||
    (q.trial && !c.has('trial:' + q.trial)) ||
    (q.form && q.form !== c.form) ||
    q.requires?.some((id) => !c.has('quest:' + id))
  )
    return 'Locked'
  return 'Available'
}
export function current(q: Quest, done: string[]) {
  return (
    q.stages
      .find((stage) => stage.some((o) => !done.includes(o.id)))
      ?.filter((o) => !done.includes(o.id)) ?? []
  )
}
export function within(zone: Zone, p: Point) {
  return (p[0] - zone.point[0]) ** 2 + (p[1] - zone.point[1]) ** 2 <= zone.radius ** 2
}
export function optionAt(o: Extract<Objective, { kind: 'interact' }>, point: Point) {
  return o.options?.find((option) => within({ point: option.point, radius: 1.55 }, point))
}
function matches(o: Objective, event: Event, c: Context) {
  switch (o.kind) {
    case 'observe':
      return event.kind === 'observe'
    case 'ability':
      return (
        event.kind === 'ability' &&
        c.form === o.form &&
        o.ability === event.ability &&
        (!o.point ||
          (!!event.point && within({ point: o.point, radius: o.radius ?? 3 }, event.point)))
      )
    case 'vault':
      return (
        event.kind === 'vault' &&
        c.form === 'human' &&
        within(o, event.point) &&
        event.height >= o.deck + 0.57 &&
        event.height < o.deck + 2.6
      )
    case 'interact': {
      if (event.kind !== 'interact' || c.form !== 'human' || !within(o, event.point)) return false
      if (!o.options) return event.object === o.object
      const option = optionAt(o, event.point)
      return option && option.object === event.object && !option.mistake
    }
    case 'discover':
      return (
        c.has('landmark:' + o.landmark) ||
        (event.kind === 'discover' && event.landmark === o.landmark)
      )
    default:
      return event.kind === 'position' && within(o, event.point)
  }
}

export function readLog(quests: Quest[], saved: unknown, c: Context): Log {
  const data = saved as Partial<Log> | undefined
  const log: Log = { active: {} }
  for (const q of quests) {
    const ids = data?.active?.[q.id]
    if (
      !Array.isArray(ids) ||
      c.has('quest:' + q.id) ||
      c.level < q.level ||
      (q.trial && !c.has('trial:' + q.trial)) ||
      q.requires?.some((id) => !c.has('quest:' + id))
    )
      continue
    const done: string[] = []
    for (const stage of q.stages) {
      for (const o of stage) if (ids.includes(o.id)) done.push(o.id)
      if (stage.some((o) => !done.includes(o.id))) break
    }
    if (current(q, done).length) log.active[q.id] = done
    if (log.active[q.id])
      for (const o of q.stages.flat()) {
        if (o.kind !== 'interact') continue
        const picked = data?.choices?.[o.id]
        if (
          done.includes(o.id) &&
          picked &&
          o.options?.some((v) => v.object === picked && !v.mistake)
        )
          (log.choices ??= {})[o.id] = picked
        const attempts = data?.misses?.[o.id]
        if (attempts && Number.isInteger(attempts) && attempts > 0 && current(q, done).includes(o))
          (log.misses ??= {})[o.id] = Math.min(3, attempts)
      }
    if (data?.tracked === q.id && log.active[q.id]) log.tracked = q.id
  }
  return log
}

// Pure transition. The caller commits the resulting log and XP receipts together.
export function advance(quests: Quest[], log: Log, event: Event, c: Context) {
  let next = log
  const completed: Quest[] = []
  const messages: string[] = []
  let dialogue = ''
  for (const q of quests) {
    const state = status(q, log, c)
    if (event.kind === 'track') {
      if (state === 'Active' && event.id === q.id)
        next = { ...log, tracked: log.tracked === q.id ? undefined : q.id }
      continue
    }
    if (q.form && q.form !== c.form) continue
    const accepting = event.kind === 'accept'
    if (accepting ? state !== 'Available' || q.id !== event.id : state !== 'Active') continue
    const done = [...(log.active[q.id] ?? [])]
    if (event.kind === 'danger' && q.id === 'echoes' && done.includes('snare')) {
      next = { ...log, active: { ...log.active, echoes: [] } }
      messages.push('The hare bolted back to the snare. Wait for the wolves to move away.')
      continue
    }
    if (event.kind === 'interact' && c.form === 'human')
      for (const o of current(q, done)) {
        if (o.kind !== 'interact' || !within(o, event.point)) continue
        const attempt = optionAt(o, event.point)
        if (!attempt?.mistake || attempt.object !== event.object) continue
        const count = Math.min(3, (log.misses?.[o.id] ?? 0) + 1)
        next = { ...log, misses: { ...log.misses, [o.id]: count } }
        messages.push(attempt.mistake)
        dialogue = o.hints?.[Math.min(count - 1, o.hints.length - 1)] ?? ''
      }
    if (accepting) messages.push('Accepted · ' + q.title)
    // A single action cannot satisfy two successive stages. Previously recorded
    // discoveries can still satisfy the next stage immediately.
    let first = true
    while (true) {
      const pending = current(q, done)
      const hits = pending.filter((o) => (first || o.kind === 'discover') && matches(o, event, c))
      if (!hits.length) break
      for (const o of hits) {
        done.push(o.id)
        messages.push('✓ ' + o.text)
        if (o.kind === 'observe' && event.kind === 'observe')
          dialogue =
            'Recorded ' + event.species + '. Report to the researcher inside Rainwood Survey lab.'
        if (o.kind === 'interact') dialogue = o.dialogue
      }
      first = false
    }
    if (!accepting && first) continue
    if (next === log) next = { ...log, active: { ...log.active } }
    if (event.kind === 'interact')
      for (const o of current(q, log.active[q.id] ?? [])) {
        if (o.kind === 'interact' && o.options && done.includes(o.id)) {
          next.choices = { ...next.choices, [o.id]: event.object }
          if (next.misses) {
            next.misses = { ...next.misses }
            delete next.misses[o.id]
            if (!Object.keys(next.misses).length) delete next.misses
          }
        }
      }
    if (accepting) next.tracked = q.id
    if (current(q, done).length) next.active[q.id] = done
    else {
      delete next.active[q.id]
      if (next.tracked === q.id) delete next.tracked
      if (next.choices) {
        next.choices = { ...next.choices }
        for (const o of q.stages.flat()) delete next.choices[o.id]
        if (!Object.keys(next.choices).length) delete next.choices
      }
      completed.push(q)
      messages.push(q.title + ' complete · +' + q.xp + ' XP')
    }
  }
  return { log: next, completed, messages, dialogue }
}
