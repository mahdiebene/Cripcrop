import * as T from 'three'
import { rng } from './data.ts'

type Part = (
  kind: number,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx?: number,
  ry?: number,
  rz?: number,
) => void
const focus = new T.Vector4()
export function canopyWindow(x: number, z: number, w: number, angle: number) {
  focus.set(x, z, w, angle)
}
// Cut a small, feathered opening through foliage on the camera sightline.
// The tree keeps its height, trunk and silhouette as the mower goes behind it.
const foliageMaterials = new Map<T.Material, T.Material>()
export function canopyMaterial(base: T.Material) {
  const previous = foliageMaterials.get(base)
  if (previous) return previous
  const m = base.clone()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.focus = { value: focus }
    shader.vertexShader =
      'varying vec3 plant;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      plant=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`,
      )
    shader.fragmentShader =
      'varying vec3 plant; uniform vec4 focus;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      vec2 eye=plant.xz-focus.xy;
      if(eye.y>-.35 && plant.y>.54){
         eye.y-=(plant.y-.39)*focus.w;
         vec2 extent=vec2(focus.z+.3,1.18);
         float edge=length(eye/extent);
         float grain=fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)));
         if(edge<.915+.108*grain)discard;
      }`,
      )
  }
  foliageMaterials.set(base, m)
  return m
}
// Height, irregular branch spacing and foliage variations are stable for
// each tree and independent of the lawn's grass and collectible generator.
export function gardenTree(
  q: Part,
  base: Part,
  u: number,
  v: number,
  r: number,
  x: number,
  z: number,
  world: number,
  seed: number,
  leaf: number,
  pine: boolean,
  out: boolean,
) {
  const random = rng((seed * 4317 + Math.floor(43891 * x + z * 11587)) >>> 0)
  const cherry =
    world === 6 ||
    world === 5 ||
    world === 12 ||
    (world === 0 && x < -2 && z > 0)
  const tropical = world === 7
  const gold = world === 8 || leaf === 0xf89535
  const apple =
    !pine && !tropical && !cherry && (world === 0 || world === 1 || world === 4)
  const cool = world === 11 || world === 13
  const shade = cherry
    ? [0x943f63, 0xdd6282, 0xf68fa0, 0xffb9bd, 0xffe2c9]
    : gold
      ? [0x963c26, 0xd65118, 0xf1831b, 0xffb41f, 0xffde67]
      : pine
        ? [0x154852, 0x1e6d68, 0x4b9d79, 0xc6e0ea, 0xfffbf4]
        : cool
          ? [0x273765, 0x584796, leaf, 0xb996f6, 0xffccef]
          : tropical
            ? [0x16604a, 0x209762, 0x43b851, 0x86d946, 0xc9f868]
            : [0x113e35, 0x186344, 0x329345, 0x6cbc38, 0xbbdf55]
  const twist = random() * 6.28
  const c = (i: number) => shade[i]
  const wood = 0x80452e
  const put: Part = (type, col, a, b, d, w, h, l, p, y, t) =>
    q(type, col, u + a * r, b * r, v + d * r, w * r, h * r, l * r, p, y, t)
  if (!out) {
    base(2, 0x815238, x, 0.045, z, 1.94 * r, 0.092, 1.94 * r)
    base(2, 0x473828, x, 0.091, z, 1.8 * r, 0.026, 1.8 * r)
    for (let j = 0; j < 10; j++) {
      const a = j * 0.628 + twist,
        dx = Math.cos(a),
        dz = Math.sin(a)
      base(
        5,
        j % 3 === 0 ? 0xe2c599 : 0xbd946e,
        x + 0.885 * r * dx,
        0.111,
        z + 0.885 * r * dz,
        0.32 * r,
        0.207 * r,
        0.24 * r,
        0,
        -a,
      )
      base(
        5,
        j % 2 ? 0x418235 : 0x6ca630,
        x + 0.626 * r * dx,
        0.137,
        z + 0.626 * r * dz,
        0.59 * r,
        0.277 * r,
        0.5 * r,
      )
      if (j % 2 === 0)
        base(
          11,
          0xb8d943,
          x + 0.623 * r * dx,
          0.269 * r,
          z + 0.623 * r * dz,
          0.58 * r,
          0.169 * r,
          0.282 * r,
          0,
          -a,
          0.61,
        )
      if (j % 3 === 0) {
        base(
          2,
          0xffebad,
          x + 0.76 * r * dx,
          0.295 * r,
          z + 0.76 * r * dz,
          0.087 * r,
          0.266 * r,
          0.087 * r,
        )
        base(
          5,
          j % 2 ? 0xff9535 : 0xf05233,
          x + 0.76 * r * dx,
          0.436 * r,
          z + 0.76 * r * dz,
          0.278 * r,
          0.18 * r,
          0.278 * r,
        )
      }
    }
  }
  for (let i = 0; i < (out ? 1 : 5); i++) {
    if (!out)
      put(
        5,
        wood,
        0.302 * Math.cos(twist + i * 1.257),
        0.263,
        0.302 * Math.sin(twist + i * 1.257),
        0.76,
        0.46,
        0.26,
        0,
        -twist - i * 1.257,
        -0.38,
      )
  }
  put(2, wood, 0, 0.719, 0, 0.505, 1.38, 0.473, 0, twist, -0.085)
  put(2, 0x965334, 0.059, 1.444, 0, 0.341, 1.119, 0.373, 0, twist, 0.24)
  if (pine) {
    for (let i = 0; i < 4; i++) {
      const radius = 2.42 - i * 0.423
      put(3, c(i % 2), 0, 1.407 + i * 0.588, 0, radius, 1.62, radius, 0, i)
      put(
        3,
        c(3),
        0,
        1.63 + i * 0.588,
        0,
        radius * 0.959,
        1.4,
        radius * 0.959,
        0,
        i + 0.05,
      )
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + i + twist
        put(
          5,
          c(k % 2 === 0 ? 4 : 3),
          radius * 0.382 * Math.cos(a),
          1.103 + i * 0.588,
          radius * 0.382 * Math.sin(a),
          0.895 - i * 0.11,
          0.51,
          0.69,
          0,
          -a,
          -0.32,
        )
      }
    }
  } else if (tropical) {
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628 + twist
      const h = i % 2 === 0 ? 2.46 : 2.13
      put(
        11,
        c(2 + (i % 2)),
        0.723 * Math.cos(a),
        h,
        0.723 * Math.sin(a),
        1.88,
        0.47,
        0.739,
        0,
        -a,
        0.3,
      )
      put(
        11,
        c(1 + (i % 2)),
        1.369 * Math.cos(a),
        h - 0.177,
        1.369 * Math.sin(a),
        1.31,
        0.28,
        0.624,
        0,
        -a,
        -0.96,
      )
    }
    for (let k = 0; k < 4; k++)
      put(
        5,
        0xb66f2d,
        0.254 * Math.sin(k * 1.57),
        1.899,
        0.254 * Math.cos(k * 1.57),
        0.419,
        0.47,
        0.42,
      )
  } else {
    const size = 0.882 + random() * 0.209
    const count = out ? 6 : 8
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + twist
      const ca = Math.cos(a),
        sa = Math.sin(a)
      const arc = (i % 3) * 0.134
      if (i < 4)
        put(
          2,
          0x9a5838,
          0.372 * ca,
          1.367 + arc,
          0.372 * sa,
          0.222,
          1.317,
          0.209,
          0,
          -a,
          -0.88,
        )
      const rad = (i < 4 ? 0.994 : 0.722) * size
      const px = ca * rad,
        pz = sa * rad
      const h = 1.894 + random() * 0.273 + (i >= 4 ? 0.53 : 0)
      const tone = i < 4 ? 1 : 2
      put(10, c(tone), px, h, pz, 1.627, 1.294, 1.497, 0, a)
      put(
        10,
        c(tone + 1),
        px + 0.144 * ca,
        h + 0.332,
        pz + 0.194 * sa,
        1.241,
        1.145,
        1.23,
        0.32,
        a,
        0.24,
      )
      if (!out) {
        const n = apple || cherry ? 3 : 2
        for (let j = 0; j < n; j++) {
          const b = a - 0.775 + j * 0.76,
            dx = Math.cos(b),
            dz = Math.sin(b)
          const lx = px + dx * 0.563,
            lz = pz + dz * 0.563
          const hy = h + 0.569 + (j % 2) * 0.147
          put(11, c(4), lx, hy, lz, 0.462, 0.153, 0.264, 0, -b, 0.444)
          put(
            11,
            c(3),
            lx - 0.117 * dx,
            hy + 0.038,
            lz - 0.117 * dz,
            0.291,
            0.146,
            0.212,
            0.17,
            -b + 1,
            0.684,
          )
          if (apple && j === 1 && sa > -0.88) {
            const bx = px + 0.39 * ca,
              by = h + 0.808,
              bz = pz + 0.37 * sa + 0.244
            put(
              5,
              random() > 0.24 ? 0xff321e : 0xff9229,
              bx,
              by,
              bz,
              0.341,
              0.374,
              0.33,
            )
            put(
              11,
              0xffdf98,
              bx - 0.074,
              by + 0.108,
              bz + 0.078,
              0.087,
              0.083,
              0.076,
            )
            put(
              11,
              0x296335,
              bx + 0.103,
              by + 0.196,
              bz,
              0.254,
              0.094,
              0.139,
              0,
              0.449,
              0.386,
            )
          }
          if (cherry) put(5, 0xffeee1, lx, hy + 0.03, lz, 0.243, 0.157, 0.21)
        }
      }
    }
    put(10, c(2), 0, 2.61, 0, 1.96, 1.844, 1.987, 0, twist)
    for (let k = 0; k < 4; k++) {
      const a = twist + k * 1.571
      put(
        10,
        c(3),
        Math.cos(a) * 0.395,
        3.056 + random() * 0.134,
        Math.sin(a) * 0.403,
        1.25,
        0.92,
        1.213,
        0,
        a,
      )
    }
    if (!out)
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4 + twist,
          d = 0.214 + random() * 0.739
        const px = d * Math.cos(a),
          pz = d * Math.sin(a),
          h = 3.78 - d * 0.399
        put(11, c(4), px, h, pz, 0.456, 0.149, 0.275, 0.31, -a, -0.337)
        put(
          11,
          c(4),
          px - 0.11,
          h + 0.05,
          pz - 0.09,
          0.316,
          0.09,
          0.234,
          -0.1,
          -a + 1,
          0.317,
        )
        if (apple && k % 4 === 0) {
          put(5, 0xff3623, px, h + 0.095, pz + 0.177, 0.337, 0.341, 0.321)
          put(
            11,
            0xffdda5,
            px - 0.079,
            h + 0.216,
            pz + 0.24,
            0.089,
            0.074,
            0.07,
          )
          put(
            11,
            0x255d29,
            px + 0.116,
            h + 0.256,
            pz + 0.134,
            0.243,
            0.09,
            0.133,
            0,
            0.41,
            0.466,
          )
        }
      }
  }
  return shade
}
