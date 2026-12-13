import { useEffect, useMemo, useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { SkinnedMesh, Box3, Vector3 } from 'three'
import { Animator } from './animation'
import type { CreatureDefinition } from './registry'

export function useCreature(definition: CreatureDefinition) {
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
    const animator = new Animator(root, asset.animations, definition)
    root.updateMatrixWorld(true)
    const dimensions = new Box3().setFromObject(root, true).getSize(new Vector3())
    // The folded pose is much smaller than the extended wings or a jump.
    for (const mesh of skins) {
      mesh.computeBoundingSphere()
      mesh.boundingSphere!.radius *= 3
    }
    return { root, skins, animator, stats: { triangles, vertices, bones, dimensions } }
  }, [asset, definition])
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
