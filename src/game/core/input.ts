import { clamp } from '../../utils/math'
import { useGame } from '../../stores/game'

export class GameInput {
  keys = new Set<string>()
  jumpBuffer = 0
  yaw = 0
  pitch = 0.071
  constructor(public zoom: number) {}
  attach(canvas: HTMLCanvasElement) {
    let dragging = false
    const state = useGame.getState
    const reset = () => {
      this.keys.clear()
      this.jumpBuffer = 0
      dragging = false
    }
    const pause = () => {
      reset()
      state().set({ paused: true })
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (e.code === 'Escape' && !e.repeat) {
        if (state().paused) state().set({ paused: false })
        else pause()
        return
      }
      if (state().paused) return
      if (e.code === 'KeyH' && !e.repeat) state().set({ guide: !state().guide })
      if (import.meta.env.DEV && e.code === 'KeyF' && !e.repeat) state().set({ fps: !state().fps })
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) this.jumpBuffer = 0.15
      }
      this.keys.add(e.code)
    }
    const keyup = (e: KeyboardEvent) => this.keys.delete(e.code)
    const move = (e: MouseEvent) => {
      if (state().paused || (!dragging && document.pointerLockElement !== canvas)) return
      const scale = 0.00245 * state().sensitivity
      this.yaw -= e.movementX * scale
      this.pitch = clamp(this.pitch + e.movementY * scale, -0.52, 1.13)
    }
    const wheel = (e: WheelEvent) => {
      if (!state().paused) {
        e.preventDefault()
        this.zoom = clamp(this.zoom + e.deltaY * (e.deltaMode ? 0.23 : 0.004), 2.45, 8.6)
      }
    }
    const down = (e: MouseEvent) => {
      if (e.button === 0) dragging = true
    }
    const up = () => {
      dragging = false
    }
    const lock = () => {
      if (!state().paused && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
    }
    const lockchange = () => {
      if (!document.pointerLockElement) pause()
    }
    const unsubscribe = useGame.subscribe((next, prev) => {
      if (next.paused && !prev.paused) reset()
    })
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', reset)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    document.addEventListener('pointerlockchange', lockchange)
    canvas.addEventListener('mousedown', down)
    canvas.addEventListener('click', lock)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', reset)
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      document.removeEventListener('pointerlockchange', lockchange)
      canvas.removeEventListener('mousedown', down)
      canvas.removeEventListener('click', lock)
      canvas.removeEventListener('wheel', wheel)
    }
  }
}
