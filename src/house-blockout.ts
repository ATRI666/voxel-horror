import type { Block, Vec3 } from './graybox.ts'
import { bedroomDoorLocal, bedroomHallFrame, bedroomPoint, openingProps, tutorialJump, tutorialMantle, windowLight } from './opening.ts'

export const houseChannel = 'voxel-horror/house'
export const lowerFloor = -3.16
const ceiling = 2.98
const wall = 0.16
const upperHallNorth = bedroomHallFrame[2]
const upperHallSouth = upperHallNorth + wall + (10.8 - upperHallNorth - wall) * 1.5
const upperHallCenter = (upperHallNorth + upperHallSouth) / 2
const studyWest = 3.5
const studyNorth = 2.75
const originalStudyArea = (8 - studyWest - wall) * (upperHallNorth - 5 - wall)
const studyEast = studyWest + wall + originalStudyArea * 2.5 / (upperHallNorth - studyNorth - wall)
const exitCorridorStart = 8
const exitCorridorEnd = 16
const exitCenterZ = 9.35
const exitHallWidth = 2.55
const exitDoorWidth = 1.1

export const houseEntrance = { id: 'house-link-door', center: [-1.65, 1.08, 3.5], size: [1.28, 2.16, wall], surface: 'door' } as const satisfies Block
export const sisterDoor = { id: 'house-2f-sister-door', center: [1.99, 1.08, upperHallNorth], size: [0.98, 2.16, wall], surface: 'door' } as const satisfies Block
export const frontDoor = { id: 'house-1f-front-door', center: [exitCorridorEnd, lowerFloor + 1.08, exitCenterZ], size: [wall, 2.16, exitDoorWidth], surface: 'door' } as const satisfies Block

export const stairs = { left: 5.5, right: 8, opening: 10.8, slopeStart: 11.12, end: 15.6, landingEnd: 16, steps: 14 }

export function stairHeight(x: number, z: number): number | undefined {
  if (x <= stairs.left || x >= stairs.right || z < stairs.opening || z > stairs.landingEnd) return
  if (z <= stairs.slopeStart) return 0
  // Keep walking contact through the seam between the flight and the lower landing.
  const progress = (z - stairs.slopeStart) / (stairs.end - stairs.slopeStart)
  return lowerFloor * Math.min(1, progress)
}

export const houseBlocks: Block[] = []
export const houseDecor: Block[] = []
export const openingObstacles: Block[] = []
export const bedroomBlocks: Block[] = []
export const bedroomDecor: Block[] = []

type Range = readonly [number, number]
type Opening = readonly [number, number]
const exitHall: Range = [exitCenterZ - exitHallWidth / 2, exitCenterZ + exitHallWidth / 2]
const exitOpening: Opening = [exitCenterZ - exitDoorWidth / 2, exitCenterZ + exitDoorWidth / 2]

function volume(id: string, x: Range, y: Range, z: Range, surface: Block['surface'] = 'wall', into = houseBlocks) {
  const [left, right] = x
  const [bottom, top] = y
  const [near, far] = z
  into.push({ id, center: [(left + right) / 2, (bottom + top) / 2, (near + far) / 2], size: [right - left, top - bottom, far - near], surface })
}

function partition(id: string, axis: 'x' | 'z', at: number, span: Range, base: number, openings: readonly Opening[] = []) {
  const cross = [at - wall / 2, at + wall / 2] as const
  function section(suffix: string, along: Range, height: Range, surface: Block['surface'] = 'wall') {
    volume(`${id}-${suffix}`, axis === 'x' ? cross : along, height, axis === 'z' ? cross : along, surface)
  }
  let start = span[0]
  for (const [i, [left, right]] of openings.entries()) {
    section(String(i), [start, left], [base, base + ceiling])
    section(`header-${i}`, [left, right], [base + 2.16, base + ceiling], 'trim')
    start = right
  }
  section('end', [start, span[1]], [base, base + ceiling])
}

function floor(id: string, x: Range, y: number, z: Range) {
  volume(id, x, [y - 0.18, y], z, 'floor')
}

function furniture(id: string, x: Range, y: number, height: number, z: Range, surface: Block['surface'] = 'furniture') {
  volume(id, x, [y, y + height], z, surface)
}

