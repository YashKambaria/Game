import { testing } from '../core/mode.ts'
import { species, type Species } from '../creatures/registry'
import { thermal, simulation, type conditions } from './exposure'
import { price, rates, recoveryRate, type Vitals } from './model'
import { costs } from './config'

const percent = (n: number) => Math.round(100 * n) + '%'
export function readout(
  v: Vitals,
  form: Species,
  speed: number,
  site: ReturnType<typeof conditions>,
) {
  const alert = document.getElementById('thermal-warning')
  const hot = v.heat >= v.cold
  const rate = rates(v, form, speed)
  const temperature = site.effective.toFixed(1) + ' °C'
  if (alert) {
    const warning =
      Math.max(v.heat, v.cold) < thermal.warning
        ? ''
        : (hot
            ? 'Heat stress · Water ×' + rate.water.toFixed(2)
            : 'Cold stress · Food ×' + rate.food.toFixed(2)) +
          ' · ' +
          temperature +
          ' · Effort ×' +
          price(v, 1).toFixed(2) +
          ' · Recovery ×' +
          (recoveryRate(v) / costs.recover).toFixed(2)
    if (alert.textContent !== warning) alert.textContent = warning
  }
  if (testing) {
    const panel = document.getElementById('climate-stats')
    if (!panel) return
    panel.hidden = !simulation.diagnostics
    if (panel.hidden) return
    const a = species[form].adaptation
    panel.textContent = [
      species[form].name + ' · ' + simulation.profile + ' · ' + temperature,
      'Moisture ' + percent(site.moisture) + '　Shade ' + percent(site.shade),
      'Resistance　Heat ' + percent(a.heatResistance) + '　Cold ' + percent(a.coldResistance),
      'Stress　Heat ' + percent(v.heat) + '　Cold ' + percent(v.cold),
      'Food −' +
        rate.satiety.toFixed(3) +
        '/s ×' +
        rate.food.toFixed(2) +
        '　Water −' +
        rate.hydration.toFixed(3) +
        '/s ×' +
        rate.water.toFixed(2),
      'Effort ×' +
        price(v, 1).toFixed(2) +
        '　Regen potential +' +
        recoveryRate(v).toFixed(1) +
        '/s',
    ].join('\n')
  }
}
