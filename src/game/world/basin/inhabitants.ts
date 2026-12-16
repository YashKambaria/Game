import { contacts } from '../../quests/village.ts'
import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { pose } from '../navigation/pose.ts'
import type { Library } from './ecology.ts'
import type { District, Routine } from './districts.ts'

function resident(parent: T.Group, library: Library, r: Routine) {
  const contact = contacts.get(r.role)!
  const model = library[r.role]
  const actor = clone(model)
  actor.name = r.role
  actor.scale.setScalar(r.scale)
  actor.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh) {
      obj.castShadow = obj.receiveShadow = true
      obj.frustumCulled = false
    }
  })
  parent.add(actor)
  const mixer = new T.AnimationMixer(actor)
  const clips = Object.fromEntries(model.animations.map((c) => [c.name, mixer.clipAction(c)]))
  const [x, z] = r.start,
    dx = r.end[0] - x,
    dz = r.end[1] - z
  const length = Math.hypot(dx, dz)
  const yaw = Math.atan2(-dx, -dz)
  const speed = 1.34 * r.scale
  clips.Walk.timeScale = (speed * clips.Walk.getClip().duration) / (1.68 * r.scale)
  let current = clips[r.task].play(),
    elapsed = 0,
    acc = 0
  actor.position.set(x, r.floor, z)
  actor.rotation.y = r.yaw
  // Each resident has an exclusive, clear aisle and an assigned workstation.
  // Stand before leaving a seat, then turn back at the far end of the aisle.
  const dwell = r.task === 'Idle' ? 1.4 : r.task === 'Sit' ? 8 : 6
  const walk = length / speed
  return {
    update(dt: number, distance: number) {
      actor.visible = distance < 69
      if (!actor.visible || !dt) return
      acc += dt
      if (distance > 26 && acc < 0.1) return
      dt = acc
      acc = 0
      const t = elapsed,
        away = t - dwell - 0.65,
        back = away - walk - 2.6
      let u = 0,
        angle = r.yaw,
        clip: string = r.task
      if (t >= dwell) {
        clip = 'Idle'
        if (away < 0) angle = yaw
        else if (away < walk) {
          clip = 'Walk'
          u = away / walk
          angle = yaw
        } else if (back < 0) {
          u = 1
          angle = back < -0.61 ? yaw : yaw + Math.PI
        } else if (back < walk) {
          clip = 'Walk'
          u = 1 - back / walk
          angle = yaw + Math.PI
        }
      }
      const next = clips[clip]
      const close =
        Math.hypot(
          pose.x - parent.position.x - x - dx * u,
          pose.z - parent.position.z - z - dz * u,
        ) < 1.05 && Math.abs(pose.y - parent.position.y) < 2
      const action = close && clip === 'Walk' ? clips.Idle : next
      if (action !== current) {
        current.fadeOut(0.24)
        current = action.reset().fadeIn(0.24).play()
      }
      const diff = angle - actor.rotation.y
      actor.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 8))
      actor.position.set(x + dx * u, r.floor, z + dz * u)
      contact.point[0] = parent.position.x + actor.position.x
      contact.point[1] = parent.position.z + actor.position.z
      contact.live = true
      mixer.update(dt)
      if (!close || clip !== 'Walk') elapsed = (elapsed + dt) % (dwell + 2 * walk + 4.1)
    },
    dispose() {
      contact.live = false
      mixer.stopAllAction()
      mixer.uncacheRoot(actor)
      actor.traverse((obj) => {
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose()
      })
      actor.removeFromParent()
    },
  }
}

export function inhabitants(parent: T.Group, library: Library, d: District) {
  let locals: ReturnType<typeof resident>[] = []
  function clear() {
    for (const person of locals) person.dispose()
    locals = []
  }
  return {
    clear,
    update(dt: number, range: number, ready: boolean) {
      if (!ready || range > 82) {
        if (locals.length) clear()
        return
      }
      if (!locals.length && d.residents.length && range < 69)
        locals = d.residents.map((r) => resident(parent, library, r))
      for (const person of locals) person.update(dt, range)
    },
  }
}
