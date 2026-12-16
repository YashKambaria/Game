import { fullVitals } from '../src/game/resources/model.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { species } from '../src/game/creatures/registry.ts'
import { createMovement } from '../src/game/player/ground.ts'
import { pose } from '../src/game/player/poses.ts'
import { placement, installShape, skin } from '../src/game/transformations/clearance.ts'
import { ShiftEngine } from '../src/game/transformations/engine.ts'
import { flight } from '../src/game/player/tuning.ts'
await R.init()

function arena(t, id = 'human') {
  const world = new R.World({ x: 0, y: -21.5, z: 0 }),
    physics = { world, rapier: R }
  const ground = { ground: () => 0, water: () => -Infinity }
  function solid(x, y, z, w, h, d) {
    const c = world.createCollider(R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z))
    world.step()
    return c
  }
  solid(0, -1, 0, 100, 1, 100)
  const resources = fullVitals()
  const player = { form: id, oxygen: 100, level: 1, hp: 56, xp: 15, unlockAll: true }
  const motor = createMovement(physics, ground, resources),
    m = motor.motion
  const body = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, skin, 0),
  )
  const shape = species[id].collider
  const collider = world.createCollider(
    R.ColliderDesc[shape.shape](...shape.args).setTranslation(0, species[id].centerHeight, 0),
    body,
  )
  const input = { keys: new Set(), pressed: new Set(), jumpBuffer: 0, pitch: 0, yaw: 0 }
  const press = (code) => {
    input.pressed.add(code)
    input.keys.add(code)
    if (code === 'Space') input.jumpBuffer = 0.15
  }
  const release = (code) => input.keys.delete(code)
  const pos = () => body.translation()
  const tick = (steps = 1) => {
    for (let i = 0; i < steps; i++) {
      motor.step(species[player.form], body, collider, input, input.yaw)
      world.step()
    }
  }
  const animation = () => pose(species[player.form], m)
  const shift = new ShiftEngine({
    read: () => player,
    grounded: () => m.grounded,
    restriction: () => undefined,
    fits: (key) => !!placement(physics, body, species[key]),
    install(change) {
      installShape(body, collider, placement(physics, body, species[change.form]), () => {
        motor.activate()
        Object.assign(player, change)
      })
    },
    cue(event) {
      if (event === 'start') motor.stop()
    },
  })
  world.step()
  tick(4)
  assert(m.grounded)
  t.after(() => {
    motor.dispose()
    world.free()
  })
  return {
    world,
    input,
    m,
    resources,
    body,
    collider,
    ground,
    solid,
    press,
    release,
    pos,
    tick,
    animation,
    player,
    shift,
  }
}
for (const [id, speed, sprint, high, clip] of [
  ['human', 3.15, 6.8, 1.3, 'jump'],
  ['rabbit', 5, 10, 1.97, 'highJump'],
  ['wolf', 6, 14, 1.79, 'jump'],
]) {
  test(id + ' accelerates, sprints, jumps once and lands on its feet', (t) => {
    const a = arena(t, id)
    a.press('KeyW')
    a.tick(58)
    assert(Math.abs(a.m.speed - speed) < 0.1)
    a.press('ShiftLeft')
    a.tick(58)
    assert(Math.abs(a.m.speed - sprint) < 0.1)
    assert(a.pos().z < -(speed + sprint) * 0.75)
    assert(a.resources.stamina < 100)
    a.press('Space')
    let peak = 0
    for (let i = 0; i < 80; i++) {
      a.tick()
      if (i === 4) assert.equal(a.animation(), clip)
      if (i === 12) a.press('Space')
      if (i === 32) assert.equal(a.animation(), 'fall')
      peak = Math.max(peak, a.pos().y - skin)
      assert(Math.abs(a.collider.translation().y - a.pos().y - species[id].centerHeight) < 0.001)
      if (a.m.grounded) break
    }
    assert(Math.abs(peak - high) < 0.06, 'peak ' + peak)
    assert.equal(a.animation(), 'land')
    a.tick(8)
    assert(a.m.grounded && Math.abs(a.pos().y - skin) < 0.003)
  })
}
test('rabbit crouches, turns, and fits where a human cannot', (t) => {
  const a = arena(t, 'rabbit')
  a.solid(0.6, 0.7, -3, 0.32, 1, 1)
  a.solid(-0.6, 0.7, -3, 0.32, 1, 1)
  a.solid(0, 1, -3, 1, 0.22, 1)
  a.press('ControlLeft')
  a.tick()
  assert.equal(a.animation(), 'crouch')
  a.press('KeyW')
  a.tick(165)
  assert(Math.abs(a.pos().z + 3) < 0.15)
  assert.equal(a.shift.request('human'), 'space')
  a.release('KeyW')
  a.press('KeyS')
  a.tick(210)
  assert(a.pos().z > 0)
})
test('wolf preserves forward momentum and clears a log', (t) => {
  const a = arena(t, 'wolf')
  a.solid(0, 0.43, -3, 2, 0.43, 0.23)
  a.press('KeyW')
  a.tick(13)
  a.press('Space')
  a.tick(4)
  a.release('KeyW')
  a.tick(53)
  assert(a.pos().z < -3.75)
  assert(a.m.grounded)
})
test('wolf scent, howl and night vision respect cooldown and clear on switch', (t) => {
  const a = arena(t, 'wolf')
  a.press('KeyE')
  a.tick()
  assert.equal(a.animation(), 'sniff')
  const first = a.m.scent
  a.press('KeyE')
  a.tick(2)
  assert(a.m.scent < first)
  a.press('KeyR')
  a.press('KeyN')
  a.tick()
  assert.equal(a.animation(), 'howl')
  assert(a.m.vision)
  assert(Math.abs((100 - a.resources.stamina) * 2 - (9 + 5 + 1.25 / 60)) < 1e-6)
  const left = a.resources.stamina,
    handle = a.body.handle
  assert.equal(a.shift.request('rabbit'), undefined)
  a.shift.step(0.91)
  a.world.step()
  assert.equal(a.player.form, 'rabbit')
  assert.equal(a.body.handle, handle)
  assert.equal(a.body.numColliders(), 1)
  assert.equal(a.resources.stamina, left)
  assert(!a.m.vision && !a.m.scent)
  assert.equal(a.player.hp, 56)
})
test('takeoff, climb, bank, glide, dive and speed limits', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(24)
  assert.equal(a.animation(), 'takeoff')
  assert(a.pos().y > 0.3)
  assert.equal(a.shift.request('human'), 'air')
  assert.equal(a.player.oxygen, 100)
  a.tick(144)
  assert(a.pos().y > 15)
  assert.equal(a.animation(), 'flap')
  a.release('Space')
  a.press('KeyA')
  a.tick(30)
  assert(a.pos().x < -0.5 && a.m.bank > 0)
  assert.equal(a.animation(), 'bankLeft')
  a.release('KeyA')
  a.press('KeyG')
  a.tick(50)
  const height = a.pos().y,
    left = a.resources.stamina
  a.tick(60)
  assert.equal(a.animation(), 'glide')
  assert(a.pos().y < height && a.m.speed >= flight.glideMin)
  assert(Math.abs(a.resources.stamina - left - 1.2) < 1e-7)
  a.press('ControlLeft')
  a.press('KeyW')
  for (let i = 0; i < 58; i++) {
    const start = a.pos()
    a.tick()
    const end = a.pos()
    assert(Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z) * 60 <= flight.dive + 0.01)
  }
  assert.equal(a.animation(), 'dive')
  assert(a.m.speed > 20 && a.m.vertical < -10)
})
test('landing on dry ground and repeated launches restore the human motor', (t) => {
  const a = arena(t, 'eagle')
  for (let i = 0; i < 3; i++) {
    a.press('Space')
    a.tick(70)
    a.release('Space')
    assert(!a.m.grounded)
    a.press('KeyL')
    a.tick()
    assert.equal(a.m.flight, 'approach')
    a.tick(260)
    assert(a.m.grounded && a.pos().y < 0.025)
  }
  assert.equal(a.shift.request('human'), undefined)
  a.shift.step(1)
  a.world.step()
  a.press('Space')
  a.tick(20)
  assert.equal(a.animation(), 'jump')
  a.tick(50)
  assert(a.m.grounded && a.player.form === 'human')
})
test('launch clearance and invalid water landing', (t) => {
  const a = arena(t, 'eagle')
  const roof = a.solid(0, 1.3, 0, 2, 0.1, 2)
  a.press('Space')
  a.tick(20)
  assert(a.m.grounded && a.pos().y < 0.025)
  a.world.removeCollider(roof, true)
  a.world.step()
  a.press('Space')
  a.tick(85)
  a.release('Space')
  a.ground.water = () => 1
  a.press('KeyL')
  a.tick()
  assert(!a.m.grounded && a.m.flight === 'flapping')
  assert.match(a.m.notice, /landing/)
})
test('exhaustion glides and safely lands without a forced shift', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(90)
  a.release('Space')
  a.ground.water = () => 1
  a.resources.stamina = 0.01
  a.tick(35)
  assert.equal(a.m.flight, 'gliding')
  assert.equal(a.player.form, 'eagle')
  a.ground.water = () => -Infinity
  a.tick(520)
  assert(a.m.grounded && a.resources.stamina > 0)
})
test('swept collision at speed, altitude ceiling and world boundary', (t) => {
  const a = arena(t, 'eagle')
  a.solid(0, 18, -24, 20, 20, 0.025)
  a.press('Space')
  a.press('ShiftLeft')
  let closest = 0
  for (let i = 0; i < 530; i++) {
    a.tick()
    const p = a.pos()
    closest = Math.min(closest, p.z)
    assert(p.z > -23.7 || Math.abs(p.x) > 20)
    assert(p.y <= flight.ceiling + 0.01)
    assert(Math.hypot(p.x, p.z) <= flight.border + 0.01)
  }
  assert(closest < -22)
  assert(a.m.grounded || a.m.speed > 1)
})
test('boost, brake, descent and right bank respond gradually', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.press('ShiftLeft')
  a.body.setTranslation({ x: 0, y: skin, z: 20 }, true)
  a.world.step()
  a.tick(240)
  assert(Math.abs(a.m.speed - flight.powered) < 0.05)
  const before = a.pos()
  a.release('Space')
  a.release('ShiftLeft')
  a.press('KeyS')
  a.press('KeyD')
  a.press('KeyC')
  a.tick()
  assert(a.m.speed > 18)
  a.tick(83)
  assert(a.m.speed <= 2.1 && a.pos().x > before.x + 1)
  assert(a.pos().y < before.y && a.m.vertical < -5)
  assert.equal(a.animation(), 'bankRight')
})

