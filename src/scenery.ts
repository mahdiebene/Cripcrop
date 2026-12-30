import * as T from 'three'

// Each static material still renders in one draw. Build the tiles once, then
// change the visible prefix of the instance buffers only when a tile enters
// or leaves the camera window. Mobile GPUs can skip distant fence posts,
// garden borders and tree crowns even if part of the border is in view.
type Tile = {
  box: T.Box3
  matrices: Float32Array
  colors: Float32Array
  visible: boolean
}
function partition(mesh: T.InstancedMesh, x: number, z: number) {
  const matrix = new T.Matrix4()
  const bounds = new T.Box3()
  const groups = new Map<number, { box: T.Box3; ids: number[] }>()
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix)
    const key =
      Math.floor((matrix.elements[12] + 3) / 6) * 1024 +
      Math.floor((matrix.elements[14] + 3) / 6)
    let group = groups.get(key)
    if (!group) {
      group = { box: new T.Box3(), ids: [] }
      groups.set(key, group)
    }
    group.ids.push(i)
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix)
    group.box.union(bounds)
  }
  const offset = new T.Vector3(x, 0, z)
  const tiles: Tile[] = []
  const transforms = mesh.instanceMatrix
  const shades = mesh.instanceColor!
  for (const { box, ids } of groups.values()) {
    const matrices = new Float32Array(ids.length * 16)
    const colors = new Float32Array(ids.length * 3)
    for (let j = 0; j < ids.length; j++) {
      const id = ids[j]
      for (let k = 0; k < 16; k++)
        matrices[j * 16 + k] = transforms.array[id * 16 + k]
      for (let k = 0; k < 3; k++) colors[j * 3 + k] = shades.array[id * 3 + k]
    }
    tiles.push({ box: box.translate(offset), matrices, colors, visible: true })
  }
  mesh.frustumCulled = false
  transforms.setUsage(T.DynamicDrawUsage)
  shades.setUsage(T.DynamicDrawUsage)
  return (frustum: T.Frustum) => {
    let dirty = false
    for (const tile of tiles) {
      const visible = frustum.intersectsBox(tile.box)
      if (visible !== tile.visible) {
        tile.visible = visible
        dirty = true
      }
    }
    if (!dirty) return
    let count = 0
    for (const tile of tiles) {
      if (!tile.visible) continue
      transforms.array.set(tile.matrices, count * 16)
      shades.array.set(tile.colors, count * 3)
      count += tile.colors.length / 3
    }
    mesh.count = count
    mesh.visible = count > 0
    if (!count) return
    for (const attr of [transforms, shades]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, count * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}

export function scenery(x: number, z: number, ...groups: T.Group[]) {
  const select: ((frustum: T.Frustum) => void)[] = []
  for (const group of groups)
    for (const child of group.children)
      if (
        child instanceof T.InstancedMesh &&
        child.count >= 48 &&
        child.instanceColor
      )
        select.push(partition(child, x, z))
  return (frustum: T.Frustum) => {
    for (const refresh of select) refresh(frustum)
  }
}
