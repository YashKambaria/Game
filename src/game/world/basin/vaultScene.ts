import { search } from '../../../stores/adventures'
import * as T from 'three'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../../player/form'
import { registerRoofs } from '../../environment/shelter'
import { liveVaults, useVault } from '../../../stores/vaults'
import { briar, camp, tower, deck, type Vault } from './vaults'
import { masonry } from './buildings'
import type { Library } from './ecology'

export function vaultScene(
  parent: T.Group,
  library: Library,
  { world, rapier }: Physics,
  v: Vault,
) {
  const group = new T.Group()
  parent.add(group)
  const { grain, finish } = masonry()
  const y = v.y + (v === tower ? deck : 0)
  const solids: T.Mesh[] = []
  function add(name: string, x = 0, h = 0, z = 0, solid = false) {
    const mesh = (library[name] as T.Mesh).clone()
    mesh.material = finish
    mesh.position.set(v.x + x, y + h, v.z + z)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    if (solid) solids.push(mesh)
    return mesh
  }
  add(v === briar ? 'BriarVault' : v === camp ? 'LostCaravan' : 'CloudBastion', 0, 0, 0, true)
  if (v === briar) add('BriarFerns')
  if (v === camp) add('CaravanTrack')
  const chestZ = v === briar ? -10 : -4,
    base = v === briar ? -3 : 0.05
  if (v !== camp) add('Coffer', 0, base, chestZ, true)
  const lid = v !== camp ? add('TreasureLid', 0, base + 0.95, chestZ - 0.42) : null
  const log = v === tower ? add('SummitLog', 1.48, 0.06, 2) : null
  const gate = v === tower ? add('Portcullis', 0, 0, -2.7) : null
  const handle = v === tower ? add('Handle', -2, 1, 0.4) : null
  const parcel = v === camp ? add('FieldParcel', 0, 0, -9.6) : null
  const leaves = v === camp ? add('LeafDrift', 0, 0, -9.45) : null
  if (v === briar)
    for (const z of [3, -3, -9]) {
      const light = new T.PointLight(0xffa138, 12, 5)
      light.position.set(v.x + 0.75, y + (z === 3 ? 0.35 : -1.68), v.z + z)
      group.add(light)
    }
  const unregister = registerRoofs(
    v === camp
      ? [-1, 1].map((s) => ({
          x: v.x + s * 5,
          z: v.z + s * 2,
          peak: y + 3.3,
          halfX: 2.45,
          halfZ: 3,
          pitchX: 1.3,
        }))
      : [
          {
            x: v.x,
            z: v.z + (v === briar ? -2.5 : 0),
            peak: y + (v === tower ? 12 : 1.96),
            halfX: v === tower ? 6 : 3.5,
            halfZ: v === tower ? 5 : 9.5,
            pitchX: v === tower ? 0.71 : 0,
          },
        ],
  )
  let barrier: RapierCollider | undefined
  function update(dt: number) {
    const stage = useVault.getState().stages[v.id] ?? 'start'
    if (log) log.visible = search.step !== 'complete'
    if (lid)
      lid.rotation.x = T.MathUtils.damp(lid.rotation.x, stage === 'complete' ? -1.42 : 0, 6, dt)
    if (parcel && leaves) {
      leaves.visible = stage !== 'carrying' && stage !== 'complete'
      parcel.visible = stage !== 'carrying'
      parcel.position.set(
        v.x + (stage === 'complete' ? -2 : 0),
        y + (stage === 'complete' ? 1.1 : 0),
        v.z + (stage === 'complete' ? 8.3 : -9.6),
      )
    }
    if (gate && handle) {
      const height = T.MathUtils.damp(
        gate.position.y - y,
        stage === 'raised' || stage === 'complete' ? 3.3 : 0,
        5,
        dt,
      )
      gate.position.y = y + height
      handle.rotation.x = height * 0.55 - 0.75
      if (barrier && Math.abs(barrier.translation().y - (y + height + 1.61)) > 0.001)
        barrier.setTranslation({ x: v.x, y: y + height + 1.61, z: v.z - 2.7 })
    }
  }
  update(10)
  return {
    activate(handles: RapierCollider[]) {
      for (const mesh of solids) {
        const g = mesh.geometry
        handles.push(
          world.createCollider(
            rapier.ColliderDesc.trimesh(
              g.attributes.position.array as Float32Array,
              Uint32Array.from(g.index!.array),
            )
              .setTranslation(...mesh.position.toArray())
              .setCollisionGroups(0x00010001),
          ),
        )
      }
      if (gate) {
        barrier = world.createCollider(
          rapier.ColliderDesc.cuboid(1, 1.61, 0.09)
            .setTranslation(v.x, gate.position.y + 1.61, v.z - 2.7)
            .setCollisionGroups(0x00010001),
        )
        handles.push(barrier)
      }
      liveVaults.add(v)
    },
    deactivate() {
      barrier = undefined
      liveVaults.delete(v)
    },
    update,
    dispose() {
      liveVaults.delete(v)
      unregister()
      group.removeFromParent()
      grain.dispose()
      finish.dispose()
    },
  }
}