test('a rock supports perching and relaunch, a tree canopy refuses landing', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(133)
  a.release('Space')
  const p = a.pos()
  const platform = a.solid(p.x, 2, p.z, 5, 2, 5)
  platform.setCollisionGroups(0x00010005)
  a.press('KeyL')
  a.tick()
  assert.equal(a.m.flight, 'flapping')
  platform.setCollisionGroups(0xffffffff)
  a.press('KeyL')
  a.tick(300)
  assert.equal(a.animation(), 'perch')
  assert(a.m.grounded && Math.abs(a.pos().y - 4 - skin) < 0.01)
  a.press('Space')
  a.tick(42)
  assert(a.pos().y > 6 && !a.m.grounded)
})

test('shoreline clearance rejects a landing that would stall at the water floor', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(93)
  a.release('Space')
  a.ground.water = () => -0.1
  a.press('KeyL')
  a.tick(22)
  assert.equal(a.m.flight, 'flapping')
  assert.equal(a.m.canLand, false)
})

test('Rapier landing applies damage once after a long drop and none on ordinary jumps', (t) => {
  const a = arena(t)
  a.press('Space')
  a.tick(90)
  assert(a.m.grounded)
  assert.equal(a.resources.hp, 100)
  a.body.setTranslation({ x: 0, y: 9, z: 0 }, true)
  a.world.step()
  a.tick(90)
  assert(a.m.grounded)
  const hp = a.resources.hp
  assert(hp > 0 && hp < 80)
  a.tick(90)
  assert.equal(a.resources.hp, hp)
})

