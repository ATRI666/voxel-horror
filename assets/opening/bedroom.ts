import type { AssetGuid } from '@forgeax/engine/pack/guid'
import { createMeshBuilder } from '@forgeax/engine/geometry'
import { Materials } from '@forgeax/engine/render'
import type { SceneEntity } from '@forgeax/engine/types'
import { bedroomDoorLocal, bedroomPoint, openingProps, windowLight } from '../../src/opening.ts'
import { voxelSurface, voxelUnit, type VoxelFill } from './voxel-surface.ts'
import type { Vec3 } from '../../src/graybox.ts'

export const bedroomRoot = 'bedroom-root'
export const bedroomExterior = 'bedroom-street'
export const bedroomWallCollider = 'house-2f-bedroom-north-extension-end'
export const bedroomWindow = { x: -10.1, z: 5, left: -11.23, right: -8.97, sill: 1.02, top: 2.45 } as const
export const bedroomCurtains = ['bedroom-curtain-left', 'bedroom-curtain-right'] as const
export const bedroomSash = 'bedroom-window-moving-sash'
const curtainRail = 2.53
const sashWidth = (bedroomWindow.right - bedroomWindow.left - 0.13) / 2
export const sashHome: Vec3 = [bedroomWindow.x - sashWidth / 2, 1.735, 5.022]
export const curtainHomes = [[-11.21, curtainRail, 5.20], [-8.99, curtainRail, 5.20]] as const
export const bedroomDaylight = windowLight
export const bedroomSun = 'bedroom-sun'
export const windowOpeningFor = (amount: number) => ({
  slide: 0.98 * amount,
  curtainWidth: 1 - 0.38 * amount,
  sway: 0.014 + 0.031 * amount,
  fill: 4.5 + 7.5 * amount,
  sun: 21 + 52 * amount,
})

// Repeated small details share geometry per finish and parent, keeping the street inexpensive.
const palette = {
  plaster: '#e9d9c7', wood: '#987252', oak: '#ad7951', honey: '#bc885c', amber: '#af7c55', shadowwood: '#795537',
  cream: '#eee4d4', offwhite: '#cfc5b1', steel: '#555d64', ink: '#384354', navy: '#345071', denim: '#526f91',
  powder: '#7792ad', heather: '#797579', lilac: '#95898b', hem: '#495d78', graphite: '#262e3a', thread: '#adc2cc', wine: '#a26058', ochre: '#b09968', olive: '#7d8b72', paper: '#f2e3c8',
  glow: '#fff0cf', asphalt: '#737d83', pavement: '#b2b2a8', stone: '#8f9187', line: '#dedfd3',
  ivory: '#ede6d2', sand: '#d9c5a9', mint: '#c3d0bc', peach: '#e8cabc', slate: '#667381', roof: '#55616d',
  tile: '#7c8288', glazing: '#7695a4', recess: '#4d5c60', aluminum: '#e2dfd5', earth: '#78866a',
  leaf: '#7c9961', leaflight: '#9eb47b', leafdark: '#5f805b', bark: '#746257', wire: '#3f494d',
  bathgrout: '#a79d8c', bathcream: '#e5dbca', bathlight: '#eae0d0', bathgray: '#d3caba', mirror: '#99aeb0',
  cloud: '#f4f6fa', cloudshade: '#d8e6f2', hill: '#a0b6b4',
} as const

type Finish = keyof typeof palette
const outside: readonly Finish[] = ['asphalt', 'pavement', 'stone', 'line', 'ivory', 'sand', 'mint', 'peach', 'slate', 'roof', 'tile',
  'glazing', 'recess', 'aluminum', 'earth', 'leaf', 'leaflight', 'leafdark', 'bark', 'wire', 'cloud', 'cloudshade', 'hill', 'glow']
const finishes = Object.entries(palette) as [Finish, (typeof palette)[Finish]][]
const groups = new Map<string, { parent?: string; finish: Finish; position: number[]; normal: number[]; uv: number[]; uv1: number[]; indices: number[] }>()

let defaultOwner = bedroomRoot

function face(finish: Finish, points: readonly Vec3[], normal: Vec3, parent?: string, occlusion?: readonly number[]) {
  const owner = parent ?? defaultOwner
  const key = `${parent ?? (owner === bedroomExterior ? bedroomExterior : 'bedroom-details')}-${finish}`
  let group = groups.get(key)
  if (!group) {
    group = { parent: owner, finish, position: [], normal: [], uv: [], uv1: [], indices: [] }
    groups.set(key, group)
  }
  const start = group.position.length / 3
  for (const [i, point] of points.entries()) {
    group.position.push(...point)
    group.normal.push(...normal)
    group.uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0)
    group.uv1.push(occlusion?.[i] ?? 1, 0)
  }
  group.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
}

function box(finish: Finish, center: Vec3, size: Vec3, parent?: string, yaw = 0, roll = 0) {
  const [x, y, z] = center
  const [w, h, d] = size.map(value => value / 2) as [number, number, number]
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll)
  const turn = ([a, b, c]: Vec3): Vec3 => {
    const horiz = a * cr - b * sr
    return [horiz * cy + c * sy, a * sr + b * cr, c * cy - horiz * sy]
  }
  const faces: readonly [Vec3, Vec3, Vec3, Vec3, Vec3][] = [
    [[-w,-h,d], [w,-h,d], [w,h,d], [-w,h,d], [0,0,1]],
    [[w,-h,-d], [-w,-h,-d], [-w,h,-d], [w,h,-d], [0,0,-1]],
    [[w,-h,d], [w,-h,-d], [w,h,-d], [w,h,d], [1,0,0]],
    [[-w,-h,-d], [-w,-h,d], [-w,h,d], [-w,h,-d], [-1,0,0]],
    [[-w,h,d], [w,h,d], [w,h,-d], [-w,h,-d], [0,1,0]],
    [[-w,-h,-d], [w,-h,-d], [w,-h,d], [-w,-h,d], [0,-1,0]],
  ]
  for (const [a, b, c, d, normal] of faces) {
    const points = [a, b, c, d].map(turn).map(([i, j, k]): Vec3 => [x + i, y + j, z + k])
    face(finish, points, turn(normal), parent)
  }
}

