import { gardenTree, canopyMaterial } from './grove.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { machines, rng, worlds } from './data.ts'
import type { Field } from './field.ts'
import type { Game } from './game.ts'
import { scenery } from './scenery.ts'
import { mechanism } from './mechanisms.ts'
import { apron, tire, cowl, foliage, petal, trim } from './shapes.ts'
const geos = [
  new T.BoxGeometry(),
  new T.IcosahedronGeometry(0.55, 1),
  new T.CylinderGeometry(0.5, 0.5, 1, 12),
  new T.ConeGeometry(0.6, 1, 7),
  new RoundedBoxGeometry(1, 1, 1, 1, 0.17),
  new T.DodecahedronGeometry(0.58),
  new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
  apron,
  tire,
  cowl,
  foliage,
  petal,
  trim,
]
const material = new T.MeshStandardMaterial({
  roughness: 0.84,
  flatShading: true,
})
const enamel = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.09 })
const leafLight = new T.MeshStandardMaterial({
  roughness: 1,
  flatShading: true,
  vertexColors: true,
})
const shade = new T.MeshBasicMaterial({
  transparent: true,
  opacity: 0.21,
  depthWrite: false,
})
class Build {
  list: { mat: T.Matrix4; col: number }[][] = geos.map(() => [])
  put = (
    i: number,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a = 0,
    b = 0,
    l = 0,
  ) => {
    this.list[i].push({
      mat: new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(a, b, l)),
        new T.Vector3(w, h, d),
      ),
      col: c,
    })
  }
  group(shadow = false) {
    const group = new T.Group()
    this.list.forEach((items, i) => {
      if (items.length) {
        const mesh = new T.InstancedMesh(
          geos[i],
          shadow
            ? shade
            : i === 10
              ? leafLight
              : i === 7 || i === 9 || i === 12 || i === 4
                ? enamel
                : material,
          items.length,
        )
        items.forEach(({ mat, col }, j) => {
          mesh.setMatrixAt(j, mat)
          mesh.setColorAt(j, new T.Color(col))
        })
        group.add(mesh)
      }
    })
    return group
  }
}
const dark = 0x20323b,
  black = 0x17212b,
  cream = 0xfff4d3,
  steel = 0x98aab4,
  brown = 0x985438
