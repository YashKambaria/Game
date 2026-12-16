import { testing } from './mode.ts'
import { useCollection } from '../../stores/collection'
import { direction, slotCount } from '../transformations/wheel'
import { observeAnimal } from '../../stores/observations'
import { useTrial, command } from '../../stores/trials'
import { operate } from '../world/basin/settlement'
import { pose } from '../world/navigation/pose'
import { useQuests, interact, siteAction } from '../../stores/quests'
import { forms } from '../transformations/engine'
import { clamp } from '../../utils/math'
import { useGame } from '../../stores/game'

export class GameInput {
  keys = new Set<string>()
  pressed = new Set<string>()
  focus = false
  assist?: import('../player/form').Guidance
  cancelFocus() {
    this.focus = false
    this.assist = undefined
    this.pressed.delete('Focus')
    const hud = document.getElementById('eagle-focus')
    if (hud) hud.hidden = true
  }
  clear() {
    this.cancelFocus()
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
    let dx = 0,
      dy = 0,
      recapture = false
    const select = (focus: number) => {
      if (useCollection.getState().focus !== focus) useCollection.setState({ focus })
    }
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
      if ((this.focus || this.pressed.has('Focus')) && e.code === 'Escape') {
        e.preventDefault()
        this.cancelFocus()
        return
      }
      if (state().collectionOpen) {
        if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
          e.preventDefault()
          state().set({ collectionOpen: false, paused: false })
        }
        return
      }
      if (state().choosing) {
        if (e.altKey || e.metaKey || e.ctrlKey) {
          state().set({ choosing: false })
          return
        }
        e.preventDefault()
        if (e.repeat) return
        const index = useCollection.getState().focus
        if (e.code === 'Escape') state().set({ choosing: false })
        else if (/^Digit[1-8]$/.test(e.code)) select(Number(e.code[5]) - 1)
        else if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.code)) {
          const step = ['ArrowRight', 'ArrowDown'].includes(e.code) ? 1 : -1
          select(
            index < 0 ? (step > 0 ? 0 : slotCount - 1) : (index + step + slotCount) % slotCount,
          )
        }
        return
      }
      if (e.altKey || e.metaKey) return
      if (e.ctrlKey && e.code !== 'Escape') {
        if (
          !['rabbit', 'eagle'].includes(state().form) ||
          !/^(Control|Shift|Key[WASDGLZ]|Space)/.test(e.code)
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
          else if (trial.phase !== 'running' && useQuests.getState().prompt) interact()
          else if (trial.phase !== 'running') siteAction(operate(pose))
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
        if (state().paused) state().set({ paused: false })
        else pause()
        return
      }
      if (state().paused) return
      if (e.code === 'KeyQ') {
        e.preventDefault()
        if (!e.repeat && useTrial.getState().phase !== 'running') {
          dx = dy = 0
          select(-1)
          state().set({ choosing: true })
        }
        return
      }
      if (e.code === 'KeyP') {
        if (!e.repeat) state().set({ collectionOpen: true, paused: true })
        return
      }
      const index = /^Digit[1-9]$/.test(e.code) ? Number(e.code[5]) - 1 : -1
      if (forms[index]) {
        if (!e.repeat) state().requestForm?.(forms[index])
        return
      }
      if (state().choosing) return
      if (e.code === 'KeyH' && !e.repeat) state().set({ guide: !state().guide })
      if (testing && e.code === 'KeyF' && !e.repeat) state().set({ fps: !state().fps })
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) this.jumpBuffer = 0.15
      }
      if (e.repeat) return
      if (e.code === 'KeyZ' && e.shiftKey) this.pressed.add('Lunge')
      this.pressed.add(e.code)
      this.keys.add(e.code)
    }
    const cancel = () => {
      reset()
      if (state().choosing) state().set({ choosing: false })
    }
    const keyup = (e: KeyboardEvent) => {
      this.keys.delete(e.code)
      if (e.code !== 'KeyQ' || !state().choosing) return
      const { slots, focus } = useCollection.getState()
      const id = slots[focus]
      cancel()
      if (id && !state().paused && !document.hidden && !e.metaKey && !e.altKey && !e.ctrlKey)
        state().requestForm?.(id)
    }
    const move = (e: MouseEvent) => {
      if (state().choosing) {
        if (document.pointerLockElement === canvas) {
          dx += e.movementX
          dy += e.movementY
          const limit = Math.max(1, Math.hypot(dx, dy) / 85)
          dx /= limit
          dy /= limit
        } else {
          dx = e.clientX - innerWidth / 2
          dy = e.clientY - innerHeight / 2
        }
        select(direction(dx, dy))
        return
      }
      if (
        state().paused ||
        state().choosing ||
        (!dragging && !this.focus && document.pointerLockElement !== canvas)
      )
        return
      const scale = 0.00245 * state().sensitivity * (this.focus ? 0.62 : 1)
      this.yaw -= e.movementX * scale
      this.pitch = clamp(this.pitch + e.movementY * scale, this.focus ? -1.5 : -0.52, 1.13)
    }
    const wheel = (e: WheelEvent) => {
      if (!state().paused && !state().choosing) {
        e.preventDefault()
        this.zoom = clamp(this.zoom + e.deltaY * (e.deltaMode ? 0.23 : 0.004), 2.45, 8.6)
      }
    }
    const down = (e: MouseEvent) => {
      if (state().paused || state().choosing || e.altKey || e.metaKey) return
      if (e.button === 0) {
        dragging = true
        this.pressed.add('KeyZ')
        if (e.shiftKey) this.pressed.add('Lunge')
      } else if (e.button === 2 && state().form === 'eagle') {
        e.preventDefault()
        this.pressed.add('Focus')
        lock()
      }
    }
    const contextMenu = (e: MouseEvent) => {
      if (!state().paused) e.preventDefault()
    }
    const up = () => {
      dragging = false
    }
    const lock = () => {
      if (!state().paused && !state().choosing && !document.pointerLockElement)
        canvas.requestPointerLock?.()?.catch(() => {})
    }
    const lockchange = () => {
      if (!document.pointerLockElement && !state().paused) {
        if (this.focus || this.pressed.has('Focus')) reset()
        else pause()
      }
    }
    const unsubscribe = useGame.subscribe((next, prev) => {
      if ((next.paused && !prev.paused) || (next.choosing && !prev.choosing)) {
        reset()
        if (next.paused && document.pointerLockElement === canvas) {
          recapture = next.collectionOpen
          document.exitPointerLock()
        }
      }
      if (prev.paused && !next.paused && recapture) {
        recapture = false
        lock()
      }
    })
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', cancel)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    document.addEventListener('pointerlockchange', lockchange)
    canvas.addEventListener('contextmenu', contextMenu)
    canvas.addEventListener('mousedown', down)
    canvas.addEventListener('click', lock)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      document.removeEventListener('pointerlockchange', lockchange)
      canvas.removeEventListener('contextmenu', contextMenu)
      canvas.removeEventListener('mousedown', down)
      canvas.removeEventListener('click', lock)
      canvas.removeEventListener('wheel', wheel)
    }
  }
}
