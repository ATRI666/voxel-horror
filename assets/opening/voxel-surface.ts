import type { Vec3 } from '../../src/graybox.ts'

// One cell is 1/64 m. Large forms use multiple cells, while the placement of a
// whole object remains anchored at its authored position.
export const voxelUnit = 1 / 64
export type VoxelFill<Finish> = (finish: Finish | null, center: Vec3, size: Vec3) => void

/** Emit only occupied-to-empty boundaries, merging adjacent coplanar faces of the same finish. */
export function voxelSurface<Finish extends string>(
  author: (fill: VoxelFill<Finish>) => void,
  emit: (finish: Finish, corners: readonly Vec3[], normal: Vec3, occlusion: readonly number[]) => void,
) {
  const axes = [0, 1, 2] as const
  const volumes: { finish: Finish | null; lo: number[]; hi: number[] }[] = []
  author((finish, center, size) => {
    const lo = axes.map(axis => Math.round((center[axis] - size[axis] / 2) / voxelUnit))
    const hi = axes.map(axis => Math.max(lo[axis]! + 1, Math.round((center[axis] + size[axis] / 2) / voxelUnit)))
    volumes.push({ finish, lo, hi })
  })
  // Use only coordinate planes actually present in the authored part. A broad
  // wall without relief occupies a few spans, instead of millions of cells.
  const cuts = axes.map(axis => [...new Set(volumes.flatMap(({ lo, hi }) => [lo[axis]!, hi[axis]!]))].sort((a, b) => a - b))
  const cutIndex = cuts.map(coords => new Map(coords.map((coord, index) => [coord, index])))
  const sizes = cuts.map(coords => coords.length - 1)
  const [nx, ny, nz] = sizes as [number, number, number]
  const materials = [...new Set(volumes.flatMap(({ finish }) => finish === null ? [] : [finish]))]
  const cells = new Uint16Array(nx * ny * nz)
  const index = (x: number, y: number, z: number) => x + nx * (y + ny * z)
  for (const volume of volumes) {
    const start = axes.map(axis => cutIndex[axis]!.get(volume.lo[axis]!)!)
    const end = axes.map(axis => cutIndex[axis]!.get(volume.hi[axis]!)!)
    const value = volume.finish === null ? 0 : materials.indexOf(volume.finish) + 1
    for (let z = start[2]!; z < end[2]!; z++) for (let y = start[1]!; y < end[1]!; y++) {
      cells.fill(value, index(start[0]!, y, z), index(end[0]!, y, z))
    }
  }

  for (const axis of axes) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3
    const columns = sizes[u]!, rows = sizes[v]!
    const mask = new Uint16Array(columns * rows)
    const coordinate = [0, 0, 0]
    const materialAt = (layer: number, column: number, row: number) => {
      if (layer < 0 || layer >= sizes[axis]! || column < 0 || column >= columns || row < 0 || row >= rows) return 0
      coordinate[axis] = layer
      coordinate[u] = column
      coordinate[v] = row
      return cells[index(coordinate[0]!, coordinate[1]!, coordinate[2]!)]!
    }
    for (let plane = 0; plane <= sizes[axis]!; plane++) {
      for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        const before = materialAt(plane - 1, column, row)
        const after = materialAt(plane, column, row)
        mask[row * columns + column] = before && after ? 0 : before ? before * 2 : after ? after * 2 + 1 : 0
      }
      const vertex = (column: number, row: number): Vec3 => {
        const p: [number, number, number] = [0, 0, 0]
        p[axis] = cuts[axis]![plane]! * voxelUnit
        p[u] = cuts[u]![column]! * voxelUnit
        p[v] = cuts[v]![row]! * voxelUnit
        return p
      }
      for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        const value = mask[row * columns + column]
        if (!value) continue
        let right = column + 1
        while (right < columns && mask[row * columns + right] === value) right++
        let top = row + 1
        while (top < rows && mask.subarray(top * columns + column, top * columns + right).every(cell => cell === value)) top++
        for (let y = row; y < top; y++) mask.fill(0, y * columns + column, y * columns + right)
        const normal: [number, number, number] = [0, 0, 0]
        normal[axis] = value % 2 ? -1 : 1
        const corners = [vertex(column, row), vertex(right, row), vertex(right, top), vertex(column, top)]
        const outside = value % 2 ? plane - 1 : plane
        const cornerShade = (x: number, y: number, dx: number, dy: number) => {
          const sideX = Number(materialAt(outside, x + dx, y) !== 0)
          const sideY = Number(materialAt(outside, x, y + dy) !== 0)
          const diagonal = Number(materialAt(outside, x + dx, y + dy) !== 0)
          return 1 - 0.12 * (sideX && sideY ? 3 : sideX + sideY + diagonal)
        }
        const occlusion = [cornerShade(column, row, -1, -1), cornerShade(right - 1, row, 1, -1),
          cornerShade(right - 1, top - 1, 1, 1), cornerShade(column, top - 1, -1, 1)]
        if (normal[axis] < 0) {
          corners.reverse()
          occlusion.reverse()
        }
        emit(materials[Math.floor(value / 2) - 1]!, corners, normal, occlusion)
      }
    }
  }
}