test('exhaustion survives shifting and blocks sprint until recovery', (t) => {
  const a = arena(t)
  a.resources.stamina = 0.01
  a.press('KeyW')
  a.press('ShiftLeft')
  a.tick(2)
  assert(a.resources.exhausted)
  assert.equal(a.shift.request('rabbit'), undefined)
  a.shift.step(0.91)
  a.world.step()
  a.tick(60)
  assert.equal(a.resources.stamina, 0)
  assert(a.m.speed <= 5.01)
  a.tick(130)
  assert(a.resources.exhausted && a.resources.stamina > 0)
  a.tick(42)
  assert(!a.resources.exhausted && a.m.speed > 9)
})

test('evasion and lunges respect terrain obstacles', async (t) => {
  const { attacks, defense } = await import('../src/game/combat/model.ts')
  for (const id of ['human', 'rabbit', 'wolf']) {
    const a = arena(t, id)
    const sign = id === 'wolf' ? -1 : 1
    a.solid(0, 1, sign * 1.35, 1, 1, 0.1)
    a.m.drive = id === 'wolf' ? attacks.lunge.drive : -defense[id].speed
    a.tick(14)
    assert(a.pos().z * sign > 0.4 && a.pos().z * sign < 1.25)
    assert(a.m.grounded)
  }
})