function window(id: string, x: Range, z: number, base: number) {
  volume(id, x, [base + 1.28, base + 2.24], [z + 0.082, z + 0.11], 'trim', houseDecor)
  volume(`${id}-pane`, [x[0] + 0.08, x[1] - 0.08], [base + 1.36, base + 2.16], [z + 0.111, z + 0.13], 'window', houseDecor)
}

floor('house-link-floor', [-2.4, -0.9], 0, [3.45, 5.12])
for (const x of [-2.36, -0.94]) partition(`house-link-wall-${x < -2 ? 'left' : 'right'}`, 'x', x, [3.5, 5], 0)
volume('house-link-ceiling', [-2.44, -0.86], [2.28, 2.46], [3.5, 5], 'floor')

floor('house-2f-deck', [-4, stairs.left], 0, [upperHallNorth, 17])
floor('house-2f-east-deck', [stairs.left, 8], 0, [upperHallNorth, stairs.opening])
floor('house-2f-stair-back-deck', [stairs.left, 8], 0, [stairs.end, 17])
floor('house-2f-ceiling', [-4, 8], 3.16, [upperHallNorth, 17])
floor('house-2f-study-mid-deck', [studyWest, stairs.right], 0, [5, upperHallNorth])
floor('house-2f-study-mid-ceiling', [studyWest, stairs.right], 3.16, [5, upperHallNorth])
partition('house-2f-wall-south', 'z', 17, [-4, 8], 0)
partition('house-2f-wall-west', 'x', -4, [9, 17], 0)
volume(tutorialJump, [2.83, 3.19], [0, 0.24], [9.06, 11.64], 'fixture', openingObstacles)
volume(tutorialMantle, [4.55, 5.45], [0, 1.04], [9.08, 11.62], 'climb', openingObstacles)
volume('house-promise-hall-jump-board', [1.96, 2.04], [0.001, 0.009], [9.42, 11.22], 'lintel', houseDecor)
volume('house-promise-hall-mantle-edge', [4.54, 4.57], [0.985, 1.037], [9.12, 11.57], 'lintel', houseDecor)
volume('house-promise-hall-debris', [-3.8, -2.77], [0, 0.1], [9.28, 10.25], 'dark', houseDecor)
volume('house-promise-hall-rubble-a', [-2.93, -2.42], [0.07, 0.35], [9.28, 9.60], 'fixture', houseDecor)
volume('house-promise-hall-rubble-b', [-2.95, -2.53], [0, 0.19], [9.7, 10.20], 'trim', houseDecor)
volume('house-promise-hall-plaster', [-3.90, -2.50], [0.7, 1.85], [9.08, 9.12], 'dark', houseDecor)
volume('house-promise-hall-crack-a', [-3.97, -1.25], [0.001, 0.007], [9.87, 9.95], 'dark', houseDecor)
volume('house-promise-hall-crack-b', [-2.78, -2.72], [0.001, 0.009], [9.38, 9.93], 'dark', houseDecor)
volume('house-promise-hall-crack-c', [-2.74, -1.8], [0.001, 0.007], [9.37, 9.45], 'dark', houseDecor)
volume('house-promise-hall-cabinet', [-3.4, -2.55], [0.13, 1.2], [9.12, 9.45], 'trim', houseDecor)
volume('house-promise-hall-beam', [-3.99, -2.39], [2.03, 2.3], [9.12, 9.31], 'furniture', houseDecor)
volume(openingProps.blanket, [-12.76, -11.29], [0.53, 0.64], [6.29, 7.55], 'trim', bedroomDecor)
volume(openingProps.wardrobe, [-13.285, -13.235], [0.07, 1.9], [8.20, 9.66], 'door', bedroomDecor)
volume(openingProps.water, [-8.276, -8.224], [0.94, 1.21], [13.55, 13.60], 'window', bedroomDecor)
const bedroomShellStart = houseBlocks.length
floor('house-2f-bedroom-extension', [-14.2, -6], 0, [5, 14.1])
floor('house-2f-bedroom-extension-ceiling', [-14.2, -6], 3.16, [5, 14.1])
partition('house-2f-bedroom-north-extension', 'z', 5, [-14.2, -6], 0)
partition('house-2f-bedroom-south-extension', 'z', 14.1, [-14.2, -4], 0)
partition('house-2f-bedroom-west-extension', 'x', -14.2, [5, 14.1], 0)
partition('house-2f-bedroom-rear-collider', 'z', 10.1, [-14.2, -6], 0, [[-9.53, -8.18]])
partition('house-2f-bedroom-east-collider', 'x', bedroomDoorLocal.center[0], [5, 14.1], 0, [[bedroomDoorLocal.center[2] - bedroomDoorLocal.size[2] / 2, bedroomDoorLocal.center[2] + bedroomDoorLocal.size[2] / 2]])
for (const [side, x] of [['west', -9.8], ['east', -6.2]] as const) {
  partition(`house-2f-bedroom-ensuite-${side}-collider`, 'x', x, [10.1, 14.1], 0)
}
bedroomBlocks.push(...houseBlocks.splice(bedroomShellStart))
partition('house-2f-wall-east', 'x', stairs.right, [upperHallNorth, 17], 0)
floor('house-2f-study-north-deck', [studyWest, stairs.right], 0, [studyNorth, 5])
// The exit corridor already provides the ceiling below part of the extension.
volume('house-2f-study-east-deck', [stairs.right, studyEast], [-0.14, 0], [studyNorth, upperHallNorth], 'floor')
floor('house-2f-study-north-ceiling', [studyWest, stairs.right], 3.16, [studyNorth, 5])
floor('house-2f-study-east-ceiling', [stairs.right, studyEast], 3.16, [studyNorth, upperHallNorth])
partition('house-2f-study-divider', 'x', studyWest, [studyNorth, upperHallNorth], 0)
partition('house-2f-study-north', 'z', studyNorth, [studyWest, studyEast], 0)
partition('house-2f-study-east', 'x', studyEast, [studyNorth, upperHallNorth], 0)
partition('house-2f-hall-north', 'z', upperHallNorth, [1.46, studyEast], 0, [[1.5, 2.48], [5.75, 6.95]])
partition('house-2f-hall-south', 'z', upperHallSouth, [-4, stairs.left], 0, [[-2.55, -1.45]])
partition('house-2f-bathroom-east', 'x', 0, [upperHallSouth, 17], 0)
partition('house-2f-stair-guard', 'x', stairs.left, [stairs.opening, 17], 0)
partition('house-2f-stair-end', 'z', stairs.end, [stairs.left, 8], 0)
volume('house-2f-bathroom-board', [-2.55, -1.45], [0, 2.16], [upperHallSouth - 0.07, upperHallSouth + 0.07], 'trim')
volume('house-2f-crouch-passage', [0.48, 1.36], [1.17, ceiling], [upperHallNorth + wall / 2, upperHallSouth - wall / 2], 'lintel')
volume('house-2f-sister-lock', [2.28, 2.43], [1.02, 1.2], [upperHallNorth + 0.082, upperHallNorth + 0.125], 'trim', houseDecor)
window('house-2f-study-window', [4.93, 6.13], studyNorth, 0)
const bedroomFurnitureStart = houseBlocks.length
furniture('house-promise-bedroom-desk-collider', [-7.03, -6.26], 0, 0.81, [5.57, 7.27])
furniture('house-promise-bedroom-chair-collider', [-7.51, -7.05], 0, 0.95, [6.15, 6.61])
furniture('house-promise-bedroom-shelf-collider', [-13.70, -12.80], 0, 1.82, [5.09, 5.53])
furniture('house-2f-bedroom-bed-base', [-12.80, -11.25], 0, 0.35, [5.52, 7.63])
furniture('house-2f-bedroom-mattress', [-12.76, -11.29], 0.35, 0.18, [5.56, 7.59], 'fixture')
furniture('house-2f-bedroom-headboard', [-12.80, -11.25], 0.35, 0.55, [5.38, 5.52])
furniture('house-2f-bedroom-pillow', [-12.58, -11.47], 0.53, 0.08, [5.64, 5.97], 'fixture')
furniture('house-2f-bedroom-wardrobe', [-13.97, -13.28], 0, 1.92, [8.15, 9.71])
furniture('house-promise-bedroom-media-collider', [-6.58, -6.10], 0, 0.65, [8.92, 9.91])
furniture('house-promise-bedroom-basket-collider', [-12.44, -11.92], 0, 0.54, [8.03, 8.52])
furniture('house-2f-bedroom-ensuite-vanity', [-9.13, -7.37], 0, 0.82, [13.31, 13.96], 'fixture')
furniture('house-2f-bedroom-ensuite-basin', [-8.65, -7.85], 0.82, 0.10, [13.42, 13.86])
furniture('house-2f-bedroom-ensuite-toilet', [-9.55, -8.77], 0, 0.43, [11.41, 11.92], 'fixture')
furniture('house-2f-bedroom-ensuite-cistern', [-9.55, -9.33], 0.43, 0.33, [11.41, 11.92], 'fixture')
volume('house-2f-bedroom-ensuite-shower-tray', [-7.75, -6.32], [0, 0.025], [10.30, 11.72], 'fixture', bedroomDecor)
bedroomBlocks.push(...houseBlocks.splice(bedroomFurnitureStart))
export const bedroomCollisionBlocks = bedroomBlocks.map((block): Block => {
  const [width, height, depth] = block.size
  return { ...block, center: bedroomPoint(block.center), size: [depth, height, width] }
})
furniture('house-2f-study-desk', [4.7, 6.37], 0, 0.76, [studyNorth + 0.27, studyNorth + 0.96], 'fixture')
furniture('house-2f-study-bookshelf', [studyEast - 0.61, studyEast - 0.09], 0, 1.87, [4.55, 6.63])
furniture('house-2f-study-cabinet', [3.61, 4.34], 0, 1.12, [5.1, 6.25])
furniture('house-2f-study-crate', [4.51, 5.04], 0, 0.42, [5.66, 6.26], 'fixture')

