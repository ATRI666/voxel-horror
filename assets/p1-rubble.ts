import type { Vec3 } from '../src/graybox.ts'
import type { VoxelFill } from './opening/voxel-surface.ts'

export const p1RubbleCore = 'house-2f-hall-rubble-core'
export const p1RubbleOwner = 'house-ruin-p1-rubble'
export const p1RubblePalette = {
  'p1-timber': '#695545',
  'p1-weathered': '#766d5d',
  'p1-crevice': '#453a31',
  'p1-splinter': '#a18a6e',
  'p1-damp': '#514f40',
  'p1-stone': '#726e65',
  'p1-brick': '#825b4f',
} as const
type Finish = keyof typeof p1RubblePalette
type Wood = 'p1-timber' | 'p1-weathered' | 'p1-crevice'
type AddSolid = (origin: Vec3, author: (fill: VoxelFill<Finish>) => void, yaw: number, roll: number) => void

const lerp = (from: Vec3, to: Vec3, t: number): Vec3 => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
]

export function authorP1Rubble(add: AddSolid) {
  let seed = 71
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }

  // Each timber is cut around its own axis. Shallow cuts and raised grain
  // remain visible in silhouette and catch the player's light at grazing angles.
  const timber = (from: Vec3, to: Vec3, height: number, depth: number, finish: Wood, broken = .19) => {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]
    const run = Math.hypot(dx, dz)
    const length = Math.hypot(run, dy)
    const split = Math.min(broken, length * .22)
    const yaw = Math.atan2(-dz, dx)
    const roll = Math.atan2(dy, run)
    add(lerp(from, to, .5), fill => {
      const halfBody = length / 2 - split * .7
      fill(finish, [0, 0, 0], [halfBody * 2, height, depth])
      for (const end of [-1, 1]) {
        // Split across two axes. Independently stepped fibers leave open notches.
        const rows = height >= .16 ? 4 : 2
        const columns = depth >= .12 ? 3 : 2
        for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
          const extension = split * (.16 + random() * 1.13)
          const y = height * ((row + .5) / rows - .5)
          const z = depth * ((col + .5) / columns - .5)
          const tip = Math.min(.032, extension * .55)
          fill(finish, [end * (halfBody + extension / 2), y, z], [extension + .014, height / rows, depth / columns])
          fill('p1-splinter', [end * (halfBody + extension - tip / 2), y, z], [tip, height / rows, depth / columns])
        }
      }
      const streaks = Math.min(13, Math.floor(length / .12))
      for (let i = 0; i < streaks; i++) {
        const reach = length * (.10 + random() * .24)
        const x = (random() - .5) * (halfBody * 2 - reach)
        const y = (random() - .5) * height * .88
        const side = i % 4 === 0 ? -1 : 1
        const cut = i % 5 === 0
        const grain = i % 3 === 0 ? 'p1-damp' : i % 3 === 1 ? 'p1-weathered' : 'p1-crevice'
        fill(cut ? null : grain, [x, y, side * depth / 2], [reach, .016 + random() * .017, cut ? .052 : .023])
        fill(grain, [x * .83, height / 2, side * depth * .27], [reach * .58, .023, .017])
      }
      if (height >= .15) {
        fill(null, [-halfBody * .82, height / 2, depth * .38], [split * 1.27, .076, depth * .45])
        fill(null, [halfBody * .48, -height / 2, -depth * .35], [split * .83, .07, depth * .52])
      }
    }, yaw, roll)
  }

  // The original collider starts at x=.94. The leading timbers sit against
  // that plane, with gaps revealing diagonal bracing and deeper debris.
  const beams: readonly [Vec3, Vec3, number, number, Wood][] = [
    [[1.96,.12,9.12], [1.76,2.73,9.48], .25,.22,'p1-crevice'],
    [[2.29,.14,11.15], [1.83,2.18,11.44], .21,.26,'p1-crevice'],
    [[2.31,.27,9.58], [1.70,1.96,11.38], .21,.29,'p1-timber'],
    [[2.04,2.11,9.12], [1.81,.46,11.15], .22,.24,'p1-weathered'],
    [[1.65,.17,10.91], [1.70,2.20,10.28], .16,.16,'p1-timber'],
    [[1.49,.14,9.23], [1.53,2.72,9.83], .28,.24,'p1-weathered'],
    [[1.34,2.33,9.17], [1.42,1.08,11.33], .26,.27,'p1-timber'],
    [[1.25,.58,9.20], [1.39,1.46,11.44], .19,.23,'p1-weathered'],
    [[1.37,.23,11.31], [1.46,1.69,11.16], .15,.16,'p1-timber'],
    [[1.07,.64,9.54], [1.23,1.11,11.10], .24,.23,'p1-timber'],
    [[1.15,.17,11.38], [1.19,.75,10.25], .26,.24,'p1-weathered'],
    [[1.23,.12,9.91], [1.12,1.27,10.44], .11,.13,'p1-weathered'],
    [[1.30,.21,9.17], [1.04,.41,10.26], .15,.20,'p1-crevice'],
    [[1.72,.46,9.77], [1.17,.37,11.39], .17,.16,'p1-timber'],
  ]
  for (const beam of beams) timber(...beam)

  // A twisted slatted furniture frame, with two missing rungs and a broken rail.
  const upperLeft: Vec3 = [1.29,1.22,9.27], upperRight: Vec3 = [1.57,1.63,10.61]
  const lowerLeft: Vec3 = [1.39,.62,9.47], lowerRight: Vec3 = [1.64,1.05,10.79]
  timber(upperLeft, upperRight, .095,.082,'p1-weathered',.08)
  timber(lowerLeft, lerp(lowerLeft, lowerRight, .82), .086,.082,'p1-timber',.08)
  for (const t of [.04,.23,.51,.70,.92]) {
    timber(lerp(lowerLeft, lowerRight, t), lerp(upperLeft, upperRight, t), .065,.064,'p1-timber',.07)
  }
  timber([1.16,.22,10.22], [1.31,1.04,10.46], .092,.072,'p1-weathered',.09)
  timber([1.45,.41,10.96], [1.67,1.37,11.18], .071,.084,'p1-weathered',.13)
  timber([1.24,.85,9.37], [1.41,1.65,9.47], .106,.08,'p1-timber',.10)

  // Rubble is concentrated around the load-bearing ends, with slab fragments
  // tucked in between. Only small, flat splinters extend toward the corridor.
  const masonry = (i: number, origin: Vec3, width: number, depth: number, height: number) => {
    const finish = i % 5 < 2 ? 'p1-brick' : 'p1-stone'
    add(origin, fill => {
      fill(finish, [0, height * .46, 0], [width,height * .9,depth])
      fill(finish, [-width * .07, height * .91, depth * .11], [width * .62,height * .30,depth * .64])
      fill(null, [width * .43, height * .72, -depth * .39], [width * .34,height * .69,depth * .45])
      fill(i % 3 ? 'p1-crevice' : 'p1-weathered', [-width * .12,height * .42,depth * .48], [width * .52,.017,.022])
    }, random() * Math.PI, 0)
  }
  for (let i = 0; i < 17; i++) {
    const z = (i % 3 === 0 ? 11.13 : i % 3 === 1 ? 9.43 : 10.24) + (random() - .5) * .42
    const x = 1.03 + random() * .49
    const width = .11 + random() * .15
    const depth = .09 + random() * .10
    const height = .06 + random() * .065
    masonry(i, [x,0,z], width, depth, height)
    if (i % 3 !== 0) masonry(i + 2, [x-.012,height*.96,z+.014], width*.69, depth*.71, height*.61)
  }
  for (let i = 0; i < 26; i++) {
    const x = .66 + random() * .69, z = 9.22 + random() * 2.17
    const length = .06 + random() * .18, heading = random() * 2 * Math.PI
    timber([x,.025,z], [Math.max(.61, x + length * Math.cos(heading)),.026,z + length * Math.sin(heading)],
      .024 + random() * .020, .026 + random() * .027, i % 3 === 0 ? 'p1-weathered' : 'p1-timber', .04)
  }
}
