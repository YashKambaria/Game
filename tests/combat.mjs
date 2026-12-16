import test from 'node:test'
import assert from 'node:assert/strict'
import rapier from '@dimforge/rapier3d-compat'
import {
  attacks,
  advance,
  begin,
  connects,
  engage,
  fighter,
  impact,
  rules,
  sanctuary,
  wildFighter,
  wounds,
} from '../src/game/combat/model.ts'
import { species } from '../src/game/creatures/registry.ts'
import { fullVitals } from '../src/game/resources/model.ts'
import { courses } from '../src/game/trials/course.ts'
import { camps } from '../src/game/resources/forage.ts'
await rapier.init()

for (const [key, move] of Object.entries(attacks)) {
  test(key + ' charges once and hits once within its clip window', () => {
    const form = key === 'lunge' ? 'wolf' : key === 'dive' ? 'eagle' : key
    assert(species[form].once.includes(move.clip))
    const a = fighter(),
      b = fighter(),
      v = fullVitals()
    assert(begin(a, move, v))
    assert(!begin(a, move, v))
    if (key === 'wolf') assert.deepEqual([move.cost, move.damage, move.cooldown], [6, 24, 0.9])
    if (key === 'lunge') assert.deepEqual([move.cost, move.damage, move.cooldown], [12, 32, 1.6])
    const capacity = form === 'eagle' ? 250 : form === 'wolf' ? 200 : 100
    const spent = (move.cost * 100) / capacity
    assert.equal(v.stamina, 100 - spent)
    assert.equal(impact(a, b, 'rabbit'), 0)
    advance(a, move.duration * 0.5)
    assert.equal(impact(a, b, 'rabbit'), move.damage)
    advance(b, 1)
    assert.equal(impact(a, b, 'rabbit'), 0)
    advance(a, move.duration * 0.51)
    assert(!begin(a, move, v))
    advance(a, move.cooldown)
    assert(!begin(a, move, { ...v, stamina: spent - 1 }))
    assert(begin(a, move, v))
    advance(a, move.duration * 0.85)
    assert.equal(impact(a, b, 'rabbit'), 0)
  })
}
test('arc, elevation and static Rapier cover block contact', (t) => {
  const world = new rapier.World({ x: 0, y: 0, z: 0 })
  t.after(() => world.free())
  const a = { x: 0, y: 1, z: 0 },
    b = { x: 0, y: 1, z: -1.5 }
  const clear = (a, b) =>
    !world.castRay(
      new rapier.Ray(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }),
      1,
      true,
      rapier.QueryFilterFlags.ONLY_FIXED,
    )
  assert(connects(attacks.human, a, 0, b, clear))
  assert(!connects(attacks.human, a, Math.PI, b, clear))
  assert(!connects(attacks.dive, a, 0, { ...b, y: -3 }, clear))
  world.createCollider(rapier.ColliderDesc.cuboid(1, 1, 0.1).setTranslation(0, 1, -0.7))
  world.step()
  assert(!connects(attacks.human, a, 0, b, clear))
})
test('resistance, stagger, immunity and interruption survive change of form', () => {
  const v = fighter()
  begin(v, attacks.human)
  function incoming(form) {
    const a = fighter()
    begin(a, attacks.wolf)
    advance(a, 0.3)
    return impact(a, v, form)
  }
  assert.equal(incoming('human'), 22)
  assert.equal(v.move, undefined)
  assert.equal(incoming('wolf'), 0)
  advance(v, rules.immunity + 0.01)
  assert.equal(incoming('wolf'), 19)
})
test('wildlife telegraphs, cancels, executes and disengages before another attack', () => {
  const w = wildFighter('wolf')
  const tick = (n, close = true) => {
    for (let i = 0; i < n; i++) engage(w, 'wolf', close, 1 / 60)
  }
  tick(14)
  assert(w.warning > 0 && !w.move)
  tick(1, false)
  assert(!w.warning && !w.move)
  tick(75, false)
  tick(36)
  assert.equal(w.move, attacks.wolf)
  tick(60)
  assert(!w.move && w.cooldown > 0)
  tick(150)
  assert(!w.warning && w.retreat > 0)
  tick(80)
  assert(w.warning || w.move)
})
test('every trial gate, camp and checkpoint is protected', () => {
  for (const c of camps) assert(sanctuary(c) && sanctuary(c.spawn))
  for (const c of courses)
    for (const {
      point: [x, z],
    } of c.steps)
      assert(sanctuary({ x, z }))
  assert(!sanctuary({ x: 56, z: 45 }))
})
test('stable nest wounds expire and never restore malformed or stale records', () => {
  const raw = JSON.stringify({
    version: 1,
    entries: {
      '-1,0/home4': { hp: 12, until: 500 },
      '0,1/3': { hp: 0, until: 200 },
      bad: { hp: 30, until: 600 },
    },
  })
  assert.equal(wounds(raw, 300).get('-1,0/home4').hp, 12)
  assert.equal(wounds(raw, 300).size, 1)
  assert.equal(wounds(raw, 501).size, 0)
  assert.equal(wounds('{', 100).size, 0)
})