floor('house-1f-deck', [-4, exitCorridorStart], lowerFloor, [5, 17])
partition('house-1f-wall-north', 'z', 5, [-4, 8], lowerFloor)
partition('house-1f-wall-south', 'z', 17, [-4, 8], lowerFloor)
partition('house-1f-wall-west', 'x', -4, [5, 17], lowerFloor)
partition('house-1f-wall-east', 'x', exitCorridorStart, [5, 17], lowerFloor, [exitHall])
partition('house-1f-kitchen-west', 'x', 4.15, [5, 14.36], lowerFloor, [[7.35, 8.95]])
partition('house-1f-kitchen-south', 'z', 10.65, [4.15, 8], lowerFloor)
partition('house-1f-stair-west', 'x', stairs.left, [10.65, 15.38], lowerFloor)
partition('house-1f-stair-under', 'z', 12.5, [4.15, stairs.left], lowerFloor)
partition('house-1f-cabinet-north', 'x', 5.85, [5, 6.75], lowerFloor)
partition('house-1f-cabinet-south', 'x', 5.85, [9.68, 10.65], lowerFloor)
window('house-1f-dining-window', [-3.4, -1.8], 5, lowerFloor)
window('house-1f-kitchen-window', [6.18, 7.53], 5, lowerFloor)

