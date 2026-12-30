// Reproduce the static geometry comparison. This counts geometry submitted
// after culling, not hardware frame rate or completed GPU work.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Game, defaults } from '../src/game.ts'
import { Field } from '../src/field.ts'
import { landscape } from '../src/models.ts'

function view(x, z, width, height, extra = 0) {
  const camera = new T.OrthographicCamera(
    -width / 2,
    width / 2,
    height / 2,
    -height / 2,
    0.1,
    130,
  )
  camera.position.set(x, 38, z + 24)
  camera.lookAt(x, 0, z)
  camera.updateMatrixWorld(true)
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  )
  for (const p of frustum.planes) p.constant += extra
  return frustum
}
function stats(root, frustum, before) {
  let triangles = 0,
    draws = 0
  root.traverseVisible((mesh) => {
    if (!mesh.isInstancedMesh) return
    if ((before || mesh.frustumCulled) && !frustum.intersectsObject(mesh))
      return
    triangles +=
      (mesh.count *
        (mesh.geometry.index?.count ||
          mesh.geometry.attributes.position.count)) /
      3
    draws++
  })
  return { triangles, draws }
}
const matrix = new T.Matrix4()
const color = new T.Color()
function entry(mesh, i) {
  mesh.getMatrixAt(i, matrix)
  mesh.getColorAt(i, color)
  return matrix.elements.join(',') + '#' + color.getHex()
}
for (const w of [0, 6, 9, 13, 14]) {
  const game = new Game({ ...defaults(), world: w, jobs: 139 })
  const f = new Field(w, 96, game.size)
  if (w === 6) {
    f.offsetX = -64
    f.offsetZ = 96
  }
  const garden = landscape(game, f)
  const { root, cull } = garden
  root.updateMatrixWorld(true)
  const x = f.offsetX,
    z = f.offsetZ
  // Check the actual transforms and associated colors for every visible prop.
  const batches = []
  root.traverse((mesh) => {
    if (!mesh.isInstancedMesh || mesh.frustumCulled) return
    const original = []
    for (let i = 0; i < mesh.count; i++) {
      const key = entry(mesh, i)
      const box = mesh.geometry.boundingBox
        .clone()
        .applyMatrix4(matrix)
        .translate(root.position)
      original.push({ key, box })
    }
    batches.push({ mesh, original })
  })
  assert(batches.length)
  const width = w ? 12.8 : 8.65
  const spawn = view(x, z + f.start, width, width * 2.22)
  const before = stats(root, spawn, true)
  cull(view(x, z + f.start, width, width * 2.22, 1.15))
  const after = stats(root, spawn, false)
  assert(after.triangles < before.triangles * 0.65)
  assert(after.draws <= before.draws)
  console.log(
    'Region',
    w,
    'spawn scenery',
    before.triangles,
    'to',
    after.triangles,
    'triangles,',
    before.draws,
    'to',
    after.draws,
    'draws',
  )
  for (const [dx, dz, width, height] of [
    [0, 0, 9, 21],
    [-f.half, -f.half, 26, 11],
    [f.half, 0, 13, 28],
    [0, f.start, 9, 21],
    [0, 0, 43, 22],
    [0, 0, 9, 21],
  ]) {
    const next = view(x + dx, z + dz, width, height, 1.15)
    cull(next)
    const moved = view(x + dx + 0.6, z + dz - 0.79, width, height)
    for (const { mesh, original } of batches) {
      const live = new Set()
      for (let i = 0; i < mesh.count; i++) live.add(entry(mesh, i))
      assert.equal(mesh.visible, mesh.count > 0)
      for (const item of original)
        if (moved.intersectsBox(item.box))
          assert(live.has(item.key), 'missing visible scenery')
      assert(mesh.instanceMatrix.updateRanges.length <= 1)
      assert(mesh.instanceColor.updateRanges.length <= 1)
    }
    const versions = batches.map(({ mesh }) => mesh.instanceMatrix.version)
    cull(next)
    assert.deepEqual(
      versions,
      batches.map(({ mesh }) => mesh.instanceMatrix.version),
      'unchanged tiles re-uploaded',
    )
  }
  root.traverse((mesh) => {
    if (mesh.isInstancedMesh) mesh.dispose()
  })
}
