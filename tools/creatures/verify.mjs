// Offline regression check against the same assets and state machine as the browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Vector3 } from 'three'
import { species } from '../../src/game/creatures/registry.ts'
import { Animator } from '../../src/game/creatures/animation.ts'

const v = new Vector3()
for (const def of Object.values(species)) {
  const bytes = readFileSync('public' + def.asset)
  const start = performance.now()
  const { scene, animations } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  const parseMs = performance.now() - start
  const a = new Animator(scene, animations, def)
  const b = new Animator(clone(scene), animations, def)
  const skins = []
  scene.traverse((obj) => {
    if (obj.isSkinnedMesh) skins.push(obj)
  })
  assert(skins.length > 0)
  assert.equal(a.actions.size, Object.keys(def.clips).length)
  let min = Infinity
  for (const [key, action] of a.actions) {
    const clip = action.getClip()
    assert(clip.duration > 0 && clip.validate())
    const done = []
    const onEnd = (k) => done.push(k)
    a.completed.add(onEnd)
    const sync = Boolean(def.stride[key] && def.stride[a.state])
    a.play(key, { force: true, restart: true, sync, fade: 0.1, next: null })
    a.update(0.05)
    const total = [...a.actions.values()].reduce(
      (sum, m) => sum + (m.isScheduled() ? m.getEffectiveWeight() : 0),
      0,
    )
    assert(Math.abs(total - 1) < 0.0001)
    if (def.protected.includes(key)) assert.equal(a.play('idle'), false)
    for (let sample = 0; sample <= 30; sample++) {
      a.update(clip.duration / 30)
      scene.updateMatrixWorld(true)
      for (const skin of skins) {
        for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
          skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld)
          assert(Number.isFinite(v.lengthSq()))
          min = Math.min(min, v.y)
        }
      }
    }
    assert.deepEqual(done, def.once.includes(key) ? [key] : [])
    a.completed.delete(onEnd)
    a.seek(0.35)
    const time = a.current.time
    a.update(0.01)
    assert(a.current.time > time, 'Scrubbed clip did not resume ' + key)
    assert.equal(b.state, 'idle')
    assert.equal(b.current.time, 0)
  }
  assert(min > -0.05, 'Unexpected floor penetration on ' + def.id)
  a.play('unknown', { force: true })
  assert.equal(a.state, 'idle')
  // During the planted interval the forward displacement should cancel root travel.
  if (def.id === 'human' || def.id === 'wolf') {
    const foot = scene.getObjectByName(def.id === 'human' ? 'BootL' : 'PawFrontL')
    const stride = def.stride.walk
    a.play('walk', { fade: 0 })
    const drift = []
    for (let i = 0; i <= 10; i++) {
      a.current.time = a.current.getClip().duration * i * 0.044
      a.update(0)
      drift.push(foot.getWorldPosition(v).z - i * 0.044 * stride)
    }
    const range = Math.max(...drift) - Math.min(...drift)
    console.log('Walk stance drift (m)', range.toFixed(4))
    assert(range < 0.02)
  }
  console.log(
    def.name,
    a.actions.size,
    'clips,',
    bytes.length,
    'bytes,',
    parseMs.toFixed(1),
    'ms parse, lowest sample',
    min.toFixed(3),
    'm',
  )
  a.dispose()
  b.dispose()
}