function solid(origin: Vec3, author: (fill: VoxelFill<Finish>) => void, parent?: string, turn = 0) {
  // Quarter turns preserve every cell and all hard-edged normals.
  const rotate = ([x, y, z]: Vec3): Vec3 => turn === 1 ? [-z, y, x] : turn === -1 ? [z, y, -x] : turn === 2 ? [-x, y, -z] : [x, y, z]
  voxelSurface(author, (finish, corners, normal, occlusion) => {
    face(finish, corners.map(rotate).map(([x, y, z]): Vec3 => [x + origin[0], y + origin[1], z + origin[2]]), rotate(normal), parent, occlusion)
  })
}

function beam(finish: Finish, from: Vec3, to: Vec3, width: number, depth = width) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]
  const length = Math.hypot(dx, dz)
  box(finish, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
    [Math.hypot(length, dy), width, depth], undefined, -Math.atan2(dz, dx), Math.atan2(dy, length))
}

const renewedShell = ['house-2f-bedroom-south-extension-',
  'house-2f-bedroom-west-extension-']
export function bedroomResurfaced(id: string) {
  return renewedShell.some(prefix => id.startsWith(prefix))
}

function interiorWall(axis: 'x' | 'z', fixed: number, from: number, to: number, bottom = 0, top = 2.98) {
  const mid = (from + to) / 2
  const height = (bottom + top) / 2
  box('plaster', axis === 'x' ? [fixed, height, mid] : [mid, height, fixed],
    axis === 'x' ? [0.16, top - bottom, to - from] : [to - from, top - bottom, 0.16])
}

