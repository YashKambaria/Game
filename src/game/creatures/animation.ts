import {
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from 'three'
import type { CreatureDefinition } from './registry'
type Options = {
  fade?: number
  force?: boolean
  restart?: boolean
  sync?: boolean
  next?: string | null
}

// One mixer per skeleton. Retain the current weights on interruption so a
// second request can fade from an already blended pose without a bind-pose flash.
export class Animator {
  readonly mixer: AnimationMixer
  readonly actions = new Map<string, AnimationAction>()
  readonly completed = new Set<(key: string) => void>()
  state = ''
  speed = 1
  paused = false
  private from = new Map<AnimationAction, number>()
  private fade = 0
  private elapsed = 0
  private next: string | null = 'idle'
  private finished = false
  private readonly contacts: Object3D[]
  private readonly point = new Vector3()
  private readonly root: Object3D
  private readonly baseY: number
  readonly definition: CreatureDefinition
  constructor(root: Object3D, clips: AnimationClip[], definition: CreatureDefinition) {
    this.definition = definition
    this.root = root
    this.baseY = root.position.y
    this.contacts = (definition.contacts?.joints ?? []).map((name) => {
      const joint = root.getObjectByName(name)
      if (!joint) throw new Error('Missing contact joint ' + name)
      return joint
    })
    this.mixer = new AnimationMixer(root)
    const byName = new Map(clips.map((c) => [c.name, c]))
    for (const [key, name] of Object.entries(definition.clips)) {
      const clip = byName.get(name)
      if (clip) this.actions.set(key, this.mixer.clipAction(clip))
    }
    if (!this.actions.has('idle')) throw new Error('Missing Idle clip for ' + definition.id)
    this.mixer.addEventListener('finished', this.finish)
    this.play('idle', { fade: 0 })
    this.update(0)
  }
  get current() {
    return this.actions.get(this.state)!
  }
  private finish = ({ action }: { action: AnimationAction }) => {
    if (action === this.current) this.finished = true
  }
  play(request: string, options: Options = {}) {
    const key = this.actions.has(request) ? request : 'idle'
    if (key === this.state && !options.restart) return true
    if (!options.force && this.definition.protected.includes(this.state) && this.current.isRunning())
      return false
    const action = this.actions.get(key)!
    const prior = this.current
    const phase = options.sync && prior ? prior.time / prior.getClip().duration : 0
    this.from.clear()
    for (const active of this.actions.values()) {
      if (active.isScheduled()) this.from.set(active, active.getEffectiveWeight())
    }
    const once = this.definition.once.includes(key)
    this.state = key
    this.next = options.next === undefined ? 'idle' : options.next
    this.finished = false
    this.fade = Math.max(0, options.fade ?? 0.18)
    if (once) this.fade = Math.min(this.fade, (1 - phase) * action.getClip().duration)
    this.elapsed = 0
    action.reset().setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity)
    action.clampWhenFinished = once
    action.time = phase * action.getClip().duration
    action
      .setEffectiveTimeScale(1)
      .setEffectiveWeight(this.from.get(action) ?? 0)
      .play()
    if (!this.from.has(action)) this.from.set(action, 0)
    this.blend()
    return true
  }
  // A scrub samples just the requested action, even mid-fade or after LoopOnce clamps.
  seek(fraction: number) {
    const action = this.current
    const t = Math.min(1, Math.max(0, fraction))
    this.elapsed = this.fade
    this.blend()
    this.finished = false
    action.paused = t === 1
    action.time = t * action.getClip().duration
    this.mixer.update(0)
    this.alignFeet()
  }
  // Blending two bent leg poses can extend the limb below either source pose.
  // Work in model space so camera transforms, slopes and jumps stay independent.
  private alignFeet() {
    const contacts = this.definition.contacts
    if (!contacts) return
    let lift = 0
    for (const joint of this.contacts) {
      const point = this.point.copy(joint.position)
      for (let p = joint.parent; p && p !== this.root; p = p.parent)
        point.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
      lift = Math.max(lift, contacts.height - point.y)
    }
    this.root.position.y = this.baseY + this.root.scale.y * lift
  }
  private blend() {
    if (!this.from.size) return
    const t = this.fade ? Math.min(1, this.elapsed / this.fade) : 1
    const f = t * t * (3 - 2 * t)
    for (const [action, w] of this.from) {
      action.setEffectiveWeight(w * (1 - f) + (action === this.current ? f : 0))
      if (t === 1 && action !== this.current) action.stop()
    }
    if (t === 1) this.from.clear()
  }
  matchSpeed(metresPerSecond: number) {
    const stride = this.definition.stride[this.state]
    if (stride)
      this.current.setEffectiveTimeScale((metresPerSecond * this.current.getClip().duration) / stride)
  }
  update(dt: number) {
    if (this.paused) return
    const step = dt * this.speed
    this.elapsed += step
    this.blend()
    this.mixer.update(step)
    this.alignFeet()
    if (this.finished) {
      this.finished = false
      const state = this.state
      this.completed.forEach((fn) => fn(state))
      if (this.state === state && this.next) this.play(this.next)
    }
  }
  dispose() {
    this.mixer.removeEventListener('finished', this.finish)
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mixer.getRoot() as Object3D)
    this.actions.clear()
    this.completed.clear()
    this.from.clear()
  }
}
