import { observeAnimal } from '../../stores/observations'
import { useTrial, command } from '../../stores/trials'
import { interact } from '../../stores/quests'
import { forms } from '../transformations/engine'
import { clamp } from '../../utils/math'
import { useGame } from '../../stores/game'

export class GameInput {
  keys = new Set<string>()
  pressed = new Set<string>()
  clear() {
    this.keys.clear()
    this.pressed.clear()
    this.jumpBuffer = 0
  }
  jumpBuffer = 0
  yaw = 0
  pitch = 0.071
  constructor(public zoom: number) {}
  attach(canvas: HTMLCanvasElement) {
    let dragging = false
    const state = useGame.getState
    const reset = () => {
      this.clear()
      dragging = false
    }
    const pause = () => {
      reset()
      state().set({ paused: true, choosing: false })
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
    const keydown = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey) return
      if (e.ctrlKey && e.code !== 'Escape') {
        if (
          !['rabbit', 'eagle'].includes(state().form) ||
          !/^(Control|Shift|Key[WASDGL]|Space)/.test(e.code)
        )
          return
        e.preventDefault()
      }
      if (state().journalOpen) {
        if (!e.repeat && (e.code === 'KeyJ' || e.code === 'Escape'))
          state().set({ journalOpen: false, paused: false })
        return
      }
      if (
        !e.repeat &&
        !state().paused &&
        !state().choosing &&
        document.getElementById('navigation')
      ) {
        if (e.code === 'KeyO') {
          observeAnimal()
          return
        }
        if (e.code === 'KeyJ') {
          state().set({ journalOpen: true, paused: true })
          return
        }
        const trial = useTrial.getState()
        if (e.code === 'KeyV' && trial.course) {
          command('cancel')
          return
        }
        if (e.code === 'KeyT' && trial.phase === 'running') {
          command('retry')
          return
        }
        if (e.code === 'KeyE' && state().form === 'human') {
          if (trial.course && (trial.phase === 'seeking' || trial.phase === 'failed'))
            command('start')
          else interact()
          return
        }
      }
      if (state().mapOpen) {
        if (!e.repeat && (e.code === 'KeyM' || e.code === 'Escape'))
          state().set({ mapOpen: false, paused: false })
        return
      }
      if (
        e.code === 'KeyM' &&
        !e.repeat &&
        !state().paused &&
        !state().choosing &&
        document.getElementById('navigation')
      ) {
        state().set({ mapOpen: true, paused: true })
        return
      }
      if (e.code === 'Escape' && !e.repeat) {
        if (state().choosing) state().set({ choosing: false })
        else if (state().paused) state().set({ paused: false })
        else pause()
        return
      }
      if (state().paused) return
      if (e.code === 'KeyQ') {
        if (!e.repeat) state().set({ choosing: !state().choosing })
        return
      }
      const index = /^Digit[1-9]$/.test(e.code) ? Number(e.code[5]) - 1 : -1
      if (forms[index]) {
        if (!e.repeat) state().requestForm?.(forms[index])
        return
      }
      if (state().choosing) return
      if (e.code === 'KeyH' && !e.repeat) state().set({ guide: !state().guide })
      if (import.meta.env.DEV && e.code === 'KeyF' && !e.repeat) state().set({ fps: !state().fps })
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) this.jumpBuffer = 0.15
      }
      if (e.repeat) return
      this.pressed.add(e.code)
      this.keys.add(e.code)
    }
    const keyup = (e: KeyboardEvent) => this.keys.delete(e.code)
    const move = (e: MouseEvent) => {
      if (
        state().paused ||
        state().choosing ||
        (!dragging && document.pointerLockElement !== canvas)
      )
        return
      const scale = 0.00245 * state().sensitivity
      this.yaw -= e.movementX * scale
      this.pitch = clamp(this.pitch + e.movementY * scale, -0.52, 1.13)
    }
    const wheel = (e: WheelEvent) => {
      if (!state().paused && !state().choosing) {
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
      if (!state().paused && !state().choosing && !document.pointerLockElement)
        canvas.requestPointerLock?.()?.catch(() => {})
    }
    const lockchange = () => {
      if (!document.pointerLockElement && !state().choosing) pause()
    }
    const unsubscribe = useGame.subscribe((next, prev) => {
      if ((next.paused && !prev.paused) || (next.choosing && !prev.choosing)) {
        reset()
        if (document.pointerLockElement === canvas) document.exitPointerLock()
      }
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