function room() {
  const { left, right, sill, top, x, z } = bedroomWindow
  solid([x, 0, z], fill => {
    const width = bedroomDoorLocal.center[0] + 14.2
    fill('plaster', [(bedroomDoorLocal.center[0] - 14.2) / 2 - x, 1.49, 0], [width, 2.98, 0.15625])
    fill(null, [0, (sill + top) / 2, 0], [right - left, top - sill, 0.375])
    for (const y of [0.89, 2.57]) {
      fill('offwhite', [0, y, 0.086], [2.52, 0.09375, 0.03125])
      fill('plaster', [0, y, 0.105], [2.36, 0.0625, 0.03125])
    }
    for (const side of [-1, 1]) {
      fill('offwhite', [side * 1.212, 1.73, 0.076], [0.109375, 1.63, 0.046875])
      fill('plaster', [side * 1.252, 1.73, 0.093], [0.0625, 1.58, 0.03125])
    }
  })
  box('shadowwood', [-10.1, 0.071, 5.089], [8.10, 0.14, 0.035])
  box('wood', [-10.1, 2.91, 5.099], [8.10, 0.155, 0.039])
  interiorWall('x', -14.2, 5, 14.1)
  interiorWall('z', 14.1, -14.2, -6)
  interiorWall('x', -6, 10.1, 14.1)
  const [doorX, , doorZ] = bedroomDoorLocal.center
  const doorWidth = bedroomDoorLocal.size[2]
  const jambLeft = doorZ - doorWidth / 2, jambRight = doorZ + doorWidth / 2
  interiorWall('x', doorX, 5, jambLeft)
  interiorWall('x', doorX, jambRight, 10.1)
  interiorWall('x', doorX, jambLeft, jambRight, 2.16)
  interiorWall('z', 10.1, -14.2, -9.53)
  interiorWall('z', 10.1, -8.18, -6)
  interiorWall('z', 10.1, -9.53, -8.18, 2.16)
  for (const jamb of [jambLeft, jambRight]) box('wood', [doorX, 1.084, jamb], [0.21, 2.17, 0.064])
  box('wood', [doorX, 2.167, doorZ], [0.21, 0.075, doorWidth + 0.065])
  box('wood', [doorX - 0.01, 0.012, doorZ], [0.20, 0.024, doorWidth])
  for (const x of [-9.53, -8.18]) box('wood', [x, 1.084, 10.1], [0.066, 2.17, 0.21])
  box('wood', [-8.855, 2.167, 10.1], [1.42, 0.075, 0.21])
  box('wood', [-14.092, 0.074, 7.54], [0.044, 0.148, 4.86])
  for (const [z, d] of [[6.23, 2.29], [9.43, 1.16]]) box('wood', [-6.098, 0.074, z!], [0.04, 0.148, d!])
  box('wood', [-11.85, 0.074, 9.998], [4.53, 0.148, 0.043])
  box('wood', [-7.155, 0.074, 9.998], [2.01, 0.148, 0.043])

  const planks: Finish[] = ['oak', 'honey', 'amber', 'oak', 'amber']
  for (let row = 0; row < 33; row++) {
    const line = 5.15 + row * 0.151
    const seams = [-14.15, -12.7 + row % 3 * 0.37, -10.22 + row % 5 * 0.23, -7.5 + row % 4 * 0.29, doorX - 0.04]
    for (const [i, end] of seams.slice(1).entries()) {
      const start = seams[i]!
      box(planks[(row * 3 + i * 2) % planks.length]!, [(start + end) / 2, 0.009, line], [end - start - 0.009, 0.018, 0.147])
    }
  }
  box('shadowwood', [(doorX - 14.16) / 2, 3.007, 7.59], [doorX + 14.16, 0.052, 4.99])
  const board = (doorX + 14.16) / 16
  for (let i = 0; i < 16; i++) {
    box(i % 3 === 0 ? 'wood' : 'shadowwood', [-14.16 + (i + 0.5) * board, 2.961, 7.59], [board - 0.006, 0.045, 4.98])
  }
  box('shadowwood', [-10.1, 2.88, 7.36], [0.58, 0.13, 0.55])
  box('ochre', [-10.1, 2.80, 7.36], [0.47, 0.052, 0.44])
  box('glow', [-10.1, 2.769, 7.36], [0.39, 0.027, 0.36])

  // Keep a real opening. The sill, casing, track, and both sashes have stepped cores.
  solid([x, sill, 5.075], fill => {
    fill('shadowwood', [0, 0, 0], [2.47, 0.109375, 0.3125])
    fill('wood', [0, 0.061, 0.018], [2.52, 0.046875, 0.34375])
    fill('oak', [0, 0.089, 0.054], [2.42, 0.03125, 0.25])
    for (const track of [-0.078125, 0.015625]) fill('graphite', [0, 0.114, track], [2.23, 0.03125, 0.015625])
    for (const side of [-1, 1]) {
      fill('shadowwood', [side * 1.13, 0.716, -0.012], [0.125, 1.47, 0.172])
      fill('wood', [side * 1.172, 0.716, 0.077], [0.094, 1.52, 0.0625])
      fill('oak', [side * 1.218, 0.716, 0.082], [0.03125, 1.52, 0.03125])
    }
    fill('shadowwood', [0, top - sill, -0.012], [2.42, 0.109375, 0.203125])
    fill('wood', [0, top - sill + 0.03125, 0.088], [2.49, 0.078125, 0.0625])
  })
  box('shadowwood', [x, curtainRail + 0.07, 5.19], [2.73, 0.083, 0.10])
  for (const [index, parent] of [bedroomSash, 'bedroom-window-fixed-sash'].entries()) {
    solid([0, 0, 0], fill => {
      for (const side of [-1, 1]) {
        fill('shadowwood', [side * sashWidth / 2, 0, 0], [0.078125, 1.35, 0.0625])
        fill('wood', [0, side * 0.675, 0], [sashWidth + 0.04, 0.078125, 0.0625])
        fill('oak', [side * (sashWidth / 2 - 0.03125), 0, 0.03125], [0.03125, 1.28, 0.03125])
      }
      // Thin bevels mark the glass edge while the street remains unobstructed.
      fill('thread', [-sashWidth / 2 + 0.047, 0.01, 0.015], [0.015625, 1.26, 0.015625])
      fill('thread', [-0.006, -0.635, 0.015], [sashWidth - 0.095, 0.015625, 0.015625])
      if (index === 0) {
        fill('graphite', [0.42, -0.07, 0.04], [0.046875, 0.140625, 0.03125])
        fill('steel', [0.42, -0.07, 0.062], [0.03125, 0.09375, 0.03125])
      }
    }, parent)
  }
  for (const [i, parent] of bedroomCurtains.entries()) {
    const side = i === 0 ? 1 : -1
    solid([0, 0, 0], fill => {
      for (let row = 0; row < 24; row++) {
        const gathers = Math.exp(-((row - 15) ** 2) / 20) * 0.26
        for (let fold = 0; fold < 12; fold++) {
          const width = 0.067 * (1 - gathers)
          const ridge = [0.015, 0.042, 0.055, 0.031][fold % 4]!
          const stripe = Math.floor(fold / 2) % 2 === 0
          const check = Math.floor(row / 3) % 2 === 0
          const finish = row === 23 ? 'hem' : stripe && check ? 'powder' : stripe || check ? 'denim' : 'navy'
          fill(finish, [side * (fold + 0.5) * width, -0.0305 - row * 0.061, ridge], [width + 0.005, 0.065, 0.094])
        }
      }
      for (let loop = 0; loop < 7; loop++) {
        fill('hem', [side * (0.04 + loop * 0.114), 0.025, 0.026], [0.035, 0.055, 0.085])
      }
      fill('thread', [side * 0.308, -0.942, 0.083], [0.61, 0.037, 0.029])
    }, parent)
  }

  // Compact desk and working area, tucked against the window wall outside the walking route.
  // Build the desk in its local frame, then turn it to face in from the east wall.
  const desk = -12.48
  const putDesk = ([x, y, z]: Vec3): Vec3 => [-6.24 - (z - 5.11), y, 6.42 + (x - desk)]
  const deskBox = (finish: Finish, at: Vec3, size: Vec3, _parent?: string, yaw = 0, roll = 0) =>
    box(finish, putDesk(at), size, undefined, yaw - Math.PI / 2, roll)
  solid(putDesk([desk, 0, 5.51]), fill => {
    fill('shadowwood', [0, 0.724, 0], [1.64, 0.078125, 0.71])
    fill('wood', [0, 0.767, 0], [1.6875, 0.0625, 0.75])
    fill('oak', [0, 0.802, 0], [1.65625, 0.03125, 0.71875])
    fill('honey', [0, 0.782, 0.371], [1.59, 0.03125, 0.015625])
    for (const side of [-1, 1]) {
      fill('shadowwood', [side * 0.76, 0.37, 0], [0.09375, 0.71875, 0.64])
      fill('wood', [side * 0.742, 0.39, 0.29], [0.09375, 0.67, 0.063])
      fill('graphite', [side * 0.76, 0.024, 0], [0.109375, 0.046875, 0.64375])
    }
    fill('shadowwood', [-0.52, 0.39, 0.029], [0.47, 0.71, 0.61])
    fill('wood', [-0.52, 0.37, 0.347], [0.45, 0.64, 0.046875])
    for (let i = 0; i < 3; i++) {
      const y = 0.18 + i * 0.19
      fill(null, [-0.52, y, 0.362], [0.40625, 0.164, 0.112])
      fill('oak', [-0.52, y, 0.338], [0.375, 0.138, 0.063])
      fill('wood', [-0.52, y - 0.049, 0.373], [0.344, 0.03125, 0.03125])
      for (const side of [-1, 1]) fill('graphite', [-0.52 + side * 0.051, y + 0.015, 0.394], [0.03125, 0.046875, 0.046875])
      fill('steel', [-0.52, y + 0.015, 0.425], [0.144, 0.03125, 0.03125])
    }
  }, undefined, 1)
  for (const y of [1.7, 2.16]) {
    solid(putDesk([desk, y, 5.232]), fill => {
      fill('shadowwood', [0, 0, 0], [1.56, 0.046875, 0.28])
      fill('wood', [0, 0.03125, 0.015625], [1.59, 0.03125, 0.31])
      fill('oak', [0, 0.012, 0.167], [1.53, 0.03125, 0.03125])
      for (const side of [-1, 1]) for (let r = 0; r < 5; r++) {
        const depth = 0.0625 + r * 0.03125
        fill('shadowwood', [side * 0.64, -0.212 + r * 0.040, -0.14 + depth / 2], [0.078125, 0.047, depth])
      }
    }, undefined, 1)
    books(desk - 0.71, y + 0.048, 5.24, y > 2 ? 9 : 11, putDesk, 1)
  }
  for (const [i, cover] of (['wine', 'olive', 'navy'] as const).entries()) {
    deskBox('paper', [desk - 0.54, 0.831 + i * 0.046, 5.47], [0.29, 0.034, 0.215], undefined, (i - 1) * 0.15)
    deskBox(cover, [desk - 0.55, 0.849 + i * 0.046, 5.47], [0.31, 0.012, 0.233], undefined, (i - 1) * 0.15)
  }
  deskBox('shadowwood', [desk - 0.02, 0.875, 5.22], [0.40, 0.129, 0.18])
  for (let i = 0; i < 2; i++) {
    deskBox('wood', [desk - 0.125 + i * 0.211, 0.873, 5.32], [0.18, 0.092, 0.028])
    deskBox('steel', [desk - 0.125 + i * 0.211, 0.874, 5.337], [0.047, 0.012, 0.015])
  }
  deskBox('paper', [desk + 0.10, 0.825, 5.61], [0.37, 0.028, 0.24], undefined, 0.13)
  for (let i = 0; i < 4; i++) deskBox('ochre', [desk + 0.11, 0.841, 5.55 + i * 0.034], [0.26, 0.002, 0.007], undefined, 0.13)
  deskBox('ink', [desk + 0.66, 0.835, 5.34], [0.22, 0.06, 0.18])
  beam('steel', putDesk([desk + 0.66, 0.85, 5.35]), putDesk([desk + 0.52, 1.21, 5.31]), 0.038)
  deskBox('steel', [desk + 0.41, 1.23, 5.34], [0.37, 0.063, 0.135])
  deskBox('glow', [desk + 0.41, 1.197, 5.34], [0.30, 0.016, 0.087])
  deskBox('ochre', [desk - 0.45, 0.883, 5.24], [0.11, 0.137, 0.11])
  for (let i = 0; i < 4; i++) deskBox(i % 2 === 0 ? 'olive' : 'wine', [desk - 0.49 + i * 0.025, 0.988, 5.24], [0.011, 0.18, 0.011], undefined, 0, (i - 1.5) * 0.12)
  const chair = -12.24
  deskBox('ink', [chair, 0.427, 6.10], [0.44, 0.051, 0.40])
  deskBox('denim', [chair, 0.474, 6.10], [0.456, 0.07, 0.385])
  deskBox('powder', [chair, 0.51, 6.10], [0.395, 0.026, 0.33])
  for (let i = 0; i < 8; i++) {
    const width = i === 7 || i === 0 ? 0.34 : i === 6 ? 0.40 : 0.43
    const y = 0.551 + i * 0.053
    const z = 6.285 + i * 0.009
    deskBox('graphite', [chair, y, z], [width, 0.053, 0.104])
    deskBox(i % 3 ? 'navy' : 'denim', [chair, y, z - 0.046], [width - 0.038, 0.053, 0.04])
  }
  deskBox('steel', [chair, 0.24, 6.14], [0.068, 0.38, 0.068])
  for (let n = 0; n < 5; n++) {
    const angle = n * 2 * Math.PI / 5
    const dx = Math.cos(angle), dz = Math.sin(angle)
    deskBox('steel', [chair + dx * 0.127, 0.078, 6.14 + dz * 0.127], [0.262, 0.044, 0.056], undefined, -angle)
    deskBox('graphite', [chair + dx * 0.257, 0.041, 6.14 + dz * 0.257], [0.06, 0.066, 0.064], undefined, -angle)
  }

  // Books and small personal objects on the bedside side.
  const shelf = -13.25
  const shelfLevels = [0.13, 0.55, 0.96, 1.37, 1.8]
  solid([shelf, 0, 5.31], fill => {
    for (const side of [-1, 1]) {
      fill('shadowwood', [side * 0.4, 0.91, 0], [0.078125, 1.79, 0.44])
      fill('wood', [side * 0.397, 0.94, 0.215], [0.0625, 1.68, 0.0625])
    }
    fill('wood', [0, 0.91, -0.183], [0.75, 1.79, 0.0625])
    for (const y of shelfLevels) {
      fill('shadowwood', [0, y - 0.022, 0], [0.84, 0.047, 0.42])
      fill('wood', [0, y + 0.013, 0.016], [0.86, 0.03125, 0.44])
      fill('oak', [0, y - 0.012, 0.235], [0.77, 0.03125, 0.03125])
    }
  })
  for (const y of shelfLevels.slice(0, -1)) books(shelf - 0.34, y + 0.029, 5.32, 6)
  box('oak', [shelf + 0.19, 1.894, 5.29], [0.31, 0.14, 0.28])
  box('ink', [-11.08, 0.29, 5.96], [0.36, 0.52, 0.25], undefined, -0.22)
  box('denim', [-11.05, 0.23, 6.08], [0.27, 0.21, 0.09], undefined, -0.22)
  box('steel', [-11.05, 0.32, 6.13], [0.19, 0.029, 0.021])
  box('ink', [-11.08, 0.566, 5.96], [0.15, 0.05, 0.07])
  box('cream', [-13.93, 2.62, 6.58], [0.27, 0.26, 1.04])
  box('steel', [-13.787, 2.554, 6.58], [0.03, 0.05, 0.90])
  for (const [i, hue] of (['wine', 'navy', 'olive'] as const).entries()) {
    const at = 6.23 + i * 0.54
    const y = 1.8 - 0.09 * (i % 2)
    box('paper', [-14.108, y, at], [0.027, 0.65, 0.45])
    box(hue, [-14.09, y + 0.05, at], [0.018, 0.45, 0.37])
    for (let n = 0; n < 9; n++) {
      box(n % 2 ? 'ochre' : 'offwhite', [-14.078, y - 0.12 + n * 0.039, at + ((n * 7) % 9 - 4) * 0.031], [0.006, 0.05, 0.07])
    }
  }
  box('wood', [-6.32, 0.32, 9.41], [0.47, 0.64, 1.00])
  for (const y of [0.08, 0.35, 0.64]) box('shadowwood', [-6.39, y, 9.41], [0.46, 0.046, 1.06])
  box('steel', [-6.36, 0.72, 9.56], [0.29, 0.13, 0.33])
  box('graphite', [-6.27, 1.015, 9.53], [0.20, 0.45, 0.60])
  box('ink', [-6.40, 1.025, 9.53], [0.12, 0.52, 0.70])
  box('graphite', [-6.462, 1.035, 9.53], [0.027, 0.433, 0.61])
  for (let row = 0; row < 11; row++) {
    const edge = Math.min(row, 10 - row)
    box('mirror', [-6.477 - Math.min(edge, 3) * 0.003, 0.857 + row * 0.035, 9.53],
      [0.012, 0.035, 0.54 + Math.min(edge, 2) * 0.016])
  }
  for (let n = 0; n < 5; n++) box('steel', [-6.464, 0.799, 9.61 + n * 0.042], [0.016, 0.016, 0.022])
  box('olive', [-6.473, 0.798, 9.22], [0.016, 0.013, 0.016])
  for (const y of [0.155, 0.428]) {
    box('oak', [-6.568, y, 9.62], [0.035, 0.122, 0.48])
    box('graphite', [-6.591, y + 0.02, 9.62], [0.026, 0.016, 0.12])
  }
  for (let i = 0; i < 3; i++) box('offwhite', [-6.35, 0.132 + i * 0.063, 9.15], [0.31, 0.051, 0.29])
  box('wood', [-6.082, 1.63, 7.18], [0.05, 0.51, 0.35])
  box('ochre', [-6.113, 1.63, 7.18], [0.02, 0.45, 0.29])
  for (const [dy, dz] of [[0.11, 0.07], [-0.04, -0.07], [-0.11, 0.07]])
    box('paper', [-6.126, 1.63 + dy!, 7.18 + dz!], [0.009, 0.13, 0.088])

  // The animated blanket uses the same placement and scale as the bed-making interaction.
  solid([0, 0, 0], fill => {
    for (let i = 0; i < 24; i++) for (let j = 0; j < 22; j++) {
      const warp = i % 8 < 4, weft = j % 8 < 4
      const finish = i === 23 || j === 21 ? 'hem' : warp && weft ? 'powder' : warp || weft ? 'denim' : 'navy'
      const fold = [0.06, 0.16, 0.19, 0.09, 0.01, 0][i % 6]! + (j % 4 === 0 ? 0.05 : 0)
      fill(finish, [(i + 0.5) / 24 - 0.5, fold / 2, (j + 0.5) / 22 - 0.5], [1 / 24, 1 + fold, 1 / 22])
    }
    for (let i = 0; i < 22; i++) {
      const hang = 1.15 + [0.09, 0.3, 0.52, 0.38, 0.21][i % 5]!
      fill(i % 8 < 4 ? 'powder' : 'denim', [0.498, 0.48 - hang / 2, (i + 0.5) / 22 - 0.5],
        [0.055 + hang * 0.025, hang, 1 / 22])
    }
  }, openingProps.blanket)

  // Open lattice laundry basket by the foot of the bed.
  box('offwhite', [-12.18, 0.046, 8.27], [0.52, 0.071, 0.47])
  for (const y of [0.14, 0.48]) {
    for (const x of [-12.43, -11.93]) box('cream', [x, y, 8.27], [0.04, 0.044, 0.48])
    for (const z of [8.04, 8.50]) box('cream', [-12.18, y, z], [0.54, 0.044, 0.037])
  }
  for (let i = 0; i < 6; i++) {
    for (const x of [-12.43, -11.93]) box('offwhite', [x, 0.30, 8.05 + i * 0.088], [0.04, 0.37, 0.031])
    for (const z of [8.04, 8.50]) box('offwhite', [-12.43 + i * 0.10, 0.30, z], [0.028, 0.37, 0.037])
  }
  // A fine woven pattern follows the rug's stitched border.
  solid([-10.67, 0, 7.23], fill => {
    for (let i = 0; i < 24; i++) for (let j = 0; j < 23; j++) {
      const edge = Math.min(i, 23 - i, j, 22 - j)
      const finish = edge === 0 ? 'hem' : edge === 1 ? 'thread' : (i + j * 7) % 5 === 0 ? 'lilac' : 'heather'
      fill(finish, [(i + 0.5) * 0.105, 0.019 + Number((i + j) % 7 === 0) * 0.005, (j + 0.5) * 0.105],
        [0.105, 0.027, 0.105])
    }
  })
}

