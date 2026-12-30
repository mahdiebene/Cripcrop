import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { machines, rng, worlds } from './data.ts'
import type { Field } from './field.ts'
import type { Game } from './game.ts'
import { scenery } from './scenery.ts'
import { mechanism } from './mechanisms.ts'
const geos = [
  new T.BoxGeometry(),
  new T.IcosahedronGeometry(0.55, 1),
  new T.CylinderGeometry(0.5, 0.5, 1, 12),
  new T.ConeGeometry(0.6, 1, 7),
  new RoundedBoxGeometry(1, 1, 1, 1, 0.17),
  new T.DodecahedronGeometry(0.58),
  new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
]
const material = new T.MeshStandardMaterial({
  roughness: 0.84,
  flatShading: true,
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
          shadow ? shade : material,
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
export function mower(g: Game) {
  const b = new Build(),
    p = b.put,
    m = g.m,
    paint =
      g.p.paint === 1 ? 0xffb61a : g.p.paint === 2 ? 0x48edff : machines[m][5],
    W = g.width
  const group = new T.Group(),
    chassis = new T.Group(),
    motor = new Build(),
    bars = new Build(),
    deck = new T.Group(),
    shell = m === 11 ? new Build() : b,
    panel = shell.put,
    wheels: T.Group[] = [],
    blades: T.Group[] = []
  let cab = m > 4 && m < 10,
    bot = m >= 10,
    H = cab ? 1.4 : 1
  panel(4, dark, 0, 0.19, 0, W * 0.95, 0.22, 0.92)
  panel(4, paint, 0, 0.31, 0, W * 0.91, 0.22, 0.88)
  panel(4, cream, 0, 0.368, -0.42, W * 0.68, 0.05, 0.038)
  const decks = m === 9 ? 3 : m >= 4 || g.lv(20) ? 2 : 1
  for (let j = 0; j < decks; j++) {
    let x = W * ((j + 0.5) / decks - 0.5),
      w = W / decks
    panel(2, dark, x, 0.17, -0.05, w, 0.15, w * 0.8)
    panel(2, paint, x, 0.258, -0.05, w * 0.97, 0.09, w * 0.78)
    let spin = new Build()
    for (let k = 0; k < 3 + (m % 3); k++)
      spin.put(
        4,
        k % 2 ? steel : cream,
        0,
        0,
        0,
        w,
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
        r = front > 0 ? 0.215 * H : 0.175 * H
      t.put(2, black, 0, 0, 0, r * 2, 0.165 * H, r * 2, 0, 0, Math.PI / 2)
      for (let k = 0; k < 12; k++) {
        let a = (k * Math.PI) / 6
        t.put(
          0,
          dark,
          0,
          Math.sin(a) * r,
          Math.cos(a) * r,
          0.17 * H,
          0.052,
          0.036,
          -a,
        )
      }
      for (let j = 0; j < 3; j++)
        t.put(
          2,
          [steel, cream, paint][j],
          side * (0.09 * H + j * 0.012),
          0,
          0,
          r * (1.32 - 0.4 * j),
          0.03,
          r * (1.32 - 0.4 * j),
          0,
          0,
          Math.PI / 2,
        )
      let wheel = t.group()
      wheel.position.set(side * Math.min(W * 0.42, 0.74), r, front * 0.373 * H)
      group.add(wheel)
      wheel.userData = { radius: r, front: front < 0 }
      wheels.push(wheel)
    }
    p(4, cream, side * 0.29, 0.438, -0.385, 0.15, 0.09, 0.07)
    if (m < 5) {
      bars.put(2, steel, side * 0.315, 0.78, 0.99, 0.054, 1.56, 0.054, 0.98)
      bars.put(2, black, side * 0.315, 1.164, 1.596, 0.071, 0.22, 0.071, 0.98)
    }
    if (g.lv(19)) panel(3, steel, side * W * 0.445, 0.35, 0, 0.24, 0.25, 0.34)
  }
  if (m < 5) {
    bars.put(2, black, 0, 1.215, 1.65, 0.093, 0.71, 0.093, 0, 0, Math.PI / 2)
    bars.put(4, paint, 0, 1.224, 1.65, 0.35, 0.097, 0.096)
    const bin = 0.55 + g.lv(6) * 0.027
    p(4, 0x314550, 0, 0.398, 0.55, bin, 0.38, 0.44)
    p(4, black, 0, 0.59, 0.55, bin - 0.06, 0.03, 0.28)
    p(4, steel, 0, 0.533, 0.768, bin * 0.46, 0.037, 0.032)
    for (const side of [-1, 1]) {
      p(4, paint, (side * (bin - 0.055)) / 2, 0.583, 0.55, 0.055, 0.067, 0.32)
      p(4, cream, side * 0.259, 0.779, -0.29, 0.048, 0.035, 0.079)
    }
  } else if (cab) {
    p(4, paint, 0, 0.45, 0.29, 1.135, 0.46, 1.02)
    p(4, black, 0, 0.75, 0.315, 0.65, 0.2, 0.59)
    p(4, dark, 0, 0.98, 0.59, 0.67, 0.6, 0.18, -0.14)
    p(2, black, 0, 0.89, -0.09, 0.07, 0.49, 0.07, 0.37)
    p(2, dark, 0, 1.1, 0, 0.43, 0.055, 0.43, 0.37)
    if (m >= 7)
      for (let s of [-1, 1])
        p(0, dark, s * 0.47, 1.215, 0.62, 0.076, 1.59, 0.08)
    if (m === 7 || m === 9) {
      p(4, dark, 0, 1.94, 0.29, 1.3, 0.091, 1.13)
      p(4, paint, 0, 2, 0.29, 1.27, 0.13, 1.1)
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
  p(4, black, 0, 0.518, z, 0.605 * H, 0.35 * H, 0.58 * H)
  p(4, paint, 0, 0.688 * H, z, 0.61 * H, 0.18, 0.6 * H)
  if (m === 0 || m === 2 || m === 5 || m === 8) {
    p(2, dark, 0, 0.79 * H, z, 0.425, 0.11, 0.425)
    p(2, black, 0, 0.856 * H, z, 0.33, 0.04, 0.33)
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
        0.795 * H,
        z + i * 0.082,
        0.38,
        0.026,
        0.045,
      )
  p(2, steel, 0.346, 0.62 * H, z + 0.14, 0.084, 0.35 * H, 0.084)
  p(2, dark, 0.346, 0.795 * H, z + 0.14, 0.102, 0.035, 0.102)
  if (m === 10) {
    p(4, black, 0, 0.997, 0.28, 0.651, 0.135, 0.188)
    p(4, 0x207e9b, 0, 1.062, 0.28, 0.54, 0.018, 0.061)
  } else if (bot || g.lv(22))
    p(1, 0x5eedff, 0, 0.99, 0.305, 0.255, 0.255, 0.255)
  if (g.lv(25)) panel(4, steel, 0, 0.25, -0.6, W * 0.7, 0.18, 0.32)
  if (g.mastery >= 3) p(3, 0xffc522, 0, 0.99, z, 0.2, 0.3, 0.2)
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
          k === 0 ? cream : steel,
          shaft * ((i + 0.5) / 8 - 0.5),
          Math.sin(a) * 0.083,
          Math.cos(a) * 0.083,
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
    roller.position.set(0, 0.213, -0.572)
    chassis.add(roller)
    for (const side of [-1, 1])
      p(
        2,
        paint,
        side * shaft * 0.5,
        0.213,
        -0.572,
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
    for (let i of [-1, 1]) p(2, dark, i * W * 0.312, 0.437, 0, 0.42, 0.19, 0.42)
  if (m === 8) {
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
      const x = side * W * 0.305
      panel(2, 0x392e68, x, 0.417, 0.036, 0.59, 0.078, 0.59)
      panel(2, 0x52becb, x, 0.453, 0.036, 0.314, 0.041, 0.314)
      panel(5, 0x9fffff, x, 0.51, 0.036, 0.217, 0.137, 0.217)
    }
    for (let i = -3; i <= 3; i++)
      panel(5, 0x72ffff, i * W * 0.108, 0.45, -0.34, 0.2, 0.18, 0.32)
  }
  if (g.lv(17))
    for (let s of [-1, 1])
      p(4, 0xfa4242, s * 0.37, 0.396, -0.49, 0.098, 0.156, 0.244)
  if (m < 5) {
    // Reinforced discharge chute, deck rivets and handle crossbar.
    p(4, dark, W * 0.44, 0.255, 0.08, 0.22, 0.186, 0.32, 0, -0.19, 0.22)
    p(4, paint, W * 0.43, 0.34, 0.08, 0.24, 0.08, 0.31, 0, -0.19, 0.22)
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
    const bin = 0.46 + g.lv(6) * 0.027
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
  if (shell !== b) deck.add(shell.group())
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
      if (m === 11) deck.scale.x = width / W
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
    q(2, brown, u, 1 * r, v, 0.4 * r, 2 * r, 0.43 * r)
    if (pine)
      for (let k = 0; k < 3; k++)
        q(
          3,
          k === 2 ? 0xf0fbff : leaf,
          u,
          (1.56 + k * 0.75) * r,
          v,
          (2.7 - k * 0.49) * r,
          1.87 * r,
          (2.7 - k * 0.49) * r,
        )
    else
      for (let i = 0; i < 6; i++) {
        let a = i * 2.51
        q(
          1,
          new T.Color(leaf).multiplyScalar(0.68 + i * 0.112).getHex(),
          u + Math.sin(a) * 0.655 * r,
          (1.59 + i * 0.225) * r,
          v + Math.cos(a) * 0.62 * r,
          1.79 * r,
          1.64 * r,
          1.7 * r,
        )
      }
    if (!out) {
      // Keep a visible stump and root circle when the canopy eases away.
      p(2, 0x965031, x, 0.22 * r, z, r * 0.81, 0.46 * r, r * 0.81)
      p(2, 0xe8ac6a, x, 0.46 * r, z, r * 0.65, 0.018, r * 0.65)
      p(2, 0xbe8549, x, 0.478 * r, z, r * 0.39, 0.01, r * 0.39)
      let group = t.group()
      group.position.set(x, 0, z)
      group.userData = { x, z, r }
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
