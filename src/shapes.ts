import * as T from 'three'

// Smooth formed panels. Each station sets height, radius and fore-aft offset.
function shell(stations: number[][], power: number, segments = 24) {
  const xyz: number[] = [],
    index: number[] = []
  const curve = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), power)
  for (const [y, r, z = 0] of stations) {
    const base = xyz.length / 3
    for (let k = 0; k < segments; k++) {
      const a = (k * Math.PI * 2) / segments
      xyz.push(curve(Math.sin(a)) * r, y, curve(Math.cos(a)) * r + z)
      if (base) {
        const i = base + k,
          j = base + ((k + 1) % segments)
        index.push(i - segments, j - segments, i, j - segments, j, i)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
export const apron = shell(
  [
    [-0.5, 0],
    [-0.5, 0.45],
    [-0.37, 0.493],
    [0.07, 0.5],
    [0.32, 0.48],
    [0.47, 0.426],
    [0.5, 0.36],
    [0.5, 0],
  ],
  0.54,
)
export const tire = shell(
  [
    [-0.5, 0],
    [-0.5, 0.36],
    [-0.42, 0.46],
    [-0.29, 0.491],
    [0, 0.5],
    [0.29, 0.491],
    [0.42, 0.46],
    [0.5, 0.36],
    [0.5, 0],
  ],
  1,
  20,
)
export const cowl = shell(
  [
    [-0.5, 0],
    [-0.5, 0.449],
    [-0.4, 0.49],
    [-0.19, 0.5],
    [0.18, 0.464, 0.026],
    [0.38, 0.403, 0.058],
    [0.49, 0.314, 0.076],
    [0.5, 0, 0.076],
  ],
  0.62,
)
export const foliage = new T.IcosahedronGeometry(0.54, 1)
const a = foliage.attributes.position
const rgb: number[] = []
for (let i = 0; i < a.count; i++) {
  const x = a.getX(i),
    y = a.getY(i),
    z = a.getZ(i)
  const f =
    0.99 +
    0.09 * Math.sin(11 * x - 8 * z + 4 * y) +
    0.065 * Math.cos(7 * y + 6 * z)
  const v = 0.74 + 0.63 * y + f * 0.085
  a.setXYZ(i, x * f, y * f, z * f)
  rgb.push(v * (1 + y * 0.36), v, v * (1 - y * 0.32))
}
foliage.computeVertexNormals()
foliage.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
export const petal = new T.OctahedronGeometry(0.6)
export const trim = new T.TorusGeometry(0.45, 0.05, 6, 28).rotateX(-Math.PI / 2)