function ensuite() {
  const x0 = -9.72, x1 = -6.28, z0 = 10.18, z1 = 14.02
  for (const x of [-9.8, -6.2]) interiorWall('x', x, 10.1, 14.1)
  const tileFinishes: Finish[] = ['bathcream', 'bathlight', 'bathcream', 'bathgray', 'bathcream']
  const tileWall = (axis: 'x' | 'z', fixed: number, from: number, to: number) => {
    const length = to - from
    const mid = (from + to) / 2
    box('bathgrout', axis === 'x' ? [fixed, 0.78, mid] : [mid, 0.78, fixed], axis === 'x' ? [0.024, 1.56, length] : [length, 1.56, 0.024])
    const count = Math.ceil(length / 0.3)
    const width = length / count
    for (let row = 0; row < 5; row++) for (let col = 0; col < count; col++) {
      const y = (row + 0.5) * 0.312
      const pos = from + (col + 0.5) * width
      box(tileFinishes[(col * 3 + row * 2) % tileFinishes.length]!, axis === 'x' ? [fixed, y, pos] : [pos, y, fixed],
        axis === 'x' ? [0.045, 0.303, width - 0.009] : [width - 0.009, 0.303, 0.045])
    }
    box('bathgray', axis === 'x' ? [fixed, 1.57, mid] : [mid, 1.57, fixed], axis === 'x' ? [0.05, 0.036, length] : [length, 0.036, 0.05])
  }
  tileWall('z', z0 + 0.014, x0, -9.53)
  tileWall('z', z0 + 0.014, -8.18, x1)
  tileWall('z', z1 - 0.014, x0, x1)
  tileWall('x', x0 + 0.014, z0, z1)
  tileWall('x', x1 - 0.014, z0, z1)
  box('bathgrout', [(x0 + x1) / 2, 0.005, (z0 + z1) / 2], [x1 - x0, 0.01, z1 - z0])
  for (let row = 0; row < 11; row++) for (let col = 0; col < 12; col++) {
    const dx = (x1 - x0) / 12, dz = (z1 - z0) / 11
    box(tileFinishes[(col + row * 3) % tileFinishes.length]!, [x0 + (col + 0.5) * dx, 0.012, z0 + (row + 0.5) * dz],
      [dx - 0.011, 0.021, dz - 0.011])
  }
  box('cream', [(x0 + x1) / 2, 2.928, (z0 + z1) / 2], [x1 - x0, 0.045, z1 - z0])
  box('wood', [-8.855, 0.017, 10.10], [1.35, 0.034, 0.19])
  box('wood', [-8.25, 1.61, 13.958], [1.32, 0.90, 0.065])
  box('mirror', [-8.25, 1.61, 13.918], [1.21, 0.79, 0.025])
  box('thread', [-7.69, 1.61, 13.903], [0.024, 0.75, 0.012])
  box('cream', [-8.25, 2.15, 13.90], [0.62, 0.085, 0.20])
  box('glow', [-8.25, 2.104, 13.89], [0.54, 0.016, 0.16])
  box('steel', [-7.13, 1.25, 13.87], [0.46, 0.024, 0.065])
  for (let i = 0; i < 6; i++) box(i % 2 === 0 ? 'powder' : 'denim', [-7.33 + i * 0.073, 1.02, 13.856], [0.077, 0.46, 0.055])
  for (const [x, h, finish] of [[-8.91, 0.14, 'powder'], [-8.76, 0.10, 'olive'], [-7.60, 0.13, 'offwhite']] as const) {
    box(finish, [x, 0.85 + h / 2, 13.65], [0.09, h, 0.085])
    box('cream', [x, 0.863 + h, 13.65], [0.066, 0.026, 0.071])
  }
}