test('a timed dive hits once along a real Rapier flight path and keeps descending', async (t) => {
  const { attacks, advance, begin, connects, impact, fighter } =
    await import('../src/game/combat/model.ts')
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(155)
  a.release('Space')
  a.press('KeyW')
  a.press('KeyC')
  a.tick(57)
  const start = a.pos(),
    target = { x: 0, y: start.y - 3, z: start.z - 6 }
  const bird = fighter(),
    other = fighter()
  assert(begin(bird, attacks.dive, a.resources))
  let damage = 0
  for (let i = 0; i < 32; i++) {
    a.tick()
    advance(bird, 1 / 60)
    if (connects(attacks.dive, a.pos(), a.m.facing, target, () => true))
      damage += impact(bird, other, 'wolf')
  }
  assert.equal(damage, 28)
  assert.equal(a.m.flight, 'diving')
  assert(a.pos().y < start.y && a.pos().y > 0)
  assert.equal(a.shift.request('human'), 'air')
})

test('Eagle stamina totals, guided flight and extended cruise use a shared fraction', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(100)
  a.release('Space')
  const verify = (seconds, rate) => {
    const before = a.resources.stamina * 2.5
    a.tick(60 * seconds)
    assert(Math.abs(before - a.resources.stamina * 2.5 - rate * seconds) < 1e-6)
  }
  verify(100, 0.8)
  a.press('ShiftLeft')
  verify(2, 1.5)
  a.press('Space')
  verify(2, 2)
  a.release('ShiftLeft')
  a.release('Space')
  a.press('KeyG')
  verify(2, -3)
  a.input.assist = { speed: 8, vertical: 2, steer: 0, recovery: true }
  verify(2, 0)
  assert(!a.m.grounded)
})

test('Eagle and Human retain the same stamina fraction across repeated changes', (t) => {
  const a = arena(t)
  a.resources.stamina = 47.5
  for (const target of ['eagle', 'human', 'eagle', 'human']) {
    assert.equal(a.shift.request(target), undefined)
    a.shift.step(1)
    a.world.step()
    a.shift.step(1.1)
    assert.equal(a.player.form, target)
    assert.equal(a.resources.stamina, 47.5)
    a.m.grounded = true
  }
})

test('homing steers around a new obstruction and recovers over real Rapier ground', (t) =>
  hunt(t, true))
test('long dive holds 65 m/s through contact and climbs back to half altitude', (t) =>
  hunt(t, false))

test('missed pass releases lock without circling back for another attack', (t) =>
  hunt(t, false, true))

test('Eagle impact during real strike recovery releases guidance and cannot ram twice', (t) =>
  hunt(t, false, false, true))

