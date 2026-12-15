import { test } from 'node:test'
import assert from 'node:assert/strict'
import rapier from '@dimforge/rapier3d-compat'
import { species } from '../src/game/creatures/registry.ts'
import { ShiftEngine, forms, rules } from '../src/game/transformations/engine.ts'
import { placement, installShape, skin } from '../src/game/transformations/clearance.ts'
await rapier.init()

// Exercise real Rapier queries, the live shape and the same commit callback as the game.
function setup(t) {
  const world = new rapier.World({ x: 0, y: -21.5, z: 0 })
  t.after(() => world.free())
  const physics = { world, rapier }
  world.createCollider(rapier.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, -1, 0))
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, skin, 0),
  )
  const c = world.createCollider(
    rapier.ColliderDesc.capsule(...species.human.collider.args).setTranslation(
      0,
      species.human.centerHeight,
      0,
    ),
    body,
  )
  world.step()
  const player = {
    form: 'human',
    energy: 100,
    level: 1,
    hp: 37,
    stamina: 23,
    xp: 56,
    unlocked: ['human'],
    unlockAll: true,
    discoveredCreatures: [],
    trials: [],
    seen: { clearing: 10 },
  }
  const events = []
  const flags = { ground: true, blocked: false, fail: false }
  let plan
  const engine = new ShiftEngine({
    read: () => player,
    grounded: () => flags.ground,
    restriction: () => (flags.blocked ? 'environment' : undefined),
    fits(id) {
      plan = placement(physics, body, species[id])
      return !!plan
    },
    install(change) {
      installShape(body, c, plan, () => {
        if (flags.fail) throw Error('rig preparation failed')
        Object.assign(player, change)
      })
    },
    cue: (event) => events.push(event),
  })
  function tick(frames = 54) {
    for (let i = 0; i < frames; i++) {
      engine.step(1 / 60)
      world.step()
    }
  }
  function change(target) {
    assert.equal(engine.request(target), undefined)
    tick()
    assert.equal(engine.phase, 'stable')
    assert.equal(player.form, target)
    assert.equal(engine.cooldown, rules.cooldown)
    tick(60)
  }
  function ceiling() {
    world.createCollider(rapier.ColliderDesc.cuboid(2, 0.1, 2).setTranslation(0, 0.94, 0))
    world.step()
  }
  return { body, c, player, events, flags, engine, tick, change, ceiling, physics }
}
test('registry uses grounded clips and initial costs and levels', () => {
  assert.deepEqual(
    forms.map((k) => [k, species[k].level, species[k].energy.activation]),
    [
      ['human', 1, 0],
      ['rabbit', 2, 5],
      ['wolf', 5, 10],
      ['eagle', 10, 20],
    ],
  )
  for (const def of Object.values(species)) {
    assert.ok(def.clips.idle)
    for (const [, k] of def.ground.gaits) assert.ok(def.clips[k] && def.stride[k] > 0)
  }
})
for (const from of forms)
  for (const to of forms)
    if (from !== to) {
      test(from + ' to ' + to + ' preserves identity, body, support and collider handle', (t) => {
        const { player, body, c, change, physics } = setup(t)
        const handle = c.handle
        if (from !== 'human') change(from)
        const before = structuredClone(player)
        change(to)
        assert.deepEqual(player, {
          ...before,
          form: to,
          energy: before.energy - species[to].energy.activation,
        })
        assert.equal(body.numColliders(), 1)
        assert.equal(body.collider(0).handle, handle)
        assert.equal(physics.world.colliders.len(), 2)
        assert(Math.abs(c.translationWrtParent().y - species[to].centerHeight) < 1e-5)
        assert(Math.abs(body.translation().y - skin) < 0.001)
        assert(Math.abs(c.radius() - species[to].collider.args.at(-1)) < 1e-5)
        assert.equal(
          c.shapeType(),
          species[to].collider.shape === 'ball' ? rapier.ShapeType.Ball : rapier.ShapeType.Capsule,
        )
        const motor = physics.world.createCharacterController(skin)
        motor.computeColliderMovement(c, { x: 0, y: -0.008, z: -species[to].speed / 60 })
        assert(motor.computedGrounded() && motor.computedMovement().z < 0)
        physics.world.removeCharacterController(motor)
      })
    }