function books(x: number, y: number, z: number, count: number, place = (p: Vec3) => p, turn = 0) {
  const covers = ['olive', 'navy', 'wine', 'ochre', 'denim', 'offwhite'] as const
  solid(place([x, y, z]), fill => {
    for (let i = 0; i < count; i++) {
      const h = (12 + ((i * 7 + count) % 6) * 2) * voxelUnit
      const w = [5, 6, 5, 7][i % 4]! * voxelUnit
      const tint = covers[(i * 5 + count) % covers.length]!
      const at = i * 8 * voxelUnit, back = i % 3 * voxelUnit
      fill('paper', [at, h / 2, back], [w - voxelUnit, h - 2 * voxelUnit, 10 * voxelUnit])
      for (const side of [-1, 1]) fill(tint, [at + side * w / 2, h / 2, back], [voxelUnit, h, 11 * voxelUnit])
      fill(tint, [at, h / 2, back + 5.5 * voxelUnit], [w, h, 2 * voxelUnit])
      for (const band of [0.14, 0.27]) fill(i % 3 ? 'ochre' : 'cream', [at, h * band, back + 6.5 * voxelUnit], [w * 0.72, voxelUnit, voxelUnit])
      fill('offwhite', [at, h * 0.65, back + 6.5 * voxelUnit], [w * 0.56, 3 * voxelUnit, voxelUnit])
    }
  }, undefined, turn)
}

