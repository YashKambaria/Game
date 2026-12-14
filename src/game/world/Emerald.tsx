import { Suspense } from 'react'
import { Sparkles } from '@react-three/drei'
import { Game } from '../core/Game'
import { Wildlife } from '../creatures/Wildlife'
import { species } from '../creatures/registry'
import type { PlaySurface } from '../player/form'
import { Valley } from './Valley'
import { arch, ground, lake } from './terrain'
import { base } from './stone'
import { visit } from './discovery'
import { inDen } from './secrets'
import { pondRadius, riverX, riverY, riverWidth } from './region'

// Keep the authored mesh, collision and placement streams resident together.
const emerald: PlaySurface = {
  ground,
  visit,
  water(x, z) {
    if (z < -27 && Math.abs(x - riverX(z)) < riverWidth(z)) return riverY(z)
    return pondRadius(x, z) < 1.08 ? lake.y : -Infinity
  },
  restrict({ x, y, z }, id) {
    // A larger form could fit in the chamber but cannot get back through its only exit.
    if (y < 4.1 && z < 0.47 && inDen(x, z) && id !== 'rabbit') return 'burrow'
    if (pondRadius(x, z) < 1.15 && y < lake.y - species[id].centerHeight) return 'environment'
  },
}

export function Emerald() {
  return (
    <Game
      surface={emerald}
      wildlife={
        <Suspense fallback={null}>
          <Wildlife />
        </Suspense>
      }
    >
      <Valley />
      <Sparkles
        position={[arch.x, base + 2, arch.z]}
        scale={[4.1, 4.5, 3]}
        count={53}
        speed={0.32}
        size={4}
      />
    </Game>
  )
}