async function hunt(t, obstructed, dodge = false, recoveryWall = false) {
  const { PerspectiveCamera } = await import('three')
  const { createFocus } = await import('../src/game/combat/focus.ts')
  const { fighter, advance, connects, impact, wildFighter } =
    await import('../src/game/combat/model.ts')
  const a = arena(t, 'eagle')
  a.press('Space')
  if (!obstructed) a.body.setTranslation({ x: 0, y: a.pos().y, z: 38 }, true)
  a.tick(obstructed ? 115 : 165)
  a.release('Space')
  const initial = a.pos(),
    height = a.m.altitude
  const view = { x: 0, y: 0, z: initial.z - (obstructed ? 26 : 43), yaw: 0 }
  const target = { n: { kind: 'wolf' }, a: { yaw: Math.PI / 2, speed: 2 } }
  const player = fighter(),
    wolf = { ...wildFighter('wolf'), view }
  const focus = createFocus(new Map([[target, wolf]]), player)
  const camera = new PerspectiveCamera(36, 1, 0.1, 100)
  camera.position.set(initial.x, initial.y + 2, initial.z + 4)
  camera.lookAt(view.x, view.y, view.z)
  const marker = { style: {}, firstElementChild: {} }
  const hud = { classList: { toggle() {} }, querySelector: (s) => (s === '.prey' ? marker : {}) }
  const input = a.input
  input.cancelFocus = () => {
    input.focus = false
    input.assist = undefined
  }
  const clear = (from, to) => {
    const ray = new R.Ray(
      { ...from, y: from.y + 0.38 },
      { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z },
    )
    return !a.world.castRay(ray, 1, true, R.QueryFilterFlags.ONLY_FIXED)
  }
  const tick = () => focus.tick(input, a.m, a.pos(), a.resources, true, clear)
  input.pressed.add('Focus')
  tick()
  globalThis.document = { getElementById: () => hud }
  globalThis.innerWidth = globalThis.innerHeight = 900
  try {
    focus.render(input, camera, a.pos(), a.m, clear)
  } finally {
    delete globalThis.document
    delete globalThis.innerWidth
    delete globalThis.innerHeight
  }
  tick()
  assert.equal(focus.phase, 'Locked')
  const stamina = a.resources.stamina
  input.pressed.clear()
  const obstacle = initial.z - 11
  if (obstructed) a.solid(0, 4, obstacle, 1, 5, 0.45)
  let contact = 0,
    recovery = 0
  let avoided = false,
    hit = false
  let previous
  let wallPlaced = false
  let dodged = false
  for (let i = 0; i < 900; i++) {
    advance(player, 1 / 60)
    if (!hit) {
      target.a.yaw = i < 55 ? Math.PI / 2 : -Math.PI / 2
      wolf.velocity.x = -Math.sin(target.a.yaw) * 2
      view.x += wolf.velocity.x / 60
    }
    tick()
    if (dodge && !dodged && focus.phase === 'Strike' && a.pos().z - view.z < 3) {
      // Simulate an abrupt lateral prediction error in the final approach.
      view.x += 2
      dodged = true
    }
    if (dodged) assert.notEqual(focus.phase, 'Homing')
    if (focus.phase === 'Normal') break
    if (player.move && connects(player.move, a.pos(), a.m.facing, view, clear, previous)) {
      hit = impact(player, wolf, 'wolf') > 0
      if (hit) contact = Math.hypot(a.m.speed, a.m.vertical)
    }
    previous = player.move ? { from: { ...a.pos() }, to: { ...view } } : undefined
    a.tick()
    assert.equal(a.resources.stamina, stamina)
    const p = a.pos()
    if (focus.phase === 'Recovery' && !recovery) recovery = Math.hypot(a.m.speed, a.m.vertical)
    if (recoveryWall && recovery && !a.m.impactTime && !wallPlaced) {
      a.solid(p.x, p.y + 2, p.z - 4, 10, 8, 0.1)
      wallPlaced = true
    }
    if (obstructed && Math.abs(p.z - obstacle) < 0.45) {
      assert(Math.abs(p.x) > 1 || p.y > 9)
      avoided = true
    }
    assert(p.y > 0)
  }
  if (recoveryWall) {
    assert(hit && wallPlaced && contact > 64 && recovery > 60)
    assert.equal(focus.phase, 'Normal')
    assert(!input.assist && !input.focus && a.m.impactTime > 0)
    assert.equal(a.resources.hp, 100 - flight.impact.maxDamage)
    a.tick(10)
    assert(a.m.speed < 5)
    a.tick(100)
    assert.equal(a.resources.hp, 100 - flight.impact.maxDamage)
    assert(a.m.grounded && !a.m.impactTime)
    return
  }
  if (dodge) {
    assert(dodged && !hit && !focus.locked && !player.move)
    assert.equal(focus.phase, 'Normal')
    assert(recovery > 0 && a.m.altitude >= height / 2)
    return
  }
  if (!obstructed) {
    console.log({ height, contact, recovery, exitSpeed: a.m.speed, exitHeight: a.m.altitude })
    assert(Math.abs(contact - 65) < 0.1 && recovery > 60 && a.m.speed > 55)
    a.tick()
    assert(Math.abs((stamina - a.resources.stamina) * 2.5 - 0.8 / 60) < 1e-6)
  } else assert(avoided)
  assert(hit)
  assert.equal(focus.phase, 'Normal')
  assert(Math.abs(a.m.altitude - height / 2) < 0.25)
}

test('Eagle pursuit and dive accelerate to their limits and carry speed out of recovery', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(160)
  a.release('Space')
  const before = a.resources.stamina
  for (const speed of [45, 65]) {
    a.input.assist = { speed, vertical: speed === 65 ? -18 : 0, steer: 0, recovery: false }
    a.tick(16)
    assert(Math.abs(Math.hypot(a.m.speed, a.m.vertical) - speed) < 0.1)
  }
  a.input.assist = { speed: a.m.speed, vertical: 9, steer: 0, recovery: true }
  a.tick(8)
  assert(a.m.speed > 58 && a.m.vertical > 0)
  assert.equal(before, a.resources.stamina)
  a.input.assist = undefined
  a.tick()
  assert(a.m.speed > 58)
})

test('3D intercept meets crossing prey above, level and below', async () => {
  const { intercept } = await import('../src/game/combat/focus.ts')
  for (const y of [-12, 0, 12]) {
    const target = { x: 0, y, z: -30 },
      velocity = { x: 7, y: 3, z: -1 }
    const aim = intercept({ x: 0, y: 0, z: 0 }, target, velocity, 45)
    const time = Math.hypot(aim.x, aim.y, aim.z) / 45
    for (const k of ['x', 'y', 'z'])
      assert(Math.abs(aim[k] - target[k] - velocity[k] * time) < 1e-6)
  }
})