function facade(origin: Vec3, turn: number, width: number, finish: Finish, windows: readonly Vec3[], detail: number, door = false) {
  solid(origin, fill => {
    fill(finish, [0, -0.63, -0.10], [width, 5.06, 0.24])
    fill('stone', [0, -2.89, 0.01], [width + 0.06, 0.48, 0.08])
    for (let row = 0; row < 2 * detail - 1; row++) {
      for (let column = 0; column < Math.floor(width / 0.28); column++) {
        const x = -width / 2 + 0.19 + column * 0.28 + (row % 2) * 0.07
        if (x + 0.13 >= width / 2) continue
        fill((row * 5 + column * 7) % 8 < 3 ? 'pavement' : 'stone', [x, -3.03 + row * 0.146, 0.061], [0.25, 0.115, 0.07])
      }
    }
    for (const y of [-2.57, -0.52, 1.73]) {
      fill('sand', [0, y, 0.032], [width + 0.063, 0.126, 0.11])
      fill('ivory', [0, y + 0.067, 0.065], [width + 0.094, 0.047, 0.145])
    }
    // Courses in the upper siding leave a real shallow reveal at each seam.
    for (let row = 0; row < (detail === 2 ? 13 : detail * 7); row++) {
      const step = detail === 2 ? 0.155 : 0.294
      const y = -0.39 + row * step
      fill(finish, [0, y, 0.034], [width - 0.20, step - 0.026, row % 3 === 0 ? 0.075 : 0.054])
    }
    for (const side of [-1, 1]) for (let row = 0; row < (detail === 2 ? 17 : detail * 9); row++) {
      const step = detail === 2 ? 0.24 : 0.45
      const y = -2.46 + row * step
      const span = row % 2 ? 0.17 : 0.28
      fill(row % 4 === 1 ? 'sand' : 'ivory', [side * (width / 2 - span / 2), y, 0.064], [span, step - 0.046, 0.103])
    }
    for (const [x, y, width] of windows) {
      const h = 1.0
      // The cavity is cut through the wall surface and its siding, with glass behind the brick line.
      fill(null, [x, y, 0.047], [width, h, 0.37])
      fill('recess', [x, y, -0.123], [width, h, 0.049])
      fill(y < 0 ? 'slate' : 'glazing', [x, y, -0.096], [width - 0.18, h - 0.16, 0.032])
      fill('aluminum', [x, y, -0.059], [0.048, h - 0.118, 0.074])
      fill('aluminum', [x, y + 0.153, -0.062], [width - 0.113, 0.046, 0.061])
      for (const side of [-1, 1]) {
        fill('recess', [x + side * (width / 2 + 0.026), y, 0.067], [0.104, h + 0.063, 0.152])
        fill('sand', [x + side * (width / 2 + 0.096), y, 0.049], [0.063, h + 0.13, 0.127])
        fill('ivory', [x, y + side * h / 2, 0.087], [width + 0.245, 0.081, 0.18])
      }
      fill('pavement', [x, y - h / 2 - 0.03, 0.126], [width + 0.31, 0.065, 0.20])
      fill('ivory', [x, y + h / 2 + 0.068, 0.062], [width + 0.16, 0.063, 0.16])
    }
    if (door) {
      fill(null, [0, -2.07, 0.042], [0.82, 1.99, 0.34])
      fill('bark', [0, -2.07, -0.099], [0.82, 1.99, 0.08])
      for (const side of [-1, 1]) fill('recess', [side * 0.41, -2.06, 0.051], [0.127, 2.08, 0.136])
      fill('pavement', [0, -3.072, 0.151], [0.97, 0.09, 0.36])
      fill('recess', [0, -1, 0.226], [1.10, 0.08, 0.59])
      fill('roof', [0, -0.94, 0.179], [1.02, 0.074, 0.48])
    }
  }, undefined, turn)
}

