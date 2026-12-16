import { registerRoofs } from '../../environment/shelter'
import { mineralGrain } from '../patina'
import * as T from 'three'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../../player/form'
import { useGame } from '../../../stores/game'
import { pose } from '../navigation/pose'
import { sedgeRoofs, houses, enabled, nearby, sitePrompt } from './settlement'
import type { Library } from './ecology'

export function masonry() {
  // Object-space grain stays attached to the moving lids and wheel.
  const grain = mineralGrain()
  const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 })
  finish.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain }
    shader.vertexShader =
      'varying vec3 cut;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n cut=position;',
      )
    shader.fragmentShader =
      'uniform sampler2D grain; varying vec3 cut;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec2 p=vec2(cut.x+.76*cut.z,cut.y+cut.z*.29);
    vec3 wear=texture2D(grain,p*.21).rgb-.5;
    float rings=texture2D(grain,p*vec2(.071,1.15)+wear.xy*.013).g;
    float timber=smoothstep(.05,.22,diffuseColor.r-diffuseColor.g);
    diffuseColor.rgb*=.96+dot(wear,vec3(.31,.24,.28))+timber*(rings-.5)*.53;
   `,
      )
  }

  return { grain, finish }
}

export function settlement(root: T.Group, library: Library, physics: Physics) {
  const { rapier, world } = physics
  const group = new T.Group()
  root.add(group)
  const { grain, finish } = masonry()
  const unregister = registerRoofs(sedgeRoofs())
  function add(id: string, x: number, y: number, z: number, yaw = 0) {
    const mesh = (library[id] as T.Mesh).clone()
    mesh.material = finish
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const structures = houses.map((h) => {
    const part = (id: string, u: number, y: number, v: number) =>
      add(
        id,
        h.x + u * Math.cos(h.yaw) + v * Math.sin(h.yaw),
        h.y + y,
        h.z + v * Math.cos(h.yaw) - u * Math.sin(h.yaw),
        h.yaw,
      )
    const shell = part(h.name, 0, 0, 0)
    const door = part('Slider', 0, 0, h.depth + 0.27)
    const chest = part('Coffer', 2, 0, 0.45)
    const lid = part('Cover', 2, 0.95, 0.03)
    const lever = h.name === 'Mill' ? part('Handle', 2.14, 1.07, 3) : null
    let slider: RapierCollider | undefined
    let open = +enabled(h, 'door')
    const move = () => {
      door.position.copy(shell.position)
      door.translateZ(h.depth + 0.27)
      door.translateX(open * 2.08)
      slider?.setTranslation({ x: door.position.x, y: h.y + 1.29, z: door.position.z })
    }
    move()
    lid.rotation.order = 'YXZ'
    lid.rotation.x = -1.42 * +enabled(h, 'chest')
    return {
      activate(handles: RapierCollider[]) {
        for (const mesh of [shell, chest]) {
          const g = mesh.geometry
          const desc = rapier.ColliderDesc.trimesh(
            g.attributes.position.array as Float32Array,
            Uint32Array.from(g.index!.array),
          )
            .setTranslation(mesh.position.x, h.y, mesh.position.z)
            .setRotation(mesh.quaternion)
            .setCollisionGroups(0x00010001)
          handles.push(world.createCollider(desc))
        }
        slider = world.createCollider(
          rapier.ColliderDesc.cuboid(0.97, 1.29, 0.094)
            .setRotation(door.quaternion)
            .setCollisionGroups(0x00010001),
        )
        handles.push(slider)
        move()
      },
      deactivate() {
        slider = undefined
      },
      update(dt: number) {
        const next = +enabled(h, 'door')
        if (open !== next) {
          open = T.MathUtils.damp(open, next, 10, dt)
          if (Math.abs(open - next) < 0.001) open = next
          move()
        }
        lid.rotation.x = T.MathUtils.damp(lid.rotation.x, -1.42 * +enabled(h, 'chest'), 9, dt)
        if (lever)
          lever.rotation.z = T.MathUtils.damp(
            lever.rotation.z,
            enabled(h, 'mill') ? -0.65 : 0.65,
            9,
            dt,
          )
      },
    }
  })
  const wheel = add('RaceWheel', 790, 6.28, 226)
  const runner = add('Runner', 787.8, 9.65, 231)
  add('Boardwalk', 800, 10, 222)
  let spin = 0
  return {
    activate(handles: RapierCollider[]) {
      for (const part of structures) part.activate(handles)
      handles.push(
        world.createCollider(
          rapier.ColliderDesc.cylinder(0.65, 2.6)
            .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
            .setTranslation(790, 6.28, 226)
            .setCollisionGroups(0x00010001),
        ),
      )
    },
    deactivate() {
      structures.forEach((s) => s.deactivate())
      sitePrompt()
    },
    update(dt: number, ready: boolean) {
      spin = T.MathUtils.damp(spin, enabled(houses[0], 'mill') ? 0.82 : 0, 1.8, dt)
      wheel.rotation.z += dt * spin
      runner.rotation.y += dt * spin * 2
      if (!ready || !dt) return
      for (const part of structures) part.update(dt)
      sitePrompt(useGame.getState().form === 'human' && pose.ready ? nearby(pose) : undefined)
    },
    dispose() {
      unregister()
      group.removeFromParent()
      finish.dispose()
      grain.dispose()
    },
  }
}