function flyingEagle(t) {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(120)
  a.release('Space')
  a.tick(35)
  return a
}

test('Eagle impact with a tree stops without upward or backward recoil', (t) => {
  const a = flyingEagle(t)
  const p = a.pos()
  a.world.createCollider(R.ColliderDesc.cylinder(20, 1).setTranslation(0, 12, p.z - 8))
  a.world.step()
  const hp = a.resources.hp
  let reverse = 0,
    rise = 0
  for (let i = 0; i < 60; i++) {
    const z = a.pos().z
    a.tick()
    reverse = Math.max(reverse, (a.pos().z - z) * 60)
    rise = Math.max(rise, a.pos().y - p.y)
  }
  assert(reverse < 0.1 && rise < 0.1, JSON.stringify({ reverse, rise, hp: a.resources.hp }))
  assert(a.resources.hp < hp)
  assert.match(a.m.notice, /impact/i)
})

test('Eagle impact at low speed against rock spares health', (t) => {
  const a = flyingEagle(t)
  a.press('KeyS')
  a.tick(50)
  const p = a.pos()
  a.world.createCollider(R.ColliderDesc.ball(1).setTranslation(0, p.y + 0.3, p.z - 2))
  a.world.step()
  a.tick(40)
  assert(a.pos().z > p.z - 1 && a.m.speed < 0.5)
  assert.equal(a.resources.hp, 100)
})

test('Eagle impact glances along a rock face and brakes into a safe landing', (t) => {
  const a = flyingEagle(t)
  a.press('ShiftLeft')
  a.tick(50)
  const p = a.pos()
  const face = a.solid(1.6, p.y, p.z, 0.2, 4, 14)
  face.setRotation({ x: 0, y: Math.sin(0.105), z: 0, w: Math.cos(0.105) })
  a.world.step()
  a.tick(35)
  assert(a.pos().x < -0.2 && a.m.flight === 'approach' && a.m.speed < 5)
  const poses = new Set()
  for (let i = 0; i < 220; i++) {
    a.tick()
    poses.add(a.animation())
  }
  assert(poses.has('glide') && poses.has('flap') && poses.has('land'))
  assert(a.m.grounded)
  assert.equal(a.resources.hp, 100)
})

test('Eagle impact on terrain arrests a dive without repeated damage or bounce', (t) => {
  const a = flyingEagle(t)
  a.body.setTranslation({ x: 0, y: a.pos().y, z: 35 }, true)
  a.press('KeyW')
  a.press('KeyC')
  for (let i = 0; i < 90 && a.resources.hp === 100; i++) a.tick()
  const hp = a.resources.hp
  assert(hp < 100 && hp >= 94)
  for (let i = 0; i < 80; i++) {
    a.tick()
    assert(a.pos().y >= 0 && a.pos().y < 0.1)
    assert.equal(a.resources.hp, hp)
  }
  assert(a.m.grounded && a.m.flight === 'grounded')
  a.release('KeyW')
  a.release('KeyC')
  a.press('Space')
  a.tick(75)
  assert(a.pos().y > 3)
})

test('Eagle impact at pursuit speed interrupts guidance and scales damage', (t) => {
  const a = flyingEagle(t)
  a.input.assist = { steer: 0, vertical: 0, speed: flight.pursuit, recovery: false }
  a.tick(15)
  assert(Math.abs(a.m.speed - 45) < 0.01)
  const p = a.pos()
  a.solid(0, p.y, p.z - 3, 6, 6, 0.1)
  a.tick(6)
  assert.equal(a.resources.hp, 68)
  assert(!a.input.assist && a.m.impactTime > 0 && a.m.speed < 1)
  assert.equal(a.m.flight, 'approach')
})

test('Eagle impact slide into a second rock face stays inside both sweeps', (t) => {
  const a = flyingEagle(t)
  const p = a.pos()
  const face = a.solid(1.6, p.y, p.z, 0.2, 4, 14)
  face.setRotation({ x: 0, y: Math.sin(0.105), z: 0, w: Math.cos(0.105) })
  a.solid(0, p.y, p.z - 6, 8, 4, 0.025)
  for (let i = 0; i < 90; i++) {
    a.tick()
    assert(a.pos().z > p.z - 5.8)
    assert(a.pos().y <= p.y + 0.1)
  }
  assert(a.resources.hp >= 96 && a.m.flight === 'approach')
  a.tick(180)
  assert(a.m.grounded)
})