function house(x: number, z: number, w: number, depth: number, finish: Finish, roof: Finish, ridgeAcross: boolean) {
  const wallTop = 1.90
  const outward = z + depth / 2
  const detail = z > -5 ? 2 : z > -14 ? 1 : 0
  const frontWindows: Vec3[] = []
  for (const y of [-1.47, 0.92]) for (const side of [-1, 1]) frontWindows.push([side * w * 0.24, y, 1.22])
  facade([x, 0, outward], 0, w, finish, frontWindows, detail, true)
  for (const side of [-1, 1]) {
    facade([x + side * w / 2, 0, z], side === 1 ? -1 : 1, depth - 0.16, finish,
      [[-side * 0.60, -1.29, 1.04], [-side * 0.60, 0.96, 1.04]], side === (x < -10 ? 1 : -1) ? detail : 0)
  }
  facade([x, 0, z - depth / 2], 2, w, finish, [[-w * 0.22, 0.92, 1.04], [w * 0.22, 0.92, 1.04]], 0)

  if (ridgeAcross) solid([x, 0, outward + 0.31], fill => {
    fill('stone', [0, 0.37, 0], [w * 0.65, 0.13, 0.64])
    fill('aluminum', [0, 0.905, 0.29], [w * 0.65, 0.051, 0.052])
    for (let n = -5; n <= 5; n++) fill('recess', [n * w * 0.062, 0.66, 0.29], [0.047, 0.48, 0.047])
  })

  const cross = ridgeAcross ? depth : w
  const along = ridgeAcross ? w : depth
  solid([x, wallTop, z], fill => {
    fill('recess', [0, -0.025, 0], [along + 0.62, 0.094, cross + 0.82])
    for (let r = 0; r < 8; r++) {
      const span = (cross + 0.92) * (1 - r / 8)
      const height = 0.073 + r * 0.154
      fill(roof, [0, height, 0], [along + 0.66, 0.18, span])
      const tileCount = Math.ceil((along + 0.66) / [0.70, 0.47, 0.30][detail]!)
      const pitch = (along + 0.66) / tileCount
      for (let col = 0; col < tileCount; col++) {
        const offset = (col - tileCount / 2 + 0.5) * pitch
        for (const side of [-1, 1]) {
          const tileZ = side * (span / 2 - 0.09)
          const variation = (col * 7 + r * 11) % 9
          fill(variation < 2 ? 'tile' : variation < 5 ? 'slate' : roof, [offset, height + 0.106, tileZ], [pitch - 0.020, 0.058, 0.26])
          if (detail === 2) fill('tile', [offset + 0.054, height + 0.137, tileZ], [0.063, 0.048, 0.22])
          if (r === 0) fill('recess', [offset, height - 0.025, side * (span / 2 - 0.025)], [pitch - 0.047, 0.078, 0.10])
        }
      }
    }
    fill('slate', [0, 1.32, 0], [along + 0.69, 0.15, 0.31])
    fill('tile', [0, 1.42, 0], [along + 0.55, 0.09, 0.17])
  }, undefined, ridgeAcross ? 0 : 1)
}

function street() {
  box('earth', [-10.3, -3.30, -7.40], [43, 0.25, 28])
  box('asphalt', [-10.24, -3.15, -6.65], [4.0, 0.04, 26])
  box('asphalt', [-10.24, -3.144, -5.65], [27, 0.048, 2.55])
  for (const x of [-12.39, -8.09]) {
    box('pavement', [x, -3.107, -6.65], [0.45, 0.14, 25.8])
    box('line', [x < -10 ? x + 0.28 : x - 0.28, -3.124, -6.65], [0.047, 0.015, 25.7])
    for (const z of [-2.4, -8.4, -14.4]) {
      box('recess', [x, -2.74, z], [0.19, 0.75, 3.22])
      box('pavement', [x, -2.345, z], [0.30, 0.10, 3.26])
      for (let row = 0; row < 4; row++) for (let brick = 0; brick < 9; brick++) {
        const length = brick === 0 || brick === 8 ? 0.19 : 0.35
        const offset = -1.57 + (brick === 0 ? 0.09 : 0.19 + (brick - 0.5) * 0.35) + (row % 2 - 0.5) * 0.10
        box((row * 3 + brick * 5) % 7 < 2 ? 'pavement' : 'stone', [x, -3.04 + row * 0.185, z + offset],
          [0.23, 0.177, length - 0.009])
      }
    }
  }
  house(-15.7, -1.75, 5.5, 4.48, 'sand', 'roof', false)
  house(-4.68, -3.25, 4.65, 4.73, 'ivory', 'slate', true)
  house(-16.14, -10.05, 5.2, 4.42, 'peach', 'roof', true)
  house(-4.85, -11.97, 5.45, 4.75, 'mint', 'slate', false)
  house(-13.98, -17.15, 5.4, 3.9, 'ivory', 'roof', true)
  house(-7.35, -18.36, 5.35, 4.05, 'sand', 'slate', false)
  for (const [x, z, scale] of [[-13.05, -1, 1.07], [-7.54, -3.9, 0.90], [-13.2, -7.8, 1.2], [-7.9, -10, 0.84], [-13.55, -14, 1.16], [-7.8, -15.8, 0.9]] as const) {
    box('bark', [x, -2.45, z], [0.16, 1.4, 0.16])
    for (let band = 0; band < 5; band++) {
      const radius = [1, 2, 2, 1, 1][band]!
      const cell = 0.28 * scale
      for (let col = -radius; col <= radius; col++) for (let depth = -radius; depth <= radius; depth++) {
        const variation = Math.abs(col * 29 + depth * 17 + band * 11) % 9
        if (Math.abs(col) + Math.abs(depth) > radius + 1 || (variation === 0 && Math.abs(col) === radius)) continue
        const finish = band > 2 && variation < 5 ? 'leaflight' : variation < 3 ? 'leafdark' : 'leaf'
        box(finish, [x + col * cell + (band % 2) * cell * 0.32, -2.0 + band * cell, z + depth * cell],
          [cell, cell, cell])
      }
    }
    for (let i = 0; i < 5; i++) box(i % 2 ? 'leafdark' : 'leaf', [x - 0.28, -2.48, z + 0.76 + i * 0.33], [0.48, 0.46 + 0.1 * (i % 3), 0.47])
  }
  const poles: readonly Vec3[] = [[-11.85, 2.78, -1.12], [-8.36, 2.66, -7.44], [-11.83, 2.6, -13.51], [-8.25, 2.62, -19.24]]
  for (const [x, y, z] of poles) {
    box('bark', [x, (y - 3.16) / 2, z], [0.135, y + 3.16, 0.135])
    box('wire', [x, y - 0.216, z], [0.89, 0.070, 0.08])
    box('tile', [x - 0.16, y - 0.63, z], [0.18, 0.34, 0.19])
    for (const side of [-1, 1]) box('aluminum', [x + side * 0.34, y - 0.15, z], [0.09, 0.11, 0.082])
  }
  for (const [i, to] of poles.slice(1).entries()) {
    const from = poles[i]!
    for (const offset of [-0.34, 0, 0.34]) {
      const at = (t: number): Vec3 => [from[0] + (to[0] - from[0]) * t + offset,
        from[1] + (to[1] - from[1]) * t - 0.09 - Math.sin(Math.PI * t) * 0.39, from[2] + (to[2] - from[2]) * t]
      for (let i = 0; i < 5; i++) beam('wire', at(i / 5), at((i + 1) / 5), 0.017)
    }
  }
  for (const [x, y, w] of [[-18, 4.2, 6], [-10.2, 4.05, 4.4], [-3.0, 5.25, 6.4], [-13.0, 6.2, 3.3], [-22, 5.5, 4.8]]) {
    box('cloudshade', [x!, y!, -22.75], [w!, 0.32, 0.25])
    box('cloud', [x!, y! + 0.29, -22.66], [w! * 0.8, 0.43, 0.22])
    box('cloud', [x! - w! * 0.14, y! + 0.52, -22.65], [w! * 0.37, 0.32, 0.22])
  }
}

