import { useEffect, useMemo, useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { SkinnedMesh, Box3, Vector3, type AnimationClip } from 'three'
import { Animator } from './animation'
import type { CreatureDefinition } from './registry'

// Studio clips include showcase elevation. In play the motor supplies that displacement.
// Clone only the affected clips, preserving local recoil and wing motion.
function physicalClips(clips: AnimationClip[], def: CreatureDefinition, rest: number) {
  return clips.map((clip) => {
    const fly =
      def.category === 'flying' &&
      ['Takeoff', 'Flap', 'Glide', 'BankLeft', 'BankRight', 'Dive', 'Land'].includes(clip.name)
    if (!fly && !['HighJump', 'Jump'].includes(clip.name)) return clip
    const copy = clip.clone()
    // The authored banks are viewed head-on in the studio. Mirror roll for chase view.
    if (clip.name.startsWith('Bank'))
      for (const q of copy.tracks) {
        if (q.name === 'Body.quaternion' || q.name === 'Head.quaternion') {
          for (let i = 1; i < q.values.length; i += 4) {
            q.values[i] *= -1
            q.values[i + 1] *= -1
          }
        }
      }
    const track = copy.tracks.find((t) => t.name === 'Body.position')
    if (track)
      for (let i = 1; i < track.values.length; i += 3)
        track.values[i] = Math.min(track.values[i], rest + (fly ? 0.035 : 0.01))
    return copy
  })
}

export function useCreature(definition: CreatureDefinition, physical = false) {
  const asset = useGLTF(definition.asset, false, false)
  const instance = useMemo(() => {
    const root = clone(asset.scene)
    root.scale.setScalar(definition.scale)
    const skins: SkinnedMesh[] = []
    let triangles = 0,
      vertices = 0,
      bones = 0
    root.traverse((obj) => {
      if (!(obj instanceof SkinnedMesh)) return
      obj.castShadow = obj.receiveShadow = true
      const geometry = obj.geometry
      vertices += geometry.attributes.position.count
      triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3
      bones += obj.skeleton.bones.length
      skins.push(obj)
    })
    const clips = physical
      ? physicalClips(asset.animations, definition, root.getObjectByName('Body')?.position.y ?? 0)
      : asset.animations
    const animator = new Animator(root, clips, definition)
    root.updateMatrixWorld(true)
    const dimensions = new Box3().setFromObject(root, true).getSize(new Vector3())
    // The folded pose is much smaller than the extended wings or a jump.
    for (const mesh of skins) {
      mesh.computeBoundingSphere()
      mesh.boundingSphere!.radius *= 3
    }
    return { root, skins, animator, stats: { triangles, vertices, bones, dimensions } }
  }, [asset, definition, physical])
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    // Allocate bone textures before the first shift or wildlife visibility change.
    for (const { skeleton } of instance.skins) {
      if (!skeleton.boneTexture) skeleton.computeBoneTexture()
      gl.initTexture(skeleton.boneTexture!)
    }
  }, [gl, instance])
  useEffect(
    () => () => {
      instance.animator.dispose()
      instance.skins.forEach((mesh) => mesh.skeleton.dispose())
    },
    [instance],
  )
  return instance
}