test('all attacks reject close rear overlap, sides, excess height and cover at any heading', () => {
  const origin = { x: 3, y: 4, z: 5 }
  for (const move of Object.values(attacks))
    for (const yaw of [0, 0.4, Math.PI / 2, Math.PI, -1.2]) {
      const contact = (forward, side = 0, dy = 0, clear = true) =>
        connects(
          move,
          origin,
          yaw,
          {
            x: 3 - forward * Math.sin(yaw) + side * Math.cos(yaw),
            y: 4 + dy,
            z: 5 - forward * Math.cos(yaw) - side * Math.sin(yaw),
          },
          () => clear,
        )
      assert(contact(0.22))
      for (const x of [0, 0.001, 0.22, 0.32, 0.33, 1]) assert(!contact(-x))
      assert(!contact(0, 0.2))
      assert(!contact(0.1, 0.5))
      assert(!contact(0.5, 0, move.above + 0.01))
      assert(!contact(0.5, 0, -move.below - 0.01))
      assert(!contact(move.reach + 0.01))
      assert(!contact(1, 0, 0, false))
    }
})
test('fast attacks sweep relative motion only through unblocked forward contact', () => {
  for (const m of [attacks.dive, attacks.lunge]) {
    const from = { x: 0, y: 1, z: 0 },
      to = { x: 0, y: 1, z: 0.3 }
    const prev = { from: { ...from, z: 0.4 }, to: { ...to, z: 0.1 } }
    assert(connects(m, from, 0, to, () => true, prev))
    assert(!connects(m, from, 0, to, () => false, prev))
    assert(!connects(m, from, 0, to, () => true, { from, to }))
    assert(!connects(attacks.human, from, 0, to, () => true, prev))
  }
})

test('defeat, harvest, migration and population recovery use one durable nest record', async () => {
  const { claim, remember, restoreHunt, yields } = await import('../src/game/resources/hunt.ts')
  const { restoreSupplies } = await import('../src/game/resources/save.ts')
  const p = { x: 1, y: 2, z: 3 },
    id = '-1,0/home4'
  for (const kind of ['wolf', 'eagle', 'rabbit']) {
    const hunt = restoreHunt(
      null,
      100,
      JSON.stringify({ version: 1, entries: { [id]: { hp: 2, until: 3000 } } }),
    )
    assert.equal(hunt.entries[id].hp, 2)
    assert(remember(hunt, id, kind, 0, p, 100))
    assert(!remember(hunt, id, kind, 0, p, 101))
    const v = { ...fullVitals(), satiety: 0 }
    for (const who of ['rabbit', 'human']) assert(!claim(hunt, id, 'eat', who, v, 105).ok)
    const item = yields[kind]
    assert.equal(claim(hunt, id, 'collect', 'human', v, 110).ok, !!item.material)
    const load = (h, now) => restoreSupplies(JSON.stringify({ version: 1, hunt: h }), now).hunt
    const saved = load(hunt, 125)
    assert(!claim(saved, id, 'collect', 'human', v, 127).ok)
    if (item.material) assert.equal(saved[item.material], item.count)
    assert(claim(saved, id, 'eat', kind === 'wolf' ? 'eagle' : 'wolf', v, 130).ok)
    assert.equal(v.satiety, item.food)
    const empty = load(saved, 140)
    assert(!claim(empty, id, 'eat', 'wolf', v, 150).ok)
    assert(!remember(empty, id, kind, 0, p, 152))
    const recovered = load(empty, 100 + item.respawn * 1000)
    assert(!recovered.entries[id])
    if (item.material) assert.equal(recovered[item.material], item.count)
  }
})