function canopySeam(t) {
  const a = flyingEagle(t)
  const p = a.pos()
  const faces = []
  for (const x of [-2, 2]) faces.push(0, -2, 0, x, -2, 4, x, 2, 4, 0, -2, 0, x, 2, 4, 0, 2, 0)
  a.world.createCollider(
    R.ColliderDesc.trimesh(
      new Float32Array(faces),
      Uint32Array.from({ length: 12 }, (_, i) => i),
    )
      .setTranslation(0, a.collider.translation().y, p.z - 6)
      .setCollisionGroups(0x00010005),
  )
  a.world.step()
  a.tick(40)
  assert(a.pos().z < p.z - 5 && a.m.speed < 0.5)
  return a
}

test('Eagle lands beneath the seam between two touching tree crowns', (t) => {
  const a = canopySeam(t)
  const p = a.pos()
  const hp = a.resources.hp
  a.tick(160)
  a.tick(90)
  assert(a.m.grounded && Math.abs(a.pos().z - p.z) < 1)
  assert.equal(a.resources.hp, hp)
})

test('Eagle can climb vertically out of a canopy seam with Space', (t) => {
  const a = canopySeam(t)
  const p = a.pos()
  a.press('Space')
  a.tick(60)
  assert(a.pos().y > p.y + 3)
})

test('Eagle hillside collision after recovery settles without circling or relaunching', (t) => {
  const a = flyingEagle(t)
  const p = a.pos()
  const hill = a.solid(0, p.y - 3, p.z - 9, 10, 2, 9)
  hill.setRotation({ x: Math.sin(0.28), y: 0, z: 0, w: Math.cos(0.28) })
  a.world.step()
  a.input.assist = { steer: 0, vertical: 0, speed: 65, recovery: true }
  for (let i = 0; i < 40 && a.input.assist; i++) a.tick()
  assert(!a.input.assist)
  const impactY = a.pos().y
  const hp = a.resources.hp
  for (let i = 0; i < 120; i++) {
    a.tick()
    assert(a.pos().y < impactY + 0.3)
    assert(Math.abs(a.m.facing) < 0.4)
  }
  assert(a.m.grounded && a.m.speed < 0.1)
  assert.equal(a.resources.hp, hp)
})

test('Eagle hillside impact on a steep face lands at the foot without spinning', (t) => {
  const a = flyingEagle(t)
  const p = a.pos()
  const hill = a.solid(0, p.y, p.z - 10, 10, 1, 20)
  hill.setRotation({ x: Math.sin(0.57), y: 0, z: 0, w: Math.cos(0.57) })
  a.world.step()
  a.input.assist = { steer: 0, vertical: 0, speed: 45, recovery: true }
  for (let i = 0; i < 420; i++) {
    a.tick()
    assert(Math.abs(a.m.facing) < Math.PI * 1.2)
    assert(a.pos().y < p.y + 0.2)
  }
  assert(a.m.grounded && a.pos().y < 0.1)
})

for (const id of ['human', 'rabbit', 'wolf', 'eagle']) {
  test(id + ' wades, swims, dives, floats and regains footing', (t) => {
    const a = arena(t, id)
    const { draft, speed, stamina } = species[id].swimming
    a.ground.water = () => 0.1
    a.tick(12)
    assert.equal(a.m.water, 'wading')
    a.ground.water = () => 4
    a.tick(200)
    assert.equal(a.m.water, 'floating')
    assert(Math.abs(a.pos().y - (4 - draft + skin)) < 0.01)
    a.press('KeyW')
    a.tick(60)
    assert.equal(a.m.water, 'swimming')
    assert(Math.abs(a.m.speed - speed) < 0.05)
    assert(Math.abs(100 - a.resources.stamina - (id === 'wolf' ? 1 : stamina)) < 0.01)
    a.release('KeyW')
    a.press('KeyC')
    a.tick(60)
    assert.equal(a.m.water, 'submerged')
    a.release('KeyC')
    a.press('Space')
    a.tick(120)
    assert.equal(a.m.water, 'floating')
    a.release('Space')
    a.ground.water = () => -Infinity
    a.tick(90)
    assert.equal(a.m.water, 'dry')
    assert(a.m.grounded)
  })
}

test('swim drift, upstream thrust and solid collision', (t) => {
  const a = arena(t)
  a.solid(0, 3, -2, 4, 3, 0.2)
  a.ground.water = () => 4
  a.ground.current = () => ({ x: 0, y: 0, z: 1 })
  a.tick(180)
  assert(a.pos().z > 2.5)
  a.press('KeyW')
  a.tick(300)
  assert(a.pos().z < -1 && a.pos().z > -1.8)
})