export function mower(g: Game, preview?: number) {
  const b = new Build(),
    p = b.put,
    m = preview ?? g.m,
    paint =
      g.p.paint === 1 ? 0xffb61a : g.p.paint === 2 ? 0x48edff : machines[m][5],
    W = preview === undefined ? g.width : g.widthAt(m)
  const group = new T.Group(),
    chassis = new T.Group(),
    motor = new Build(),
    bars = new Build(),
    deck = new T.Group(),
    shell = new Build(),
    panel = shell.put,
    wheels: T.Group[] = [],
    blades: T.Group[] = []
  let cab = m > 4 && m < 10,
    bot = m >= 10,
    H = cab ? 1.4 : 1
  const lacquer = new T.Color(paint)
  const deep = lacquer.clone().multiplyScalar(0.45).getHex()
  const highlight = lacquer.clone().lerp(new T.Color(0xffefcf), 0.28).getHex()
  const accent =
    m === 3 || m === 5 || m === 9 ? 0x253745 : bot ? 0x68fdff : cream
  const core = bot ? 1.35 : cab ? 1.23 : Math.min(W * 0.94, 1.43)
  panel(7, black, 0, 0.165, 0, W * 0.984, 0.196, 1.035)
  panel(7, deep, 0, 0.245, -0.012, W * 0.966, 0.158, 1.035)
  panel(7, paint, 0, 0.316, 0, W * 0.96, 0.204, 0.999)
  // Rolled nose, bumper stripe and two inset headlamps.
  const nose = Math.min(core * 0.85, 1.04)
  p(7, black, 0, 0.37, -0.424, nose, 0.206, 0.293)
  p(7, paint, 0, 0.444, -0.411, nose * 0.977, 0.122, 0.266)
  p(7, accent, 0, 0.5, -0.43, nose * 0.162, 0.027, 0.185)
  for (const side of [-1, 1]) {
    p(
      7,
      0xffdc86,
      side * nose * 0.355,
      0.395,
      -0.554,
      nose * 0.17,
      0.097,
      0.065,
    )
    p(
      7,
      0xffffe9,
      side * nose * 0.355,
      0.411,
      -0.575,
      nose * 0.133,
      0.063,
      0.043,
    )
    p(7, deep, side * core * 0.355, 0.379, 0.064, 0.184, 0.122, 0.652)
    p(7, highlight, side * core * 0.354, 0.433, 0.046, 0.089, 0.033, 0.58)
  }

  const decks = m === 9 ? 3 : m >= 4 || g.lv(20) ? 2 : 1
  for (let j = 0; j < decks; j++) {
    let x = W * ((j + 0.5) / decks - 0.5),
      w = W / decks
    const depth = Math.min(1.5, w * 0.78)
    panel(8, black, x, 0.147, -0.05, w, 0.17, depth)
    panel(8, deep, x, 0.221, -0.05, w * 0.989, 0.113, depth * 0.993)
    panel(8, paint, x, 0.293, -0.05, w * 0.985, 0.171, depth * 0.976)
    if (m >= 4) {
      panel(12, accent, x, 0.373, -0.05, w * 0.92, 0.248, depth * 0.917)
      panel(8, paint, x, 0.371, -0.05, w * 0.82, 0.091, depth * 0.811)
    }

    let spin = new Build()
    for (let k = 0; k < 3 + (m % 3); k++)
      spin.put(
        4,
        k % 2 ? steel : cream,
        0,
        0,
        0,
        Math.min(w * 0.94, depth * 0.99),
        0.036,
        0.055,
        0,
        (k * Math.PI) / (3 + (m % 3)),
      )
    let s = spin.group()
    s.position.set(x, 0.11, -0.065)
    deck.add(s)
    blades.push(s)
  }
  for (let side of [-1, 1]) {
    for (let front of [-1, 1]) {
      const t = new Build(),
        rear = front > 0
      const r = (rear ? 0.266 : 0.211) * H
      const breadth = (rear ? 0.229 : 0.183) * H
      if (!bot) {
        t.put(
          8,
          0x19202b,
          0,
          0,
          0,
          r * 1.96,
          breadth,
          r * 1.96,
          0,
          0,
          Math.PI / 2,
        )
        for (let k = 0; k < 14; k++) {
          const a = (k * Math.PI) / 7
          t.put(
            0,
            k % 2 ? 0x29323c : 0x313b44,
            0,
            Math.sin(a) * r * 0.978,
            Math.cos(a) * r * 0.978,
            breadth * 0.91,
            0.081 * H,
            0.035 * H,
            -a,
            0,
            k % 2 ? 0.17 : -0.17,
          )
        }
        const rim = (color: number, x: number, size: number, w: number) =>
          t.put(
            2,
            color,
            side * (breadth * 0.5 + x),
            0,
            0,
            r * size,
            w,
            r * size,
            0,
            0,
            Math.PI / 2,
          )
        rim(black, -0.006, 1.58, 0.04)
        rim(cream, 0.01, 1.35, 0.04)
        rim(deep, 0.027, 1.07, 0.04)
        rim(paint, 0.041, 0.905, 0.04)
        rim(steel, 0.056, 0.41, 0.035)
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 0.4
          t.put(
            2,
            black,
            side * (breadth * 0.5 + 0.062),
            Math.sin(a) * r * 0.336,
            Math.cos(a) * r * 0.336,
            0.028,
            0.011,
            0.028,
            0,
            0,
            Math.PI / 2,
          )
        }
      }
      const wheel = t.group()
      wheel.position.set(
        side * Math.min(W * 0.421, cab ? 0.702 : 0.58),
        r,
        front * (rear ? 0.416 : 0.398) * H,
      )
      group.add(wheel)
      wheel.userData = { radius: r, front: front < 0 }
      wheels.push(wheel)
    }
    if (cab) {
      p(7, deep, side * 0.582, 0.741, 0.53, 0.336, 0.145, 0.846)
      p(9, paint, side * 0.582, 0.805, 0.53, 0.334, 0.118, 0.843)
      p(7, 0xff6943, side * 0.58, 0.81, 0.93, 0.22, 0.08, 0.063)
      p(7, steel, side * 0.709, 0.369, 0.052, 0.29, 0.072, 0.38)
      for (let i = -1; i < 2; i++)
        p(0, black, side * 0.715, 0.406, 0.05 + 0.087 * i, 0.211, 0.018, 0.035)
    }
    if (m < 5) {
      bars.put(2, steel, side * 0.315, 0.78, 0.99, 0.054, 1.56, 0.054, 0.98)
      bars.put(2, black, side * 0.315, 1.164, 1.596, 0.071, 0.22, 0.071, 0.98)
    }
    if (g.lv(19)) panel(3, steel, side * W * 0.445, 0.35, 0, 0.24, 0.25, 0.34)
  }
  if (m < 5) {
    bars.put(2, black, 0, 1.215, 1.65, 0.093, 0.71, 0.093, 0, 0, Math.PI / 2)
    bars.put(4, paint, 0, 1.224, 1.65, 0.35, 0.097, 0.096)
    const bin = 0.55 + g.lv(6, m) * 0.027
    p(7, 0x243640, 0, 0.394, 0.639, bin + 0.02, 0.439, 0.59)
    p(7, 0x455959, 0, 0.479, 0.648, bin, 0.181, 0.574)
    p(7, black, 0, 0.575, 0.619, bin + 0.055, 0.102, 0.467)
    for (let k = -2; k <= 2; k++)
      p(4, 0x20323b, k * 0.082, 0.404, 0.932, 0.036, 0.232, 0.022)
    bars.put(2, black, 0, 1.151, 1.617, 0.062, 0.62, 0.062, 0, 0, Math.PI / 2)
    bars.put(7, cream, 0, 1.27, 1.654, 0.121, 0.022, 0.077)
    // Bowden cable curves along one side of the handle.
    for (let i = 0; i < 8; i++) {
      const f = (i + 0.5) / 8
      bars.put(
        2,
        black,
        0.272 - 0.14 * Math.sin(f * Math.PI),
        0.472 + 0.661 * f,
        0.392 + 1.17 * f,
        0.023,
        0.182,
        0.023,
        1.058,
        0,
        0.27 * Math.cos(Math.PI * f),
      )
    }
    p(4, black, 0, 0.59, 0.55, bin - 0.06, 0.03, 0.28)
    p(4, steel, 0, 0.533, 0.768, bin * 0.46, 0.037, 0.032)
    for (const side of [-1, 1]) {
      p(4, paint, (side * (bin - 0.055)) / 2, 0.583, 0.55, 0.055, 0.067, 0.32)
      p(4, cream, side * 0.259, 0.779, -0.29, 0.048, 0.035, 0.079)
    }
  } else if (cab) {
    p(7, paint, 0, 0.45, 0.29, 1.135, 0.46, 1.02)
    p(7, 0x323b42, 0, 0.642, 0.293, 0.932, 0.146, 0.837)
    p(7, 0x61402b, 0, 0.865, 0.312, 0.59, 0.126, 0.528)
    p(7, 0xb66a35, 0, 1.05, 0.49, 0.56, 0.42, 0.128, -0.14)
    for (const side of [-1, 1])
      p(7, black, side * 0.293, 0.97, 0.359, 0.094, 0.121, 0.419)
    p(12, 0x171e2a, 0, 1.137, 0.013, 0.463, 0.54, 0.463, 0.37)
    p(4, black, 0, 0.75, 0.315, 0.65, 0.2, 0.59)
    p(4, dark, 0, 0.98, 0.59, 0.67, 0.6, 0.18, -0.14)
    p(2, black, 0, 0.89, -0.09, 0.07, 0.49, 0.07, 0.37)
    p(2, dark, 0, 1.1, 0, 0.43, 0.055, 0.43, 0.37)
    if (m >= 7)
      for (let s of [-1, 1])
        p(0, dark, s * 0.47, 1.215, 0.62, 0.076, 1.59, 0.08)
    if (m === 7 || m === 9) {
      p(4, dark, 0, 1.94, 0.29, 1.3, 0.091, 1.13)
      p(7, paint, 0, 2, 0.29, 1.34, 0.169, 1.2)
      for (const side of [-1, 1]) {
        p(7, cream, side * 0.455, 2.09, 0.255, 0.054, 0.017, 0.83)
        p(2, dark, side * 0.486, 1.448, -0.12, 0.067, 1.04, 0.067, 0.076)
      }
      for (const side of [-1, 1]) {
        p(4, cream, side * 0.469, 2.061, -0.166, 0.18, 0.076, 0.113)
        p(4, dark, side * 0.564, 2.064, 0.32, 0.036, 0.032, 0.76)
      }
      if (m === 9) {
        p(2, steel, 0, 2.074, 0.31, 0.72, 0.041, 0.72)
        p(2, dark, 0, 2.094, 0.31, 0.65, 0.043, 0.65)
      } else {
        for (let j = -1; j <= 1; j++)
          p(4, dark, 0, 2.073, 0.44 + j * 0.105, 0.49, 0.02, 0.06)
        p(2, black, 0.395, 2.107, 0.57, 0.253, 0.083, 0.253)
        p(2, 0xff9322, 0.395, 2.21, 0.57, 0.194, 0.164, 0.194)
      }
    }
  }
  let z = cab ? -0.48 : -0.05
  const hood = bot ? 0.972 : 0.735 * H,
    length = bot ? 1.005 : 0.739 * H
  p(7, black, 0, 0.535 * H, z, hood * 0.953, 0.398 * H, length * 0.965)
  p(7, deep, 0, 0.61 * H, z, hood, 0.119 * H, length)
  p(9, paint, 0, 0.681 * H, z, hood, 0.314 * H, length)
  p(7, paint, 0, 0.814 * H, z + 0.039, hood * 0.643, 0.059 * H, length * 0.698)
  if (!bot) {
    for (const side of [-1, 1]) {
      p(
        7,
        accent,
        side * hood * 0.31,
        0.801 * H,
        z + 0.048,
        0.047,
        0.032,
        length * 0.6,
        0,
        0,
        -side * 0.26,
      )
      for (let k = -1; k <= 1; k++)
        p(
          4,
          0x25373b,
          side * hood * 0.481,
          0.555 * H,
          z + k * 0.105,
          0.039,
          0.121 * H,
          0.048,
          -0.29,
        )
    }
    p(7, black, 0, 0.606 * H, z - length * 0.478, hood * 0.68, 0.188 * H, 0.079)
    for (let i = -3; i <= 3; i++)
      p(
        4,
        steel,
        i * hood * 0.076,
        0.601 * H,
        z - length * 0.521,
        0.024,
        0.117 * H,
        0.018,
      )
  } else {
    for (const side of [-1, 1]) {
      const x = side * W * 0.344
      panel(9, deep, x, 0.381, 0, 0.87, 0.252, 0.888)
      panel(12, 0x49fcff, x, 0.512, 0, 0.742, 0.521, 0.742)
      panel(8, black, x, 0.451, 0, 0.548, 0.128, 0.548)
      if (m === 10) {
        panel(12, 0x5ecada, x, 0.529, 0, 0.481, 0.277, 0.481)
        panel(9, 0x84ffff, x, 0.554, 0, 0.271, 0.084, 0.271)
      }
      panel(
        9,
        paint,
        side * W * 0.175,
        0.467,
        0.193,
        0.98,
        0.262,
        0.417,
        0,
        side * 0.11,
      )
      panel(
        7,
        0xa2fffc,
        side * W * 0.178,
        0.6,
        0.18,
        0.587,
        0.024,
        0.053,
        0,
        side * 0.11,
      )
    }
  }
  if (m === 0 || m === 2 || m === 5 || m === 8) {
    p(2, dark, 0, 0.822 * H, z, 0.473, 0.11, 0.473)
    p(2, black, 0, 0.866 * H, z, 0.389, 0.04, 0.389)
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      motor.put(
        4,
        k % 2 ? steel : cream,
        0.102 * Math.cos(a),
        0,
        0.102 * Math.sin(a),
        0.117,
        0.019,
        0.038,
        0,
        0.38 - a,
      )
    }
    motor.put(2, paint, 0, 0.019, 0, 0.125, 0.039, 0.125)
    motor.put(2, cream, 0, 0.04, 0, 0.068, 0.012, 0.068)
  } else
    for (let i = -2; i <= 2; i++)
      p(
        4,
        bot ? 0x55fafa : dark,
        0,
        0.849 * H,
        z + i * 0.082,
        0.38,
        0.026,
        0.045,
      )
  if (m === 0) {
    // Two enamel cheeks on the hand reel and a wide brass drive belt.
    for (const side of [-1, 1]) {
      p(7, deep, side * 0.381, 0.46, -0.452, 0.106, 0.18, 0.345, 0.29)
      p(7, paint, side * 0.43, 0.323, -0.548, 0.086, 0.191, 0.339, 0.86)
      p(
        2,
        0xffc954,
        side * 0.471,
        0.24,
        -0.648,
        0.112,
        0.041,
        0.112,
        0,
        0,
        Math.PI / 2,
      )
    }
    p(12, 0xf7bc39, 0, 0.881, z, 0.441, 0.23, 0.441)
  } else if (m === 1) {
    // Twin removable battery cases with charge indicators.
    for (const side of [-1, 1]) {
      p(7, black, side * 0.48, 0.546, 0.066, 0.243, 0.307, 0.562)
      p(9, cream, side * 0.48, 0.687, 0.071, 0.218, 0.153, 0.523)
      p(7, dark, side * 0.48, 0.757, 0.124, 0.132, 0.031, 0.253)
      for (let n = -1; n <= 1; n++)
        p(4, 0x65ff91, side * 0.48, 0.78, 0.124 + n * 0.071, 0.089, 0.019, 0.04)
    }
  } else if (m === 2) {
    for (const side of [-1, 1]) {
      p(
        2,
        black,
        side * 0.395,
        0.551,
        -0.157,
        0.243,
        0.358,
        0.243,
        0,
        0,
        -side * 0.63,
      )
      for (let f = 0; f < 4; f++)
        p(
          2,
          steel,
          side * (0.405 + f * 0.031),
          0.576 + f * 0.043,
          -0.157,
          0.284,
          0.025,
          0.284,
          0,
          0,
          -side * 0.63,
        )
      p(
        7,
        deep,
        side * 0.524,
        0.76,
        -0.157,
        0.221,
        0.083,
        0.232,
        0,
        0,
        -side * 0.63,
      )
    }
  } else if (m === 3) {
    for (const side of [-1, 1]) {
      p(2, dark, side * 0.534, 0.597, -0.021, 0.087, 0.959, 0.087, 1.18)
      p(2, dark, side * 0.534, 0.558, 0.41, 0.087, 0.58, 0.087, -0.11)
      p(7, paint, side * 0.524, 0.568, -0.102, 0.159, 0.161, 0.541, 0.38)
    }
    p(2, black, 0, 0.809, 0.419, 0.124, 1.17, 0.124, 0, 0, Math.PI / 2)
    for (let k = -2; k < 3; k++)
      p(4, 0xffcb38, k * 0.21, 0.864, 0.419, 0.111, 0.029, 0.094, 0, -0.28)
  } else if (m === 4) {
    for (const side of [-1, 1]) {
      panel(12, steel, side * W * 0.312, 0.521, 0, 0.463, 0.568, 0.463)
      panel(
        7,
        dark,
        side * W * 0.213,
        0.436,
        0.27,
        0.41,
        0.119,
        0.132,
        0,
        side * 0.39,
      )
    }
  } else if (m === 6 || m === 8) {
    for (const side of [-1, 1]) {
      p(2, dark, side * 0.438, 1.101, 0.72, 0.081, 1.14, 0.081, 0.145)
      p(2, steel, side * 0.438, 1.413, 0.766, 0.093, 0.108, 0.093, 0.145)
    }
    p(2, black, 0, 1.642, 0.8, 0.104, 0.959, 0.104, 0, 0, Math.PI / 2)
    p(7, paint, 0, 1.642, 0.796, 0.573, 0.124, 0.12)
  }
  if (m === 5 || m === 7 || m === 9) {
    p(2, black, 0.421, 1.08, -0.432, 0.102, 0.711, 0.102)
    p(2, steel, 0.421, 1.17, -0.432, 0.142, 0.342, 0.142)
    p(2, dark, 0.421, 1.432, -0.432, 0.131, 0.049, 0.131)
    p(2, 0x768593, 0.421, 1.458, -0.432, 0.082, 0.011, 0.082)
  }
  if (cab) {
    for (const side of [-1, 1]) {
      p(7, 0xf6b931, side * 0.303, 0.965, -0.962, 0.183, 0.127, 0.094)
      p(7, 0xffffda, side * 0.303, 0.97, -1.01, 0.142, 0.083, 0.028)
    }
    p(7, steel, 0, 0.451, -0.99, 1.036, 0.125, 0.131)
  }
  if (bot) {
    // A recessed optical panel with twin lenses facing the lawn.
    p(7, 0x202c48, 0, 0.694, -0.507, 0.659, 0.228, 0.141)
    for (const side of [-1, 1]) {
      p(
        8,
        0x6bffff,
        side * 0.172,
        0.716,
        -0.566,
        0.117,
        0.049,
        0.117,
        Math.PI / 2,
      )
      p(7, 0x27b9d0, side * 0.402, 0.73, 0.012, 0.079, 0.051, 0.547)
    }
  }
  if (m === 11) {
    p(12, 0x62edff, 0, 0.871, 0.053, 0.564, 0.54, 0.564)
    p(9, deep, 0, 0.902, 0.045, 0.498, 0.154, 0.498)
    p(5, 0x82ffff, 0, 1.026, 0.055, 0.258, 0.241, 0.258)
  }
  if (m === 10) {
    p(4, black, 0, 0.933, 0.28, 0.651, 0.262, 0.188)
    p(4, 0x207e9b, 0, 1.062, 0.28, 0.54, 0.018, 0.061)
  } else if (!bot && g.lv(22))
    p(1, 0x5eedff, 0, 0.99, 0.305, 0.255, 0.255, 0.255)
  if (g.lv(25)) panel(4, steel, 0, 0.25, -0.6, W * 0.7, 0.18, 0.32)
  if (g.p.xp[m] >= 108000) p(3, 0xffc522, 0, 0.99, z, 0.2, 0.3, 0.2)
  const roller = new T.Group()
  if (m === 0) {
    // Segments follow a helix between the two end plates. The reel turns
    // by ground distance, independently of the motor cooling fan.
    const reel = new Build()
    const shaft = W * 0.74
    reel.put(2, dark, 0, 0, 0, 0.122, shaft, 0.122, 0, 0, Math.PI / 2)
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 8; i++) {
        const a = (k * Math.PI * 2) / 3 + 0.26 * i
        reel.put(
          0,
          k === 0 ? 0xffc327 : steel,
          shaft * ((i + 0.5) / 8 - 0.5),
          Math.sin(a) * 0.122,
          Math.cos(a) * 0.122,
          shaft * 0.139,
          0.031,
          0.034,
          -a,
          0,
          Math.atan((0.083 * 0.26 * 8) / shaft),
        )
      }
    }
    roller.add(reel.group())
    roller.position.set(0, 0.215, -0.676)
    chassis.add(roller)
    for (const side of [-1, 1])
      p(
        2,
        paint,
        side * shaft * 0.5,
        0.213,
        -0.676,
        0.212,
        0.04,
        0.212,
        0,
        0,
        Math.PI / 2,
      )
  }
  if (m === 1) p(4, cream, 0, 0.58, 0.47, 0.44, 0.17, 0.39)
  if (m === 2 || m === 8)
    for (let side of [-1, 1])
      p(2, steel, side * 0.38, 0.73, 0.21, 0.13, 0.64, 0.13)
  if (m === 3)
    for (let i = -4; i <= 4; i++)
      p(4, steel, i * 0.18, 0.239, -0.52, 0.074, 0.117, 0.43, 0.38)
  if (m === 4 || m === 9)
    for (let i of [-1, 1])
      panel(2, dark, i * W * 0.312, 0.437, 0, 0.42, 0.19, 0.42)
  if (m === 8) {
    const p = panel
    for (const side of [-1, 1]) {
      const span = W * 0.5 - 0.62
      p(
        2,
        dark,
        side * (0.54 + span * 0.5),
        0.295,
        -0.548,
        0.238,
        span,
        0.238,
        0,
        0,
        Math.PI / 2,
      )
      p(4, paint, side * (W * 0.5 - 0.072), 0.296, -0.56, 0.09, 0.34, 0.36)
    }
  }
  if (m === 11) {
    for (const side of [-1, 1]) {
      const x = side * W * 0.344
      panel(2, 0x392e68, x, 0.417, 0.036, 0.59, 0.078, 0.59)
      panel(2, 0x52becb, x, 0.527, 0.036, 0.314, 0.041, 0.314)
      panel(5, 0x9fffff, x, 0.586, 0.036, 0.217, 0.137, 0.217)
    }
    for (let i = -3; i <= 3; i++)
      panel(5, 0x72ffff, i * W * 0.108, 0.45, -0.34, 0.2, 0.18, 0.32)
  }
  if (g.lv(17))
    for (let s of [-1, 1])
      p(4, 0xfa4242, s * 0.37, 0.396, -0.49, 0.098, 0.156, 0.244)
  if (m < 5) {
    // Reinforced discharge chute, deck rivets and handle crossbar.
    panel(4, dark, W * 0.44, 0.255, 0.08, 0.22, 0.186, 0.32, 0, -0.19, 0.22)
    panel(4, paint, W * 0.43, 0.34, 0.08, 0.24, 0.08, 0.31, 0, -0.19, 0.22)
    bars.put(2, steel, 0, 0.94, 1.24, 0.038, 0.65, 0.038, 0, 0, Math.PI / 2)
    for (const side of [-1, 1]) {
      p(2, cream, side * 0.235, 0.55, 0.705, 0.041, 0.043, 0.041)
      bars.put(4, steel, side * 0.318, 1.087, 1.48, 0.074, 0.059, 0.055, 0.98)
    }
  }
  // Flex around the two brackets at the back of the deck. The collector
  // stays rigidly attached to the frame rather than following the grip.
  const handle = new T.Group()
  if (m < 5) {
    const grip = bars.group()
    handle.position.set(0, 0.346, 0.342)
    grip.position.copy(handle.position).multiplyScalar(-1)
    handle.add(grip)
    handle.scale.z = 1.1
    chassis.add(handle)
    for (const side of [-1, 1])
      p(
        2,
        steel,
        side * 0.315,
        0.346,
        0.342,
        0.12,
        0.085,
        0.12,
        0,
        0,
        Math.PI / 2,
      )
  }
  const fan = motor.group()
  fan.position.set(0, 0.89 * H, z)
  // Show a rising layer of clippings inside the collector in place of a HUD label.
  const fill = new T.Group()
  if (m < 5 && !g.relax && !g.lv(21)) {
    const pile = new Build()
    const bin = 0.46 + g.lv(6, m) * 0.027
    for (let i = 0; i < 7; i++)
      pile.put(
        5,
        [0x9ed842, 0x63b13c, 0xb6dd42][i % 3],
        ((i % 4) - 1.5) * bin * 0.245,
        0.068,
        i < 4 ? -0.05 : 0.05,
        bin * 0.41,
        0.14 + (i % 3) * 0.02,
        0.174,
        0,
        i,
      )
    fill.add(pile.group())
    fill.position.set(0, 0.605, 0.554)
    chassis.add(fill)
  }
  const parts = mechanism(m, W)
  if (parts) (m === 11 ? deck : chassis).add(parts.mesh)
  deck.add(shell.group())
  chassis.add(b.group(), fan, deck)
  group.add(chassis)
  return {
    group,
    chassis,
    wheels,
    blades,
    fan,
    fill,
    roller,
    handle,
    width: W,
    deck,
    parts,
    drive(distance: number, yaw: number, steer: number, width: number) {
      // Only the cutting heads extend. Keep tires and sensor housing rigid.
      deck.scale.x = width / W
      for (const wheel of wheels) {
        const travel = distance + wheel.position.x * yaw
        wheel.rotation.order = 'YXZ'
        wheel.rotation.y = wheel.userData.front ? steer * 0.048 : 0
        wheel.rotation.x -= travel / wheel.userData.radius
      }
      roller.rotation.x -= distance / 0.098
    },
  }
}
// The helper hovers directly over its own cut radius. All four rotors
// share a draw, including on the industrial and energy machines.
export function helperDrone() {
  const body = new Build()
  body.put(2, dark, 0, -0.11, 0, 0.53, 0.12, 0.53)
  body.put(4, 0xffb630, 0, 0, 0, 0.41, 0.23, 0.54)
  body.put(4, black, 0, 0.045, -0.24, 0.31, 0.12, 0.087)
  body.put(4, 0x7bf8ff, 0, 0.076, -0.28, 0.17, 0.07, 0.032)
  body.put(2, cream, 0, 0.13, 0, 0.157, 0.033, 0.157)
  const hubs = new T.InstancedMesh(geos[0], material, 4)
  const positions: T.Vector3[] = []
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      body.put(
        0,
        dark,
        x * 0.19,
        -0.024,
        z * 0.19,
        0.08,
        0.06,
        0.32,
        0,
        (x * z * Math.PI) / 4,
      )
      body.put(2, black, x * 0.28, 0.006, z * 0.28, 0.115, 0.092, 0.115)
      hubs.setColorAt(positions.length, new T.Color(steel))
      positions.push(new T.Vector3(x * 0.28, 0.075, z * 0.28))
    }
  const root = body.group(),
    rotor = new T.Object3D()
  root.add(hubs)
  rotor.scale.set(0.36, 0.026, 0.049)
  function pose(t: number) {
    for (let i = 0; i < 4; i++) {
      rotor.position.copy(positions[i])
      rotor.rotation.y = i + (i === 0 || i === 3 ? 1 : -1) * t * 20
      rotor.updateMatrix()
      hubs.setMatrixAt(i, rotor.matrix)
    }
    hubs.instanceMatrix.needsUpdate = true
  }
  return { root, pose }
}