test('eagle reticle switches visible targets, fixes one identity and releases safely', async () => {
  const { PerspectiveCamera } = await import('three')
  const { createFocus } = await import('../src/game/combat/focus.ts')
  const { newMotion } = await import('../src/game/player/form.ts')
  const pos = { x: 100, y: 6, z: 100 }
  const m = { ...newMotion(), flight: 'flapping', altitude: 6, speed: 14 }
  const camera = new PerspectiveCamera(36, 1, 0.1, 100)
  camera.position.set(100, 7, 104)
  const residents = new Map()
  const add = (x) => {
    const a = { a: { yaw: 0, speed: 0 }, n: { kind: 'rabbit' } }
    residents.set(a, { ...wildFighter('rabbit'), view: { x, y: 0, z: 80, yaw: 0 } })
    return a
  }
  const left = add(96),
    right = add(104)
  const marker = { style: {}, firstElementChild: {} }
  const hud = { classList: { toggle() {} }, querySelector: (s) => (s === '.prey' ? marker : {}) }
  const player = fighter(),
    v = fullVitals()
  const focus = createFocus(residents, player)
  const input = {
    keys: new Set(),
    pressed: new Set(),
    cancelFocus() {
      this.focus = false
      this.assist = undefined
    },
  }
  const tick = (click = false, clear = true) => {
    input.pressed.clear()
    if (click) input.pressed.add('Focus')
    focus.tick(input, m, pos, v, true, () => clear)
  }
  const aim = (x, visible = true) => {
    camera.lookAt(x, 0.35, 80)
    focus.render(input, camera, pos, m, () => visible)
  }
  const lock = () => {
    tick(true)
    aim(96)
    assert(!marker.hidden && parseFloat(marker.style.left) > 49)
    aim(104, false)
    assert(marker.hidden)
    aim(104)
    tick(true)
    assert.equal(focus.locked, right)
    aim(96)
    assert.equal(focus.locked, right)
    assert(Math.abs(input.assist.steer) <= 1)
  }
  globalThis.document = { getElementById: () => hud }
  globalThis.innerWidth = globalThis.innerHeight = 900
  try {
    v.stamina = 1
    tick(true)
    assert(!input.focus)
    v.stamina = 100
    lock()
    assert.equal(focus.phase, 'Locked')
    assert.equal(focus.altitude, 6)
    assert.equal(v.stamina, 94)
    tick(false, false)
    assert.equal(focus.phase, 'Homing')
    assert(input.assist.vertical > 0)
    input.keys.add('KeyD')
    residents.get(right).view.z = 101
    tick()
    assert.equal(focus.locked, right)
    assert(input.assist && !player.hit)
    residents.get(right).view.z = 80
    residents.get(right).view.x = 96
    for (let i = 0; i < 22; i++) tick()
    assert(input.assist.steer > 0)
    input.keys.clear()
    residents.delete(right)
    tick()
    assert.equal(focus.phase, 'Recovery')
    tick()
    assert(!input.focus && !input.assist)
    assert.equal(residents.get(left).hp, 26)
    assert.equal(v.stamina, 94)
    residents.set(right, { ...wildFighter('rabbit'), view: { x: 104, y: 0, z: 80, yaw: 0 } })
    lock()
    for (let i = 0; i < 181; i++) tick(false, false)
    assert.equal(focus.phase, 'Recovery')
    assert.equal(residents.get(right).hp, 26)
    tick()
    v.stamina = 6
    lock()
    assert.equal(v.stamina, 0)
    tick()
    assert.equal(focus.phase, 'Homing')
    input.cancelFocus()
    tick()
    assert.equal(focus.phase, 'Normal')
    assert.equal(v.stamina, 0)
  } finally {
    delete globalThis.document
    delete globalThis.innerWidth
    delete globalThis.innerHeight
  }
})

test('homing contact defeats each ordinary species exactly once but never through cover', async () => {
  const { homingStrike } = await import('../src/game/combat/model.ts')
  for (const kind of ['wolf', 'eagle', 'rabbit']) {
    const a = fighter(),
      target = wildFighter(kind)
    const p = { x: 0, y: 1, z: 0 },
      q = { x: 0, y: 0, z: -0.8 }
    assert(begin(a, homingStrike))
    advance(a, 0.2)
    assert(!connects(homingStrike, p, 0, q, () => false))
    assert(!connects(homingStrike, p, 0, { ...q, z: -2 }, () => true))
    assert(connects(homingStrike, p, 0, q, () => true))
    assert.equal(impact(a, target, kind), target.hp)
    assert.equal(impact(a, target, kind), 0)
  }
})