const stepDepth = (stairs.end - stairs.slopeStart) / stairs.steps
const rise = -lowerFloor / stairs.steps
for (let i = 0; i < stairs.steps; i++) {
  const z = stairs.slopeStart + i * stepDepth
  volume(`house-stair-tread-${i}`, [stairs.left, stairs.right], [lowerFloor - 0.02, -(i + 1) * rise], [z, z + stepDepth], i % 2 ? 'floor' : 'fixture', houseDecor)
}
volume('house-stair-top-landing', [stairs.left, stairs.right], [-0.18, 0], [stairs.opening, stairs.slopeStart], 'floor', houseDecor)

furniture('house-1f-living-sofa-base', [-3.76, -2.78], lowerFloor, 0.42, [13.38, 16.15])
furniture('house-1f-living-sofa-back', [-3.76, -3.53], lowerFloor + 0.42, 0.49, [13.38, 16.15], 'fixture')
furniture('house-1f-living-coffee-table', [-2.24, -0.97], lowerFloor, 0.42, [14.25, 15.31], 'fixture')
furniture('house-1f-living-media-unit', [-0.6, 1.46], lowerFloor, 0.53, [16.31, 16.87])
furniture('house-1f-living-vault', [3.85, 4.36], lowerFloor, 0.65, [14.36, 17.05], 'vault')
furniture('house-1f-dining-table', [-2.55, -0.62], lowerFloor, 0.76, [8.11, 9.16], 'fixture')
for (const [i, [x, z]] of [[-2.43, 7.45], [-1.27, 7.45], [-2.43, 9.28], [-1.27, 9.28]].entries()) {
  if (x === undefined || z === undefined) continue
  furniture(`house-1f-dining-chair-${i}`, [x, x + 0.47], lowerFloor, 0.82, [z, z + 0.49])
}
furniture('house-1f-kitchen-counter', [4.24, 5.65], lowerFloor, 0.86, [5.15, 5.76])
furniture('house-1f-kitchen-climb', [5.4, 6.32], lowerFloor, 1.23, [6.75, 9.68], 'climb')
furniture('house-1f-foyer-shoe-cabinet', [6.68, 7.74], lowerFloor, 0.57, [10.01, 10.5])

