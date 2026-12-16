import type { Species } from '../creatures/registry'
import { maximum, wolfCapacity, eagleCapacity } from '../resources/config'
import { eaglePoints, wolfPoints, warning, type Vitals } from '../resources/model'
import type { Motion } from './form'
import { airborne } from './flight'

function write(el: Element | null, value: string) {
  if (el && el.textContent !== value) el.textContent = value
}

export function instruments(
  m: Motion,
  v: Vitals,
  canvas: HTMLCanvasElement,
  day: number,
  reduced: boolean,
  form: Species,
) {
  if (form === 'wolf') gauge('bolt', Math.ceil(wolfPoints(v)), wolfCapacity)
  else gauge('bolt', Math.ceil(v.stamina))
  gauge('oxygen', Math.ceil(v.oxygen))
  gauge('heart', Math.ceil((v.hp * 100) / maximum.hp))
  gauge('grain', Math.ceil((v.satiety * 100) / maximum.satiety))
  gauge('water', Math.ceil((v.hydration * 100) / maximum.hydration))
  const water =
    m.water === 'dry'
      ? ''
      : m.water === 'wading'
        ? 'Wading'
        : m.water +
          (m.water !== 'submerged' && form === 'eagle'
            ? ' · C dive · Space launch'
            : ' · C dive · Space rise')
  const status = [warning(v), water].filter(Boolean).join(' · ')
  write(
    document.getElementById('needs-status'),
    status + (m.camp ? (status ? ' · ' : '') + 'K Rest' : ''),
  )
  const view = m.vision ? (1 - day) * (reduced ? 0.46 : 0.84) : 0
  const filter = view > 0.01 ? 'brightness(' + (1 + view).toFixed(2) + ') saturate(.85)' : ''
  if (canvas.style.filter !== filter) canvas.style.filter = filter
  const panel = document.getElementById('skills')
  const toast = document.getElementById('ability-tip')
  if (toast) {
    toast.hidden = m.noticeTime <= 0
    if (!toast.hidden) write(toast, m.notice)
  }
  if (!panel) return
  const flight = airborne(m) || m.flight === 'perched' || m.flight === 'landing'
  panel.hidden = !(flight || (form === 'wolf' && (m.scentCooldown || m.howlCooldown || m.vision)))
  if (panel.hidden) return
  const title = flight ? m.flight : m.scent > 0 ? 'Tracking' : m.vision ? 'Night vision' : 'Wolf'
  const data = flight
    ? Math.round(m.altitude) +
      ' m AGL  ·  ' +
      Math.hypot(m.speed, m.vertical).toFixed(1) +
      ' m/s  ·  ' +
      Math.ceil(eaglePoints(v)) +
      '/' +
      eagleCapacity +
      ' stamina' +
      (m.canLand && airborne(m) && m.flight !== 'approach' ? '  ·  L land' : '')
    : [
        m.scent > 0
          ? 'Scent ' + Math.ceil(m.scent) + 's'
          : m.scentCooldown
            ? 'E in ' + Math.ceil(m.scentCooldown) + 's'
            : '',
        m.howlCooldown ? 'R in ' + Math.ceil(m.howlCooldown) + 's' : '',
        m.vision ? 'N on' : '',
      ]
        .filter(Boolean)
        .join('   ·   ')
  write(panel.firstElementChild, title)
  write(panel.lastElementChild, data)
}

function gauge(symbol: string, value: number, limit = 100) {
  const meter = document.querySelector('.gauge.' + symbol)
  if (!meter) return
  if (
    meter.getAttribute('aria-valuenow') === String(value) &&
    meter.getAttribute('aria-valuemax') === String(limit)
  )
    return
  meter.setAttribute('aria-valuenow', String(value))
  meter.setAttribute('aria-valuemax', String(limit))
  meter.querySelector<HTMLElement>('.track div')!.style.width = (value / limit) * 100 + '%'
}
