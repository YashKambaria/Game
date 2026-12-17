import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../player/form'
import type { Library } from '../world/basin/ecology'
import { masonry } from '../world/basin/buildings'
import { registerRoofs } from '../environment/shelter'
import { pose } from '../world/navigation/pose'
import { liveRoutes, mechanism, record } from '../../stores/adventures'
import { clueSide, temple, phase, reached, type Route } from './routes'

function explorer(group: T.Group, library: Library) {
  const actor = clone(library.explorer)
  group.add(actor)
  const mixer = new T.AnimationMixer(actor)
  const play = (name: string) =>
    mixer.clipAction(library.explorer.animations.find((c) => c.name === name)!)
  const idle = play('Idle'),
    walk = play('Walk')
  let current = idle.play(),
    last = 0
  return {
    update(dt: number, d: number) {
      const next = d > last && d - last < 0.2 ? walk : idle
      if (current !== next) {
        current.fadeOut(0.14)
        current = next.reset().fadeIn(0.14).play()
      }
      // Funnel through the open gate, then fall in on the player's left.
      const through = T.MathUtils.smoothstep(d, 6, 9)
      actor.position.set(1.16 - Math.min(d / 2, 1) * 0.9 - through * 1.29, 0, d + 0.35)
      actor.rotation.y = Math.PI
      walk.timeScale = walk.getClip().duration / 1.68
      mixer.update(dt)
      last = d
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(actor)
      actor.traverse((o) => {
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
      })
    },
  }
}
export function adventureScene(
  parent: T.Group,
  library: Library,
  { world, rapier }: Physics,
  r: Route,
) {
  const group = new T.Group(),
    { finish, grain } = masonry()
  group.position.set(r.x, r.y, r.z)
  parent.add(group)
  const p = record(r),
    ruin = r === temple
  const solid: T.Mesh[] = []
  function add(name: string, x: number, z: number, y = 0, collide = true) {
    const part = (library[name] as T.Mesh).clone()
    part.material = finish
    part.position.set(x, y, z)
    part.castShadow = part.receiveShadow = true
    group.add(part)
    if (collide) solid.push(part)
    return part
  }
  const after = (s: string) => reached(r, p, s)
  const wagon = ruin ? 40 : 32
  add('Wagon', 2.1, wagon)
  add('Scarf', 1.28, wagon, 1.28, false)
  add('Freight', -4.6, wagon - 1)
  add('Seat', -3, wagon + 3)
  const side = clueSide(r)
  add('Freight', side, 22)
  add('FieldParcel', side, 24)
  if (ruin) add('Scarf', side, 24, 0.52, false)
  else add('Handle', side, 24, 0.46, false)

  const unregister = registerRoofs(
    ruin
      ? [{ x: r.x, z: r.z, peak: r.y + 4.7, halfX: 5.4, halfZ: 4 }]
      : [{ x: r.x, z: r.z + 8, peak: r.y + 0.92, halfX: 1.16, halfZ: 2.6 }],
  )
  const mira = ruin ? explorer(group, library) : null
  let moving: T.Mesh, collider: RapierCollider | undefined, animate: (dt: number) => void
  if (ruin) {
    add('Solarium', 0, 0)
    add('TempleCollapse', 0, 0)
    add('Bastion', -12, 1)
    add('FieldAid', 1.85, 21)
    add('Scarf', 3.8, 22, 1.12, false)
    add('Freight', 3.8, 22)
    const lever = add('Handle', -1.56, 1, 0.24, false)
    add('FieldParcel', -1.56, 1)
    moving = add('FloodDoor', 0, 3.69, 0.65, false)
    animate = (dt) => {
      const y = T.MathUtils.damp(moving.position.y, after('guard') ? 3.14 : 0.65, 5, dt)
      moving.position.y = y
      lever.rotation.x = 0.96 - y * 0.65
      mira!.update(dt, p.walk)
    }
  } else {
    for (const side of [-1, 1]) {
      add('SurveySignal', side * 4, 35)
      add('SurveySignal', side * 4, -24)
      add('Freight', side * 6, 15)
    }
    add('TrailMap', -5, 30)
    add('BrokenSled', 0, 0)
    const key = add('BrassKey', -0.3, 8, 0, false)
    add('Coffer', -1.6, 13)
    const lid = add('TreasureLid', -1.6, 12.58, 0.95, false)
    const gear = add('CrankWheel', 1.4, 13, 0.36, false)
    add('FieldParcel', 1.4, 13)
    add('Coffer', -1.66, -2)
    moving = add('RidgeSpan', 0, -4, 0.05, false)
    moving.rotation.x = 1.49
    animate = (dt) => {
      const open = after('cross')
      key.visible = !after('storage')
      lid.rotation.x = T.MathUtils.damp(lid.rotation.x, after('repair') ? -1.42 : 0, 6, dt)
      if (after('wind')) gear.position.set(-1.66, 1.14, -1.54)
      else if (after('key')) gear.position.set(-1.6, 1.14, 13)
      gear.rotation.z = phase(r, p) === 'wind' ? (mechanism.angle - 0.17) * 2 * Math.PI : 0
      moving.rotation.x = T.MathUtils.damp(
        moving.rotation.x,
        open ? 0 : 1.49 - p.teeth * 0.32,
        3,
        dt,
      )
    }
  }
  animate(20)
  const translate = (o: T.Mesh) => ({
    x: r.x + o.position.x,
    y: r.y + o.position.y,
    z: r.z + o.position.z,
  })
  return {
    activate(handles: RapierCollider[]) {
      for (const o of [...solid, moving]) {
        const g = o.geometry,
          at = translate(o)
        const body = world.createCollider(
          rapier.ColliderDesc.trimesh(
            g.attributes.position.array as Float32Array,
            Uint32Array.from(g.index!.array),
          )
            .setTranslation(at.x, at.y, at.z)
            .setRotation(o.quaternion)
            .setCollisionGroups(0x00010001),
        )
        if (o === moving) collider = body
        handles.push(body)
      }
      liveRoutes.add(r)
    },
    deactivate() {
      collider = undefined
      liveRoutes.delete(r)
    },
    update(dt: number) {
      group.visible = Math.hypot(pose.x - r.x, pose.z - r.z) < 274
      if (!group.visible || !dt) return
      const before = ruin ? moving.position.y : moving.rotation.x
      animate(dt)
      if (collider) {
        if (ruin && before !== moving.position.y) collider.setTranslation(translate(moving))
        if (!ruin && before !== moving.rotation.x) collider.setRotation(moving.quaternion)
      }
    },
    dispose() {
      liveRoutes.delete(r)
      mira?.dispose()
      unregister()
      finish.dispose()
      grain.dispose()
      group.removeFromParent()
    },
  }
}
