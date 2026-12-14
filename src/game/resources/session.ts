import { species } from '../creatures/registry'
import { climate } from '../environment/climate'
import { adapt, conditions, simulation } from './exposure'
import { readout } from './readout'
import { useGame } from '../../stores/game'
import { useTrial } from '../../stores/trials'
import { fire } from '../world/region'
import { notify, type Motion } from '../player/form'
import { consume, fullVitals } from './model'
import { maximum, survival } from './config'
import { saveResources } from './save'
import { STEP } from '../../config/game'

export function resourceSession(respawn: () => boolean) {
  let elapsed = 0,
    sample = 0
  let site: ReturnType<typeof conditions> | undefined
  const flush = () => {
    if (useTrial.getState().phase !== 'running') saveResources(useGame.getState())
  }
  const unsubscribe = useGame.subscribe((next, prev) => {
    if (next.energy !== prev.energy || (next.paused && !prev.paused)) flush()
  })
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', flush)
  return {
    dispose() {
      flush()
      unsubscribe()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', flush)
    },
    tick(m: Motion, pos: { x: number; y: number; z: number }, rest: boolean, stable: boolean) {
      if (useTrial.getState().phase === 'running') {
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
      const distance = Math.hypot(pos.x - fire.x, pos.z - fire.z)
      const burning = m.grounded && distance < survival.fireRadius
      const camp = m.grounded && distance <= survival.restRadius && !burning
      m.camp = camp
      if (rest && stable && v.hp > 0) {
        if (camp && m.speed < 0.2) {
          Object.assign(v, fullVitals())
          player.set({ energy: maximum.energy })
          notify(m, 'Rested at camp · All resources restored')
          flush()
          return
        }
        notify(m, 'Stand still beside the campfire to rest')
      }
      sample -= STEP
      if (!site || sample <= 0) {
        site = conditions(
          pos,
          climate,
          m.altitude,
          import.meta.env.DEV ? simulation.profile : 'local',
        )
        sample = 0.2
        readout(v, player.form, m.speed, site)
      }
      adapt(v, site, species[player.form].adaptation, m.speed, STEP)
      consume(v, player.form, m.speed, burning, STEP)
      if (burning) notify(m, 'Burning · Step away from the fire')
      if (v.hp === 0 && stable && respawn()) {
        Object.assign(v, fullVitals())
        player.set({ energy: maximum.energy })
        notify(m, 'You fell · Recovered at camp')
        flush()
        return
      }
      elapsed += STEP
      if (elapsed >= 2) {
        elapsed = 0
        flush()
      }
    },
  }
}
