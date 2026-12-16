import { testing } from '../core/mode.ts'
import { campAt, camps, type Clear, type Position, type Camp } from './forage'
import { interact, prompt, type Action } from './interactions'
import type { PlaySurface } from '../player/form'
import { species } from '../creatures/registry'
import { climate } from '../environment/climate'
import { adapt, conditions, simulation } from './exposure'
import { readout } from './readout'
import { useGame } from '../../stores/game'
import { useTrial } from '../../stores/trials'
import { fire } from '../world/region'
import { notify, type Motion } from '../player/form'
import { consume, fullVitals } from './model'
import { breathe } from './oxygen'
import { maximum, survival } from './config'
import { saveResources } from './save'
import { STEP } from '../../config/game'

export function resourceSession(
  surface: PlaySurface,
  clear: Clear,
  safe: (camp: Camp) => boolean,
  respawn: (camp: Camp) => boolean,
) {
  let waiting = 0
  let elapsed = 0,
    sample = 0
  let site: ReturnType<typeof conditions> | undefined
  const flush = () => {
    elapsed = 0
    if (useTrial.getState().phase !== 'running') saveResources(useGame.getState())
  }
  const unsubscribe = useGame.subscribe((next, prev) => {
    if (next.total !== prev.total || (next.paused && !prev.paused)) flush()
  })
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', flush)
  return {
    flush,
    revive(m: Motion) {
      const player = useGame.getState()
      if (player.resources.hp > 0 || useTrial.getState().phase === 'running') return false
      const destination = camps.find((c) => c.id === player.supplies.checkpoint) ?? camps[0]
      const { x, z } = destination.spawn
      waiting += STEP
      if (waiting < 6 && surface.canStep && !surface.canStep(x, z)) return true
      let camp = destination
      if (waiting >= 6 || !respawn(camp)) {
        camp = camps[0]
        respawn(camp)
        player.supplies.checkpoint = camp.id
      }
      waiting = 0
      Object.assign(player.resources, fullVitals())
      notify(m, 'You fell · Recovered at ' + camp.name)
      flush()
      return true
    },
    dispose() {
      flush()
      unsubscribe()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', flush)
    },
    tick(m: Motion, pos: Position, airway: Position, action: Action, stable: boolean) {
      if (useTrial.getState().phase === 'running') {
        prompt()
        if (site) {
          site = undefined
          const alert = document.getElementById('thermal-warning')
          if (alert) alert.textContent = ''
          const panel = document.getElementById('climate-stats')
          if (panel) panel.hidden = true
        }
        return
      }
      const player = useGame.getState(),
        v = player.resources
      const submerged = breathe(v, species[player.form].breathing, airway, surface, STEP)
      // The animated airway decides the HUD state even when the current pitches the body.
      if (m.water !== 'dry' && m.water !== 'wading')
        m.water = submerged ? 'submerged' : m.paddling ? 'swimming' : 'floating'
      const distance = Math.hypot(pos.x - fire.x, pos.z - fire.z)
      const burning = m.grounded && distance < survival.fireRadius
      const camp = m.grounded && !burning && campAt(pos, surface)
      m.camp = !!camp
      if (action === 'rest' && stable && v.hp > 0) {
        if (camp && m.speed < 0.2 && safe(camp)) {
          player.supplies.checkpoint = camp.id
          Object.assign(v, fullVitals())
          notify(m, 'Rested at ' + camp.name + ' · Resources full · Checkpoint set')
          flush()
          return
        }
        notify(m, 'Stand still by a safe camp to rest')
      }
      if (!stable || burning || v.hp <= 0) prompt()
      else if (action || sample <= STEP) interact(surface, clear, m, pos, action, flush)
      sample -= STEP
      if (!site || sample <= 0) {
        site = conditions(
          pos,
          climate,
          m.altitude,
          testing ? simulation.profile : 'local',
        )
        sample = 0.2
        readout(v, player.form, m.speed, site)
      }
      adapt(v, site, species[player.form].adaptation, m.speed, STEP)
      consume(v, player.form, m.speed, burning, STEP)
      if (burning) notify(m, 'Burning · Step away from the fire')
      elapsed += STEP
      if (elapsed >= (v.oxygen < maximum.oxygen ? 1 : 10)) flush()
    },
  }
}
