import type { Cue } from './engine'

// Cold audio device startup can block Chrome. Open only from the pause menu's
// opt-in gesture, so even the first shift just schedules notes.
export function chimes() {
  let context: AudioContext | undefined
  return {
    enable() {
      if (!window.AudioContext) return
      try {
        const ctx = (context ??= new AudioContext())
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      } catch {
        /* Audio may be disabled by the browser. */
      }
    },
    play(event: Cue) {
      const ctx = context
      if (!ctx) return
      try {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
        const notes =
          event === 'start'
            ? [330, 494, 659]
            : event === 'success'
              ? [740, 988, 1480]
              : event === 'locked'
                ? [247, 185]
                : event === 'energy'
                  ? [294, 220, 147]
                  : [196, 165]
        notes.forEach((frequency, i) => {
          const voice = ctx.createOscillator(),
            gain = ctx.createGain()
          const t = ctx.currentTime + i * 0.075
          voice.frequency.value = frequency
          gain.gain.setValueAtTime(0, t)
          gain.gain.linearRampToValueAtTime(0.04, t + 0.018)
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
          voice.connect(gain).connect(ctx.destination)
          voice.onended = () => {
            voice.disconnect()
            gain.disconnect()
          }
          voice.start(t)
          voice.stop(t + 0.42)
        })
      } catch {
        /* Browser audio policy must never interrupt a shift. */
      }
    },
    dispose: () => {
      void context?.close()
      context = undefined
    },
  }
}