const corridorSpan: Range = [exitCorridorStart, exitCorridorEnd]
const corridorShell: Range = [exitHall[0] - wall, exitHall[1] + wall]
floor('house-1f-exit-hall-floor', corridorSpan, lowerFloor, corridorShell)
floor('house-1f-exit-hall-ceiling', corridorSpan, lowerFloor + ceiling + 0.18, corridorShell)
partition('house-1f-exit-hall-north', 'z', exitHall[0] - wall / 2, corridorSpan, lowerFloor)
partition('house-1f-exit-hall-south', 'z', exitHall[1] + wall / 2, corridorSpan, lowerFloor)
partition('house-1f-exit-hall-end', 'x', exitCorridorEnd, corridorShell, lowerFloor, [exitOpening])

const recess: Range = [exitCorridorEnd, exitCorridorEnd + 1]
const recessHeight: Range = [lowerFloor, lowerFloor + 2.37]
floor('house-scare-recess-floor', recess, lowerFloor, exitOpening)
volume('house-scare-backdrop', [recess[1] - wall / 2, recess[1] + wall / 2], recessHeight, corridorShell, 'dark')
volume('house-scare-recess-north', recess, recessHeight, [exitOpening[0] - wall, exitOpening[0]], 'dark')
volume('house-scare-recess-south', recess, recessHeight, [exitOpening[1], exitOpening[1] + wall], 'dark')
volume('house-scare-recess-ceiling', recess, [lowerFloor + 2.16, lowerFloor + 2.34], exitOpening, 'dark')
volume('house-scare-shadow', [exitCorridorEnd + 0.48, exitCorridorEnd + 0.63], [lowerFloor + 0.12, lowerFloor + 2.04], [exitCenterZ - 0.27, exitCenterZ + 0.27], 'shadow', houseDecor)

export const houseLights = [
  [windowLight, bedroomPoint([-10.1, 2.0, 5.58]), [0.87, 0.92, 1], 7],
  ['house-promise-ruin-light', [-1.72, 1.7, 9.89], [0.46, 0.61, 0.91], 5],
  ['house-link-light', [-1.65, 2.1, 4.2], [0.82, 0.87, 1], 8],
  ['house-2f-bedroom-bed-light', bedroomPoint([-8.6, 2.62, 7.0]), [0.98, 0.92, 0.81], 16],
  ['house-2f-bedroom-wardrobe-light', bedroomPoint([-12.0, 2.62, 7.2]), [0.98, 0.92, 0.81], 14],
  ['house-2f-bedroom-ensuite-light', bedroomPoint([-8.1, 2.62, 12.46]), [0.93, 0.96, 1], 14],
  ['house-2f-hall-west-light', [-0.8, 2.62, upperHallCenter], [0.92, 0.93, 1], 14],
  ['house-2f-hall-east-light', [3.2, 2.62, upperHallCenter], [0.87, 0.91, 1], 14],
  ['house-2f-study-light', [(studyWest + studyEast) / 2, 2.62, (studyNorth + upperHallNorth) / 2], [1, 0.93, 0.8], 16],
  ['house-stair-light', [6.7, 1.5, 13.4], [0.82, 0.88, 1], 13],
  ['house-1f-living-light', [0.9, -0.55, 14.4], [1, 0.91, 0.79], 19],
  ['house-1f-dining-light', [0.1, -0.55, 8.4], [0.95, 0.94, 0.9], 19],
  ['house-1f-kitchen-light', [5.1, -0.58, 7.4], [0.81, 0.95, 1], 16],
  ['house-1f-foyer-light', [7.3, -0.52, exitCenterZ], [0.93, 0.9, 0.85], 12],
  ['house-1f-exit-hall-light', [exitCorridorStart + 2.1, -0.52, exitCenterZ], [0.88, 0.89, 0.91], 12],
  ['house-1f-front-door-light', [exitCorridorEnd - 0.55, -0.52, exitCenterZ], [1, 0.45, 0.32], 15],
] as const satisfies readonly (readonly [string, Vec3, Vec3, number])[]
