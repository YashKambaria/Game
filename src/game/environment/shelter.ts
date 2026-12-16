// Horizontal footprints with a ridge along either world axis. A flat roof has zero pitch.
export type Roof = {
  x: number
  z: number
  halfX: number
  halfZ: number
  peak: number
  pitchX?: number
  pitchZ?: number
}

export function sheltered(roofs: Iterable<Roof>, x: number, y: number, z: number) {
  for (const r of roofs) {
    const u = Math.abs(x - r.x),
      v = Math.abs(z - r.z)
    if (u <= r.halfX && v <= r.halfZ && y <= r.peak - u * (r.pitchX ?? 0) - v * (r.pitchZ ?? 0))
      return true
  }
  return false
}

const streamed = new Set<Roof>()
export function registerRoofs(roofs: Roof[]) {
  for (const roof of roofs) streamed.add(roof)
  return () => {
    for (const roof of roofs) streamed.delete(roof)
  }
}

// Only footprints overlapping the camera-relative 28 m rain volume are sent to the GPU.
export const roofLimit = 24
export function rainMask() {
  const bounds = new Float32Array(roofLimit * 4),
    slopes = new Float32Array(roofLimit * 3)
  const count = { value: 0 }
  return {
    uniforms: { roofBounds: { value: bounds }, roofPlanes: { value: slopes }, roofCount: count },
    update(x: number, z: number) {
      let i = 0
      for (const r of streamed) {
        if (Math.abs(r.x - x) > 14 + r.halfX || Math.abs(r.z - z) > 14 + r.halfZ) continue
        bounds[i * 4] = r.x
        bounds[i * 4 + 1] = r.z
        bounds[i * 4 + 2] = r.halfX
        bounds[i * 4 + 3] = r.halfZ
        slopes[i * 3] = r.peak
        slopes[i * 3 + 1] = r.pitchX ?? 0
        slopes[i * 3 + 2] = r.pitchZ ?? 0
        if (++i === roofLimit) break
      }
      count.value = i
    },
  }
}