test('invalid, locked, active, airborne, restricted and low energy requests leave the player untouched', (t) => {
  const { engine, flags, player } = setup(t)
  player.unlockAll = false
  for (const id of ['__proto__', 'griffin', 'constructor'])
    assert.equal(engine.request(id), 'invalid')
  assert.equal(engine.request('human'), 'active')
  assert.equal(engine.request('rabbit'), 'locked')
  player.level = 5
  assert.equal(engine.request('rabbit'), 'locked')
  player.unlocked.push('rabbit')
  assert.equal(engine.request('rabbit'), 'locked')
  player.trials.push('rabbit')
  flags.ground = false
  assert.equal(engine.request('rabbit'), 'air')
  flags.ground = true
  flags.blocked = true
  assert.equal(engine.request('rabbit'), 'environment')
  flags.blocked = false
  assert.equal(player.energy, 100)
  player.energy = 4
  assert.equal(engine.request('rabbit'), 'energy')
  assert.equal(engine.phase, 'stable')
  assert.equal(player.energy, 4)
  assert.equal(player.form, 'human')
})
test('only one commit under spam, timed debit, full cooldown, free return at zero energy', (t) => {
  const { player, engine, tick, events, change } = setup(t)
  player.energy = 5
  engine.request('rabbit')
  tick(26)
  assert.equal(player.energy, 5)
  for (let i = 0; i < 50; i++) assert.equal(engine.request('wolf'), 'busy')
  tick(1)
  assert.equal(player.energy, 0)
  assert.equal(engine.request('human'), 'busy')
  tick(27)
  assert.deepEqual(events, ['start', 'success'])
  tick(59)
  assert.equal(engine.request('human'), 'cooldown')
  tick(1)
  change('human')
  assert.equal(player.energy, 0)
})
test('low ceiling accepts a rabbit and prevents growth', (t) => {
  const { change, ceiling, engine, player, physics, body } = setup(t)
  change('rabbit')
  ceiling()
  assert(placement(physics, body, species.rabbit))
  assert.equal(engine.request('human'), 'space')
  assert.equal(engine.request('wolf'), 'space')
  assert.equal(player.energy, 95)
})
test('clearance is revalidated even after an accepted request', (t) => {
  const { change, ceiling, engine, player, tick, events } = setup(t)
  change('rabbit')
  engine.request('wolf')
  ceiling()
  tick()
  assert.equal(events.at(-1), 'space')
  assert.equal(player.energy, 95)
  assert.equal(player.form, 'rabbit')
  assert.equal(engine.cooldown, 0)
})
test('failed rig preparation restores previous shape, origin and energy', (t) => {
  const { flags, c, body, player, engine, tick, events, change } = setup(t)
  change('rabbit')
  const before = structuredClone(player),
    pos = body.translation(),
    offset = c.translationWrtParent(),
    radius = c.radius()
  flags.fail = true
  engine.request('eagle')
  tick(28)
  assert.equal(engine.phase, 'failed')
  tick(26)
  assert.equal(events.at(-1), 'failed')
  assert.deepEqual(player, before)
  assert.deepEqual(body.translation(), pos)
  assert.deepEqual(c.translationWrtParent(), offset)
  assert.equal(c.radius(), radius)
  assert.equal(engine.cooldown, 0)
  flags.fail = false
  change('wolf')
})

test('wheel has a safe dead zone and clockwise sectors from north', async () => {
  const { direction } = await import('../src/game/transformations/wheel.ts')
  assert.equal(direction(3, 8), -1)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    assert.equal(direction(50 * Math.sin(a), -50 * Math.cos(a)), i)
  }
})

test('collection persists swaps, clearing and hints without borrowing trial or preview access', async () => {
  const { preferences, assign } = await import('../src/game/transformations/wheel.ts')
  const { slots } = preferences()
  const player = { level: 10, trials: [], unlocked: ['human'], form: 'wolf', unlockAll: true }
  assert.equal(assign(slots, 1, 'wolf', player), slots)
  const earned = { ...player, trials: ['wolf'], unlocked: ['human', 'wolf'] }
  const swapped = assign(slots, 0, 'wolf', earned)
  assert.equal(swapped[0], 'wolf')
  assert.equal(swapped[4], 'human')
  const cleared = assign(swapped, 0, 'wolf', earned)
  assert.equal(cleared[0], null)
  const saved = { slots: cleared, hints: false, portrait: 'wolf' }
  assert.deepEqual(preferences(JSON.stringify({ version: 1, ...saved })), saved)
  for (const data of [
    null,
    '{',
    '{"version":2}',
    JSON.stringify({ version: 1, slots: Array(8).fill('wolf') }),
    JSON.stringify({ version: 1, slots: ['bad', ...slots.slice(1)] }),
  ])
    assert.deepEqual(preferences(data), preferences())
})
