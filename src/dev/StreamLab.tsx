import { useEffect, useMemo } from 'react'
import { Field } from '../game/world/stream/Field'
import { StreamPanel } from './StreamPanel'
import { Hud } from '../components/ui/Hud'
import { useGame } from '../stores/game'
import { Game } from '../game/core/Game'
import { targets } from '../game/world/plan/coordinates'
import { world } from '../game/world/plan/registry'
import { createSurface } from '../game/world/stream/runtime'

function testArea() {
  const query = new URLSearchParams(location.search)
  const param = (key: string, initial: number, min: number, max: number) => {
    const value = Number(query.get(key) ?? initial)
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : initial
  }
  const size = targets.chunk
  return createSurface(
    {
      size,
      seed: world.seed,
      limit: param('half', world.expansion[2], 256, world.bounds[2]),
      render: 2.4 * size,
      physics: 0.8 * size,
      simulation: 0.38 * size,
      lookahead: 2,
    },
    param('ceiling', 125, 55, 200),
  )
}

export function StreamLab() {
  const area = useMemo(testArea, [])
  useEffect(() => {
    useGame.getState().set({ guide: false })
  }, [])
  return (
    <>
      <div className="loading">Preparing terrain</div>
      <Game surface={area.surface}>
        <Field area={area} />
      </Game>
      <Hud navigation={false} title="Streaming range" />
      <StreamPanel />
    </>
  )
}