test('Eagle splashes into water, floats and launches through clear air', (t) => {
  const a = arena(t, 'eagle')
  a.press('Space')
  a.tick(80)
  a.release('Space')
  a.ground.water = () => 3
  a.press('KeyC')
  a.tick(100)
  a.release('KeyC')
  a.tick(120)
  assert.equal(a.m.water, 'floating')
  a.press('Space')
  a.tick(45)
  assert.equal(a.m.water, 'dry')
  assert(a.pos().y > 5)
})

test('swimming exhaustion still permits passive ascent and rest', (t) => {
  const a = arena(t, 'rabbit')
  a.ground.water = () => 4
  a.tick(200)
  a.press('KeyC')
  a.tick(90)
  a.resources.stamina = 0.01
  a.tick()
  assert(a.resources.exhausted)
  a.release('KeyC')
  a.tick(300)
  assert.equal(a.m.water, 'floating')
  assert(a.resources.stamina > 0)
})

test('swimmers cannot overpower a waterfall or launch through a bridge', (t) => {
  const a = arena(t, 'eagle')
  a.ground.water = () => 4
  a.tick(180)
  a.solid(0, 5, 0, 5, 0.1, 5)
  a.press('Space')
  a.tick(10)
  a.release('Space')
  assert.equal(a.m.water, 'floating')
  assert.match(a.m.notice, /room/)
  a.ground.current = () => ({ x: 0, y: -5, z: 4.85 })
  a.press('KeyW')
  a.press('ShiftLeft')
  a.tick(30)
  assert(a.pos().z > 0.5 && a.pos().y < 2.8)
  assert.equal(a.m.water, 'submerged')
})

test('Wolf endurance lasts 80 seconds, recovers at 15/s and resumes sprint at 40 points', (t) => {
  const a = arena(t, 'wolf')
  a.press('KeyW')
  a.press('ShiftLeft')
  // Alternate direction to stay on the test floor for the full run.
  for (let i = 0; i < 16; i++) {
    a.input.yaw = i % 2 ? Math.PI : 0
    a.tick(299)
    assert(Math.abs(a.m.speed - 14) < 0.01)
    assert(!a.resources.exhausted)
    a.tick()
    assert(Math.abs(2 * a.resources.stamina - (200 - 12.5 * (i + 1))) < 1e-7)
  }
  assert(a.resources.exhausted)
  a.tick(120)
  assert.equal(a.resources.stamina, 0)
  assert(Math.abs(a.m.speed - 6) < 0.01)
  a.tick(60)
  assert(Math.abs(a.resources.stamina * 2 - 15) < 1e-7)
  a.tick(99)
  assert(a.resources.exhausted && a.m.speed < 6.01)
  a.tick(15)
  assert(!a.resources.exhausted && a.m.speed > 10)
})

test('Wolf endurance retains the shared percentage across form changes and reload', async (t) => {
  const { restoreResources } = await import('../src/game/resources/save.ts')
  const { wolfPoints, eaglePoints } = await import('../src/game/resources/model.ts')
  const a = arena(t, 'wolf')
  a.resources.stamina = 37.125
  for (const target of ['human', 'rabbit', 'eagle', 'wolf']) {
    assert.equal(a.shift.request(target), undefined)
    a.shift.step(1)
    a.world.step()
    a.shift.step(1.1)
    assert.equal(a.player.form, target)
    a.m.grounded = true
    const saved = JSON.stringify({ version: 1, ...a.resources })
    Object.assign(a.resources, restoreResources(saved).resources)
    assert.equal(a.resources.stamina, 37.125)
    assert.equal(wolfPoints(a.resources), 74.25)
    assert.equal(eaglePoints(a.resources), 92.8125)
  }
})

test('Wolf endurance applies hunger, hydration and thermal penalties to sprint and recovery', (t) => {
  for (const penalty of [{ satiety: 0 }, { hydration: 0 }, { heat: 1 }, { cold: 1 }]) {
    const a = arena(t, 'wolf')
    Object.assign(a.resources, penalty, { stamina: 50 })
    a.press('KeyW')
    a.press('ShiftLeft')
    a.tick(60)
    const left = a.resources.stamina * 2
    assert(left < 97.5)
    a.release('ShiftLeft')
    a.tick(39)
    assert.equal(a.resources.stamina * 2, left)
    a.tick(60)
    const gained = a.resources.stamina * 2 - left
    assert(gained > 0 && gained < 15)
  }
})
