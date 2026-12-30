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

// Track the last few tenths of a second of real travel, including the slide
// along a rock. The lagging point gives the grass a direction to spring away
// from after the deck passes. No per-blade history or per-frame allocations.
export class GrassWake {
  x = 0
  z = 0
  strength = 0
  private lastX = 0
  private lastZ = 0
  reset(x: number, z: number) {
    this.lastX = this.x = x
    this.lastZ = this.z = z
    this.strength = 0
  }
  step(x: number, z: number, dt: number, animate: boolean) {
    const dx = x - this.lastX
    const dz = z - this.lastZ
    const distance = Math.hypot(dx, dz)
    if (!animate || distance > 3) return this.reset(x, z)
    if (dt <= 0) return
    // Exact exponential response to a point travelling linearly over dt.
    const f = -Math.expm1(-dt / 0.19)
    const ramp = 1 - (0.19 * f) / dt
    this.x += (this.lastX - this.x) * f + dx * ramp
    this.z += (this.lastZ - this.z) * f + dz * ramp
    this.lastX = x
    this.lastZ = z
    this.strength = Math.min(1, Math.hypot(x - this.x, z - this.z) * 3.6)
  }
}

// A flexible handle and a hopper that settles after unloading. These are
// visual only, independent of the drive model and automatic selling.
export class Linkage {
  pitch = new Suspension()
  yaw = new Suspension()
  contents = new Suspension()
  cutterSpeed = new Suspension()
  phase = 0
  reset(fill: number) {
    this.pitch.reset()
    this.yaw.reset()
    this.contents.reset()
    this.contents.value = fill
    this.cutterSpeed.reset()
    this.phase = 0
  }
  step(
    dt: number,
    pace: number,
    acceleration: number,
    turn: number,
    load: number,
    fill: number,
    rpm: number,
    animate: boolean,
  ) {
    if (!animate) return this.reset(fill)
    this.pitch.step(
      Math.max(-0.055, Math.min(0.065, acceleration * 0.004)) + load * 0.023,
      dt,
      15,
    )
    this.yaw.step(-Math.max(-0.064, Math.min(0.064, turn * 0.012)), dt, 18)
    this.contents.step(fill, dt, fill < this.contents.value ? 20 : 13)
    const speed = (2.1 + Math.min(17.5, pace * 5.2) + load * 4.1) * rpm
    this.phase =
      (this.phase +
        this.cutterSpeed.step(
          speed,
          dt,
          speed > this.cutterSpeed.value ? 18 : 8,
        ) *
          dt) %
      (Math.PI * 2)
  }
}

// Preserve the fractional frame budget on 75, 90, 120 and 144 Hz screens.
// Input at normal quality bypasses the idle cap on the very next frame.
export class FramePacer {
  private due = 0
  ready(now: number, capped: boolean) {
    const period = 1000 / 30
    if (!capped) {
      this.due = now + period
      return true
    }
    if (now + 2 < this.due) return false
    this.due = (now - this.due >= period ? now : this.due) + period
    return true
  }
}
