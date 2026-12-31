import * as T from 'three'

// The extra moving hardware for each machine shares a single instanced draw.
// The position, size and joint rotations change, while colors stay fixed.
const part = new T.BoxGeometry()
const metal = new T.MeshStandardMaterial({ roughness: 0.64, flatShading: true })
const iron = 0x253339
const rim = 0xbcced4
const ivory = 0xfff8cf
const amber = 0xffad1b
const ice = 0x6bffff

export function mechanism(m: number, width: number) {
  if (m === 0) return null // The push reel is driven by wheel travel.
  const mesh = new T.InstancedMesh(part, metal, 24)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const tmp = new T.Object3D()
  const shade = new T.Color()
  let count = 0,
    started = false
  function put(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, ry, rz)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    mesh.setMatrixAt(count, tmp.matrix)
    if (!started) mesh.setColorAt(count, shade.set(color))
    count++
  }
  function pose(
    spin: number,
    turn: number,
    load: number,
    time: number,
    spread = width,
    offset = 0,
  ) {
    count = 0
    const steer = Math.max(-1, Math.min(1, turn * 0.21))
    switch (m) {
      case 1: {
        // Electric cooling louvers open under load.
        const angle = 0.08 + load * 0.78
        for (let k = -1; k <= 1; k++)
          put(
            k === 0 ? 0x60ffbd : rim,
            0,
            0.89,
            -0.04 + k * 0.126,
            0.318,
            0.031,
            0.074,
            angle,
          )
        break
      }
      case 2: {
        // Two hinged exhaust caps lifted on alternating power strokes.
        for (let side = -1; side <= 1; side += 2) {
          const a =
            0.11 + (0.17 + 0.27 * load) * (1 + side * Math.sin(spin * 2))
          put(
            iron,
            side * 0.38,
            1.063 + 0.075 * Math.sin(a),
            0.29 - 0.075 * Math.cos(a),
            0.17,
            0.035,
            0.15,
            a,
          )
        }
        break
      }
      case 3: {
        // Reciprocating knives pass through the fixed guard fingers.
        const shift = Math.sin(spin * 2) * 0.071
        for (let i = -4; i < 4; i++)
          put(
            i % 2 ? ivory : rim,
            0.18 * (i + 0.5) + shift,
            0.326,
            -0.609,
            0.076,
            0.045,
            0.256,
            0.27,
          )
        break
      }
      case 4:
      case 9: {
        // The harvester also drives a large roof-mounted cooling fan.
        if (m === 9) {
          for (let k = 0; k < 5; k++) {
            const a = spin + k * Math.PI * 0.4
            put(
              k === 0 ? amber : rim,
              0.178 * Math.cos(a),
              2.144,
              0.31 - 0.178 * Math.sin(a),
              0.228,
              0.028,
              0.088,
              0,
              a + 0.31,
            )
          }
          put(ivory, 0, 2.155, 0.31, 0.16, 0.049, 0.16, 0, spin)
        }
        // Counter-rotating pulleys and the bright timing mark on each cap.
        for (let side = -1; side <= 1; side += 2) {
          const x = side * spread * 0.312 + offset
          const a = side * spin
          put(rim, x, 0.549, 0, 0.323, 0.026, 0.073, 0, a)
          put(
            amber,
            x + 0.143 * Math.cos(a),
            0.573,
            -0.143 * Math.sin(a),
            0.079,
            0.043,
            0.075,
            0,
            a,
          )
          put(ivory, x, 0.568, 0, 0.076, 0.024, 0.076, 0, a)
        }
        break
      }
      case 5: {
        // Three spokes inside the tilted steering rim.
        for (let i = 0; i < 3; i++) {
          const a = steer * 1.34 + (i * 2 * Math.PI) / 3
          const z = -0.099 * Math.sin(a)
          put(
            i === 0 ? amber : rim,
            0.099 * Math.cos(a),
            1.149 - z * 0.362,
            0.019 + z * 0.932,
            0.192,
            0.03,
            0.042,
            0.37,
            a,
          )
        }
        put(iron, 0, 1.164, 0.025, 0.104, 0.045, 0.104, 0.37)
        break
      }
      case 6:
        // Independent lap bars move in opposite directions to pivot.
        for (let side = -1; side <= 1; side += 2) {
          const a = -0.22 + steer * side * 0.44 - load * 0.12
          const z = 0.27 + 0.39 * Math.sin(a)
          const y = 0.67 + 0.39 * Math.cos(a)
          put(rim, side * 0.38, y, z, 0.068, 0.79, 0.068, a)
          put(
            iron,
            side * 0.274,
            2 * y - 0.67,
            2 * z - 0.27,
            0.296,
            0.093,
            0.092,
            a,
          )
          put(
            amber,
            side * 0.15,
            2 * y - 0.67,
            2 * z - 0.27,
            0.055,
            0.105,
            0.105,
            a,
          )
        }
        break
      case 7: {
        // Slow reflector under the amber roof beacon.
        const a = time * 3.8
        put(
          ivory,
          0.395 + 0.082 * Math.cos(a),
          2.225,
          0.57 - 0.082 * Math.sin(a),
          0.074,
          0.092,
          0.096,
          0,
          a,
        )
        break
      }
      case 8: {
        // Industrial pickup drums turn over the front of each wing.
        const span = width * 0.5 - 0.62
        for (let side = -1; side <= 1; side += 2)
          for (let k = 0; k < 5; k++) {
            const a = spin + (k * 2 * Math.PI) / 5
            put(
              k === 0 ? amber : rim,
              (side * (0.54 + span * 0.5) * spread) / width + offset,
              0.295 + 0.135 * Math.cos(a),
              -0.548 + 0.135 * Math.sin(a),
              (span * spread) / width,
              0.049,
              0.073,
              a,
            )
          }
        break
      }
      case 10: {
        // Optical bar glides across the sensor housing.
        const x = 0.244 * Math.sin(time * 3.4)
        put(ice, x, 1.071, 0.28, 0.096, 0.048, 0.065)
        put(ivory, x, 1.098, 0.28, 0.044, 0.018, 0.034)
        break
      }
      case 11: {
        // Orbiting conductors sit on the two extending cutter heads.
        for (let side = -1; side <= 1; side += 2) {
          const x = side * width * 0.344
          for (let k = 0; k < 3; k++) {
            const a = side * spin + (k * 2 * Math.PI) / 3
            put(
              k === 0 ? ivory : ice,
              x + 0.211 * Math.cos(a),
              0.572,
              0.036 - 0.211 * Math.sin(a),
              0.075,
              0.045,
              0.176,
              0,
              a,
            )
          }
        }
        break
      }
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    started = true
  }
  pose(0, 0, 0, 0)
  return { mesh, pose }
}
