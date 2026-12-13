import type { Motion } from './form'
import { airborne } from './flight'

function write(el: Element | null, value: string) {
  if (el && el.textContent !== value) el.textContent = value
}

export function instruments(
  m: Motion,
  stamina: number,
  canvas: HTMLCanvasElement,
  day: number,
  reduced: boolean,
  wolf: boolean,
) {
  const meter = document.querySelector('.gauge.bolt')
  const percent = Math.ceil(stamina)
  if (meter && meter.getAttribute('aria-valuenow') !== String(percent)) {
    meter.setAttribute('aria-valuenow', String(percent))
    meter.querySelector<HTMLElement>('.track div')!.style.width = percent + '%'
  }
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
  panel.hidden = !(flight || (wolf && (m.scentCooldown || m.howlCooldown || m.vision)))
  if (panel.hidden) return
  const title = flight ? m.flight : m.scent > 0 ? 'Tracking' : m.vision ? 'Night vision' : 'Wolf'
  const data = flight
    ? Math.round(m.altitude) +
      ' m AGL  ·  ' +
      Math.hypot(m.speed, m.vertical).toFixed(1) +
      ' m/s  ·  ' +
      percent +
      '% stamina' +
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
