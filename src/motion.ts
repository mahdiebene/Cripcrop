const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export const motionEnabled = (enabled: boolean) =>
  enabled && !reduceMotion?.matches

// Smooth the camera's look-ahead separately from its position. The input is
// distance actually travelled, including slides and braking against a fence.
export class FollowCamera {
  x = 0
  z = 0
  private prevX = 0
  private prevZ = 0
  private leadX = 0
  private leadZ = 0
  reset(x: number, z: number) {
    this.prevX = this.x = x
    this.prevZ = this.z = z
    this.leadX = this.leadZ = 0
  }
  step(x: number, z: number, dt: number, motion: boolean) {
    if (!motion) return this.reset(x, z)
    if (dt <= 0) return
    const dx = x - this.prevX,
      dz = z - this.prevZ
    this.prevX = x
    this.prevZ = z
    const distance = Math.hypot(dx, dz)
    if (distance > 3) return this.reset(x, z)
    const scale = Math.min(0.24 / dt, 1.85 / Math.max(0.001, distance))
    const follow = 1 - Math.exp(-dt * 10)
    const anticipate = 1 - Math.exp(-dt * 3.8)
    const midX =
      x + this.leadX + (dx * scale - this.leadX) * (anticipate / 2) - dx / 2
    const midZ =
      z + this.leadZ + (dz * scale - this.leadZ) * (anticipate / 2) - dz / 2
    this.leadX += (dx * scale - this.leadX) * anticipate
    this.leadZ += (dz * scale - this.leadZ) * anticipate
    this.x += (midX - this.x) * follow
    this.z += (midZ - this.z) * follow
  }
}

// Exact critically damped spring for suspension travel, with a fixed target
// over each frame. No numerical overshoot when frames are skipped.
export class Suspension {
  value = 0
  private rate = 0
  reset() {
    this.rate = this.value = 0
  }
  step(target: number, dt: number, frequency: number) {
    const offset = this.value - target
    const v = this.rate + frequency * offset
    const decay = Math.exp(-frequency * dt)
    this.value = target + (offset + v * dt) * decay
    this.rate = (this.rate - frequency * v * dt) * decay
    return this.value
  }
}