room()
ensuite()
defaultOwner = bedroomExterior
street()

export function bedroomSceneEntities(guid: (sourceKey: string) => string): Record<string, SceneEntity> {
  const roots = {
    [bedroomExterior]: [0, 0, 0],
    [bedroomSash]: sashHome,
    'bedroom-window-fixed-sash': [bedroomWindow.x + sashWidth / 2, 1.735, 4.973],
    [bedroomCurtains[0]]: curtainHomes[0], [bedroomCurtains[1]]: curtainHomes[1],
  } as const
  const rootsToEntities = Object.entries(roots).map(([key, pos]) => [key, { components: { Name: { value: key }, Transform: { pos }, ChildOf: { parent: bedroomRoot } } }])
  const batches = [...groups].map(([key, { parent, finish }]) => [key, { components: {
    Name: { value: key }, Transform: {}, ...(parent ? { ChildOf: { parent } } : {}),
    MeshFilter: { assetHandle: guid(`mesh/${key}`) }, MeshRenderer: { materials: [guid(`material/bedroom-${finish}`)] },
    ShadowParticipation: { cast: parent !== bedroomExterior && finish !== 'glow', receive: parent !== bedroomExterior },
  } }])
  return {
    [bedroomRoot]: { components: {
      Name: { value: bedroomRoot }, Transform: { pos: bedroomPoint([0, 0, 0]), quat: [0, -Math.SQRT1_2, 0, Math.SQRT1_2] },
    } },
    ...Object.fromEntries([...rootsToEntities, ...batches]),
  }
}

function linearColor(color: (typeof palette)[Finish]) {
  if (typeof color !== 'string') return color
  const channel = (offset: number) => {
    const srgb = Number.parseInt(color.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }
  return [channel(1), channel(3), channel(5), 1] as const
}

export function bedroomMaterials() {
  return Object.fromEntries(finishes.map(([name, color]) => {
    const tint = linearColor(color)
    const emissive = outside.includes(name)
    const wood = (['wood', 'oak', 'honey', 'amber', 'shadowwood', 'bark'] as Finish[]).includes(name)
    const textile = (['denim', 'navy', 'powder', 'thread', 'hem', 'heather', 'lilac'] as Finish[]).includes(name)
    const grain = wood ? 0.26 : textile ? 0.23 : name === 'plaster' ? 0.085 : emissive && name !== 'glow' ? 0.12 : 0.055
    const shadeSides = outside.includes(name) && !['cloud', 'cloudshade', 'glow'].includes(name)
    const metal = name === 'steel' || name === 'aluminum'
    const roughness = metal ? 0.58 : name === 'mirror' || name === 'glazing' ? 0.38 : wood ? 0.81 : 0.95
    return [`material/bedroom-${name}`, Materials.standard({
      surfaceModule: 'voxel_horror::bedroom_surface', colorSpace: 'linear',
      parameters: [{ name: 'tint', type: 'color' }, { name: 'bakedLight', type: 'f32' }, { name: 'shadeSides', type: 'f32' }, { name: 'grain', type: 'f32' }, { name: 'wood', type: 'f32' }, { name: 'textile', type: 'f32' },
        { name: 'finishRoughness', type: 'f32' }, { name: 'finishMetal', type: 'f32' }],
      values: { tint, bakedLight: Number(emissive), shadeSides: Number(shadeSides), grain, wood: Number(wood), textile: Number(textile), finishRoughness: roughness, finishMetal: metal ? 0.42 : 0 },
    })]
  }))
}

export function bedroomMeshes(guid: (sourceKey: string) => AssetGuid) {
  return Object.fromEntries([...groups].map(([key, { finish, position, normal, uv, uv1, indices }]) => [`mesh/${key}`,
    createMeshBuilder({
      attributes: { position: new Float32Array(position), normal: new Float32Array(normal), uv: new Float32Array(uv), uv1: new Float32Array(uv1) },
      indices: new Uint32Array(indices),
      materialSlots: [{ slotName: 'surface', defaultMaterial: guid(`material/bedroom-${finish}`) }],
    }).build().unwrap(),
  ]))
}