export function landscape(g: Game, f: Field) {
  let b = new Build(),
    p = b.put,
    s = new Build(),
    h = f.half,
    w = f.world,
    [, ground, leaf, wood] = worlds[w],
    R = rng(f.seed),
    trees: T.Group[] = [],
    repair: T.Group[] = []
  if (g.season === 2 && w < 5) leaf = 0xf89535
  p(0, ground, 0, -0.126, 0, h * 2, 0.25, h * 2)
  function tree(x: number, z: number, r: number, pine = false, out = false) {
    const t = out ? b : new Build(),
      q = t.put
    const u = out ? x : 0,
      v = out ? z : 0
    if (out)
      s.put(6, 0x133f26, x + 0.43 * r, -0.143, z - 0.38 * r, 3.25 * r, 1, 3 * r)
    const palette = gardenTree(q, p, u, v, r, x, z, w, f.seed, leaf, pine, out)
    if (!out) {
      const group = t.group()
      for (const child of group.children) {
        const mesh = child as T.InstancedMesh
        mesh.material = canopyMaterial(mesh.material as T.Material)
      }
      group.position.set(x, 0, z)
      group.userData = { x, z, r, palette, impact: -10, dir: 0 }
      trees.push(group)
    }
  }
  for (let o of f.obstacles) {
    const { x, z, r, type } = o
    s.put(
      2,
      0x113526,
      x + 0.31 * r,
      0.013,
      z + 0.17 * r,
      2.7 * r,
      0.01,
      2.1 * r,
    )
    if (type === 'tree' || type === 'pine') tree(x, z, r, type === 'pine')
    else if (type === 'pool') {
      p(2, 0xe6ce8b, x, 0.02, z, 2 * r, 0.08, 2 * r)
      p(2, 0x5eddd8, x, 0.073, z, r * 1.85, 0.05, r * 1.85)
      p(2, 0x269fb4, x, 0.095, z, r * 1.53, 0.011, r * 1.53)
      for (let j = 0; j < 5; j++) {
        const a = j * 0.32
        p(
          5,
          0xb3bc9b,
          x + Math.cos(a) * r,
          0.14,
          z - Math.sin(a) * r,
          0.33,
          0.25,
          0.31,
        )
      }
      for (let i = 0; i < 9; i++)
        p(
          2,
          i % 2 ? 0xa4edff : 0x67b944,
          x + (R() - 0.5) * r,
          0.104,
          z + (R() - 0.5) * r,
          0.25,
          0.01,
          i % 2 ? 0.035 : 0.23,
        )
    } else if (type === 'gem')
      for (let j = 0; j < 4; j++)
        p(
          3,
          j % 2 ? 0x82f7ff : 0xaf84ff,
          x + R() - 0.5,
          0.62,
          z + R() - 0.5,
          0.75,
          1.2 + R(),
          0.75,
          R() - 0.5,
        )
    else if (type === 'pillar')
      for (let j = 0; j < 4; j++)
        p(
          4,
          0xd1ba91,
          x,
          0.25 + j * 0.45,
          z,
          j % 3 ? 1 : 1.32,
          0.48,
          j % 3 ? 1 : 1.32,
          0,
          j * 0.08,
        )
    else if (type === 'bale')
      p(2, 0xf4b749, x, 0.7, z, 1.5, 1.38, 1.5, 0, 0, 1.57)
    else if (type === 'hedge') p(4, leaf, x, 0.56, z, 1.6, 1.18, 1.26)
    else
      for (let j = 0; j < 4; j++)
        p(
          5,
          j % 2 ? 0x8e9695 : 0xc1bdb1,
          x + Math.sin(j * 4) * r * 0.5,
          r * 0.26,
          z + Math.cos(j * 4) * r * 0.5,
          r,
          r * (0.5 + R() * 0.54),
          r,
          0,
          j,
        )
  }
  if (!g.endless) {
    p(
      0,
      w === 7 ? 0x42c3d7 : g.season === 3 ? 0xddebee : 0x89c558,
      0,
      -0.35,
      0,
      230,
      0.4,
      230,
    )
    for (let side of [-1, 1]) {
      for (let i = -h; i <= h; i += 1) {
        for (let k = 0; k < 2; k++) {
          const x = k ? side * (h + 0.22) : i,
            z = k ? i : side * (h + 0.22)
          const y = !k && side === 1 ? 0.55 : 1
          p(4, wood, x, y * 0.48, z, 0.19, y, 0.19)
          p(3, cream, x, y + 0.05, z, 0.26, 0.16, 0.26)
          if (i < h)
            for (let j of [0.23, 0.62])
              p(
                0,
                wood,
                x + (k ? 0 : 0.5),
                y * j,
                z + (k ? 0.5 : 0),
                k ? 0.115 : 1,
                0.165,
                k ? 1 : 0.115,
              )
          if (R() < 0.52) {
            let X = x + (k ? side * 0.92 : 0),
              Z = z + (k ? 0 : side * 0.86)
            s.put(6, 0x164328, X + 0.18, -0.142, Z - 0.15, 1.68, 1, 1.48)
            p(1, leaf, X, 0.333, Z, 1.46, 0.96, 1.38)
            for (let a = 0; a < 5; a++)
              p(
                5,
                [cream, 0xff6c66, 0xffc73d][a % 3],
                X + R() - 0.5,
                0.758,
                Z + R() - 0.5,
                0.19,
                0.15,
                0.19,
              )
          }
        }
      }
      for (let i = -h - 5; i < h + 7; i += 3.5)
        tree(side * (h + 3 + R() * 3), i, 1 + R(), w === 9, true)
    }
    for (let i = -h - 6; i < h + 6; i += 3)
      tree(i, -h - 4 - R() * 4, 1 + R(), w === 9, true)
    for (let i = -h - 4; i < h + 4; i++) {
      const shift = Math.sin(i * 23 + f.seed)
      p(
        4,
        i % 2 ? 0xecc693 : 0xf2d1a3,
        i,
        -0.053,
        h + 2.6 + 0.039 * shift,
        0.955,
        0.17,
        1.14,
        0,
        shift * 0.04,
      )
      s.put(
        4,
        0x624223,
        i + 0.043,
        -0.089,
        h + 2.55 + 0.039 * shift,
        0.974,
        0.11,
        1.16,
        0,
        shift * 0.04,
      )
      for (let j = 0; j < 3; j++) {
        const x = i + R(),
          z = h + 3.6 + R() * 6
        s.put(6, 0x164328, x + 0.15, -0.142, z - 0.14, 1.71, 1, 1.52)
        p(1, j % 2 ? leaf : 0x42874a, x, 0.04, z, 1.56, 0.93, 1.42)
        p(5, j % 2 ? 0xff8673 : cream, x, 0.51, z, 0.18, 0.19, 0.18)
      }
      if (i % 3 === 0) tree(i, h + 6 + R() * 3, 1 + R() * 0.32, false, true)
    }
    const flowers = rng(f.seed + 78)
    for (let i = 0; i < Math.round(7 * h); i++) {
      const x = (flowers() - 0.5) * h * 2,
        z = h + 1.03 + (flowers() - 0.5) * 0.7
      const color = [0xff7462, 0xffc632, 0xfff5d6, 0xff9ebd][i % 4]
      const y = 0.68 + flowers() * 0.36
      p(2, 0x518142, x, y - 0.2, z, 0.036, 0.4, 0.036)
      p(1, color, x, y, z, 0.194, 0.14, 0.194)
      p(1, 0xffeb89, x, y + 0.072, z, 0.087, 0.057, 0.087)
    }
    let z = -h - 2.5
    p(4, w === 4 ? 0xcf5039 : cream, 0, 1.39, z, 4.6, 2.89, 3.7)
    for (let side of [-1, 1]) {
      p(
        4,
        w === 6 ? dark : 0xc4573c,
        side * 1.23,
        3.26,
        z,
        3,
        0.25,
        4.5,
        0,
        0,
        -side * 0.42,
      )
      p(4, 0x62abd0, side * 1.35, 1.53, z + 1.86, 0.84, 0.97, 0.12)
      p(0, cream, side * 1.35, 1.53, z + 1.95, 0.07, 1, 0.08)
    }
    p(4, wood, 0, 1, z + 1.89, 1, 2, 0.15)
    if (w === 6) {
      for (let a of [-1, 1])
        p(2, 0xdd3e21, a * 1.6, 1.7, -h - 0.46, 0.28, 3.6, 0.28)
      p(4, dark, 0, 3.5, -h - 0.46, 4.7, 0.32, 0.49)
    }
    if (g.p.mode === 4) {
      for (let i = 0; i < 4; i++) {
        let a = new Build(),
          q = a.put
        if (!i)
          for (let j = -h + 1; j < h; j++)
            q(4, 0xded5ba, 0.34 * Math.sin(j), 0.02, j, 1.16, 0.05, 0.88)
        if (i === 1)
          for (let j of [-1, 1]) {
            q(4, wood, j * 3, 0.51, -h - 0.86, 2.4, 0.2, 0.83)
            q(4, wood, j * 3, 0.84, -h - 1.26, 2.4, 0.86, 0.14)
          }
        if (i === 2)
          for (let j = -h; j < h; j++)
            q(1, 0xff8f9d, h + 0.55, 0.77, j, 0.54, 0.55, 0.52)
        if (i === 3)
          for (let j = -h; j < h; j += 3) {
            q(2, dark, -h - 0.35, 1, j, 0.14, 2, 0.14)
            q(1, 0xffd166, -h - 0.35, 2, j, 0.6, 0.7, 0.6)
          }
        repair.push(a.group())
      }
    }
  }
  const root = new T.Group(),
    fixed = b.group(),
    shadows = s.group(true)
  root.position.set(f.offsetX, 0, f.offsetZ)
  root.add(fixed, shadows, ...trees, ...repair)
  const cull = scenery(f.offsetX, f.offsetZ, fixed, shadows)
  return { root, trees, repair, shadows, cull }
}
