import { QuestScene } from '../quests/QuestScene'
import { testing } from '../core/mode.ts'
import { Forage } from '../resources/ForageField'
import { Beacons } from '../trials/Beacons'
import { createSurface } from './stream/runtime'
import { Field } from './stream/Field'
import { footprint } from './plan/frontiers'
import { targets } from './plan/coordinates'
import { world } from './plan/registry'
import { waterLevel } from './basin/field'
import { lazy, Suspense, useMemo } from 'react'
import { Sparkles } from '@react-three/drei'
import { Game } from '../core/Game'
import { Wildlife } from '../creatures/Wildlife'
import { species } from '../creatures/registry'
import { Valley } from './Valley'
import { arch, ground, lake } from './terrain'
import { base } from './stone'
import { visit } from './discovery'
import { inDen } from './secrets'
import { pondRadius, riverX, riverY, riverWidth } from './region'

const Panel = testing
  ? lazy(() => import('../../dev/StreamPanel').then((m) => ({ default: m.StreamPanel })))
  : null

// Keep the authored mesh, collision and placement streams resident together.
function valleyArea() {
  const size = targets.chunk
  const area = createSurface(
    {
      size,
      basin: true,
      seed: world.seed,
      limit: Math.max(...footprint.map(Math.abs)) + 3,
      render: 3 * size,
      physics: 0.8 * size,
      simulation: 0.42 * size,
      lookahead: 2,
    },
    205,
  )
  area.surface = {
    ...area.surface,
    sources: new Map(),
    ground,
    visit,
    water(x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) > 68) return waterLevel(x, z)
      if (z >= -55 && z < -27 && Math.abs(x - riverX(z)) < riverWidth(z)) return riverY(z)
      return pondRadius(x, z) < 1.08 ? lake.y : -Infinity
    },
    restrict({ x, y, z }, id) {
      // A larger form could fit in the chamber but cannot get back through its only exit.
      if (y < 4.1 && z < 0.47 && inDen(x, z) && id !== 'rabbit') return 'burrow'
      if (y < waterLevel(x, z) - species[id].centerHeight) return 'environment'
      if (pondRadius(x, z) < 1.15 && y < lake.y - species[id].centerHeight) return 'environment'
    },
  }

  return area
}
export function Emerald() {
  const area = useMemo(valleyArea, [])
  return (
    <>
      <Game
        surface={area.surface}
        wildlife={
          <Suspense fallback={null}>
            <Wildlife area={area} />
            <QuestScene />
          </Suspense>
        }
      >
        <Beacons />
        <Valley terrainHandles={area.terrainHandles} />
        <Field area={area} />
        <Forage area={area} />
        <Sparkles
          position={[arch.x, base + 2, arch.z]}
          scale={[4.1, 4.5, 3]}
          count={53}
          speed={0.32}
          size={4}
        />
      </Game>
      {Panel && (
        <Suspense fallback={null}>
          <Panel />
        </Suspense>
      )}
    </>
  )
}
