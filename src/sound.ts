import type { Game } from './game.ts'
export class Sound {
  ctx?: AudioContext
  motor!: OscillatorNode
  rotor!: OscillatorNode
  volume!: GainNode
  air!: GainNode
  snip!: GainNode
  wind!: BiquadFilterNode
  filter!: BiquadFilterNode
  last = 0
  bird = 0
  start() {
    if (this.ctx) {
      this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    const gain = () => {
      const a = c.createGain()
      a.gain.value = 0
      a.connect(c.destination)
      return a
    }
    this.volume = gain()
    this.air = gain()
    this.snip = gain()
    this.motor = c.createOscillator()
    this.rotor = c.createOscillator()
    this.motor.type = 'triangle'
    this.rotor.type = 'sine'
    for (const o of [this.motor, this.rotor]) {
      o.connect(this.volume)
      o.start()
    }
    const buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const noise = c.createBufferSource()
    noise.buffer = buffer
    noise.loop = true
    noise.start()
    const f = (this.wind = c.createBiquadFilter())
    f.frequency.value = 515
    noise.connect(f).connect(this.air)
    this.filter = c.createBiquadFilter()
    this.filter.type = 'bandpass'
    noise.connect(this.filter).connect(this.snip)
  }
  tone(hz: number, len = 0.11, volume = 0.045, delay = 0) {
    const c = this.ctx
    if (!c) return
    const o = c.createOscillator(),
      v = c.createGain(),
      t = c.currentTime + delay
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(hz * 1.27, t + len)
    v.gain.setValueAtTime(0.0001, t)
    v.gain.exponentialRampToValueAtTime(volume, t + 0.009)
    v.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(v).connect(c.destination)
    o.start(t)
    o.stop(t + len)
  }
  silence() {
    if (!this.ctx) return
    for (const gain of [this.volume, this.air, this.snip])
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04)
  }
  update(g: Game) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime,
      s = g.p.settings,
      k = g.kind
    const set = (a: AudioParam, n: number) => a.setTargetAtTime(n, t, 0.068)
    set(this.motor.frequency, 43 + g.m * 6 + g.speed * 10 - 9 * g.load)
    set(this.rotor.frequency, 92 + g.m * 13 + g.speed * 19 + g.lv(1) * 6)
    set(
      this.volume.gain,
      s.sound ? (g.m === 1 ? 0.001 : 0.008) + g.speed * 0.004 : 0,
    )
    set(
      this.wind.frequency,
      g.sky === 2
        ? 3500
        : [3, 7].includes(g.field.world)
          ? 1150
          : 420 + g.field.world * 22,
    )
    set(
      this.air.gain,
      s.ambient
        ? (0.043 + 0.02 * Math.sin(t * 0.61)) *
            (g.sky === 2 ? 2.4 : [3, 7].includes(g.field.world) ? 1.8 : 1)
        : 0,
    )
    set(
      this.filter.frequency,
      (k === 7 ? 3900 : k === 6 ? 830 : 1800) + Math.random() * 850,
    )
    set(
      this.snip.gain,
      s.sound ? g.load * (0.096 + g.speed * 0.014 + (k === 3 ? 0.05 : 0)) : 0,
    )
    if (t > this.bird && s.ambient) {
      this.bird = t + 6 + Math.random() * 14
      this.tone(1720, 0.132, 0.013)
      this.tone(2020, 0.08, 0.01, 0.18)
    }
    if (g.load > 0.45 && t > this.last) {
      this.last = t + 0.26
      if (s.haptic) navigator.vibrate?.(7)
      if (s.sound && g.r.combo % 100 < 12)
        this.tone(440 + Math.random() * 240, 0.078, 0.018)
    }
  }
}
