import * as T from 'three'
import { inhabitants } from './inhabitants'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../../player/form'
import { registerRoofs } from '../../environment/shelter'
import { pose } from '../navigation/pose'
import { masonry } from './buildings'
import { roofs, type District } from './districts'
import type { Library } from './ecology'

export function districtScene(
  root: T.Group,
  library: Library,
  { rapier, world }: Physics,
  d: District,
) {
  const group = new T.Group()
  group.position.set(d.x, d.y, d.z)
  group.name = d.name
  root.add(group)
  const { finish, grain } = masonry()
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.27,
    roughness: 0.19,
    depthWrite: false,
  })
  const unregister = registerRoofs(roofs(d))
  const parts = d.parts.map(([id, x, z, yaw = 0]) => {
    const mesh = (library[id] as T.Mesh).clone()
    mesh.material = id.endsWith('Glass') ? glass : finish
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    mesh.visible = id !== 'StairSlope'
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  })
  const people = inhabitants(group, library, d)
  return {
    activate(handles: RapierCollider[]) {
      for (const mesh of parts) {
        if (mesh.name === 'Treads') continue
        const g = mesh.geometry
        handles.push(
          world.createCollider(
            rapier.ColliderDesc.trimesh(
              g.attributes.position.array as Float32Array,
              Uint32Array.from(g.index!.array),
            )
              .setTranslation(d.x + mesh.position.x, d.y, d.z + mesh.position.z)
              .setRotation(mesh.quaternion)
              .setCollisionGroups(0x00010001),
          ),
        )
      }
    },
    deactivate: people.clear,
    update(dt: number, ready: boolean) {
      const range = Math.hypot(pose.x - d.x, pose.y - d.y, pose.z - d.z)
      group.visible = range < 245
      for (const m of parts) m.castShadow = range < 72 && m.material !== glass
      people.update(dt, range, ready)
    },
    dispose() {
      people.clear()
      unregister()
      group.removeFromParent()
      finish.dispose()
      grain.dispose()
      glass.dispose()
    },
  }
}
