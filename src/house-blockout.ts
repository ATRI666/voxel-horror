import type { Block, Vec3 } from './graybox.ts'
import { bedroomDoorLocal, bedroomHallFrame, bedroomPoint, openingProps, tutorialJump, tutorialMantle, tutorialMantleHeight, windowLight } from './opening.ts'
import { p2StorageColliders } from './p2-storage.ts'
import { storageFurniture, storageKeyTable, storageRear, storageRearEntry, storageRecessWall, storageWest } from './lower-storage.ts'

export const houseChannel = 'voxel-horror/house'
export const lowerFloor = -3.16
export const ruinWindows = [
  { id: 'dining', left: -3.4, right: -1.8 },
  { id: 'kitchen', left: 6.18, right: 7.53 },
] as const
const ceiling = 2.98
const wall = 0.16
const upperHallNorth = bedroomHallFrame[2]
const upperHallSouth = upperHallNorth + wall + (10.8 - upperHallNorth - wall) * 1.5
const studyWest = 3.5
const studyNorth = 2.75
const originalStudyArea = (8 - studyWest - wall) * (upperHallNorth - 5 - wall)
const studyEast = studyWest + wall + originalStudyArea * 2.5 / (upperHallNorth - studyNorth - wall)
const exitCorridorStart = .10
const kitchenEast = 9.65
export const lowerHallSouth = 17.81
export const foyerSouth = 20.64
export const exitTurnWest = 9.53
export const exitCorridorEnd = 11.19
export const exitCenterZ = 22.22
export const exitHallWidth = 3.00
const exitDoorWidth = 1.1

export const houseEntrance = { id: 'house-link-door', center: [-1.65, 1.08, 3.5], size: [1.28, 2.16, wall], surface: 'door' } as const satisfies Block
export const sisterDoor = { id: 'house-2f-sister-door', center: [1.99, 1.08, upperHallNorth], size: [0.98, 2.16, wall], surface: 'door' } as const satisfies Block
export const studyDoor = { id: 'house-2f-study-door', center: [6.35, 1.08, upperHallNorth], size: [1.2, 2.16, wall], surface: 'door' } as const satisfies Block
export const collapseDoor = { id: 'house-2f-collapse-door', center: [4.73, 1.08, upperHallSouth], size: [1.1, 2.16, wall], surface: 'door' } as const satisfies Block
export const collapseDoorParked = { ...collapseDoor, center: [5.28, 1.08, upperHallSouth + .55], size: [.16, 2.16, 1.1] } as const satisfies Block
export const frontDoor = { id: 'house-1f-front-door', center: [exitCorridorStart, lowerFloor + 1.08, exitCenterZ], size: [wall, 2.16, exitDoorWidth], surface: 'door' } as const satisfies Block
export const storageDoor = {
  id: 'house-1f-storage-door', center: [-2.14, lowerFloor+1.08, lowerHallSouth],
  size: [1.44, 2.16, .09], surface: 'door',
} as const satisfies Block
export const storageDoorHinge: Vec3 = [-1.44, lowerFloor, lowerHallSouth+.055]
export const storageDoorAngle = (progress: number) => Math.PI * progress * progress * (3-2*progress)
export function storageDoorPanels(progress: number): Block[] {
  const angle = storageDoorAngle(progress)
  const c = Math.cos(angle), s = Math.sin(angle)
  const setback = progress * .10
  const segment = 1.39 / 12
  return Array.from({ length: 12 }, (_, i) => {
    const offset = (i+.5)*segment
    return { ...storageDoor, center: [storageDoorHinge[0]-offset*c, storageDoor.center[1], storageDoorHinge[2]+offset*s+setback],
      size: [Math.abs(c)*segment+Math.abs(s)*.068, 2.14, Math.abs(s)*segment+Math.abs(c)*.068] }
  })
}
export const exitKey = { id: 'house-1f-exit-key', center: [storageKeyTable.x, lowerFloor + .806, storageKeyTable.z - .045], size: [.22, .04, .12], surface: 'trim' } as const satisfies Block
export const collapseWindows = [
  { left: 1.79, right: 2.68, sill: .94, top: 2.20 },
  { left: 2.95, right: 3.87, sill: .94, top: 2.20 },
  { left: 4.16, right: 5.12, sill: .94, top: 2.20 },
] as const
export const collapseExtension = .65
export const collapseSouth = 17 + collapseExtension
export const collapseWindow = { ...collapseWindows[1], x: 3.41, z: collapseSouth } as const
export const crawlOpening = { x: .60, z: [15.35, 16.85], height: 1.25 } as const
export const collapseApproach = { x: [1.99, 2.29], z: [16.03, 16.75], height: 1.55 } as const
export const flashlightSill: Block = {
  id: 'house-ruin-flashlight-sill', center: [-3.70, .879, 10.45], size: [.49, .092, 1.96], surface: 'trim',
}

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
  const partitionHeight = id.startsWith('house-1f-storage-') ? 3.10
    : /^house-1f-(foyer|exit)-/.test(id) ? 3.20 : ceiling
  function section(suffix: string, along: Range, height: Range, surface: Block['surface'] = 'wall') {
    volume(`${id}-${suffix}`, axis === 'x' ? cross : along, height, axis === 'z' ? cross : along, surface)
  }
  let start = span[0]
  for (const [i, [left, right]] of openings.entries()) {
    section(String(i), [start, left], [base, base + partitionHeight])
    section(`header-${i}`, [left, right], [base + 2.16, base + partitionHeight], 'trim')
    start = right
  }
  section('end', [start, span[1]], [base, base + partitionHeight])
}

function floor(id: string, x: Range, y: number, z: Range) {
  volume(id, x, [y - 0.18, y], z, 'floor')
}

export const ruinRoofHeight = 3.16
export const ruinRoofOpenings = [
  { id: 'corridor', x: [-3.74, -1.88], z: [9.72, 11.16] },
  { id: 'collapse', x: [1.03, 3.86], z: [12.02, 15.38] },
  { id: 'stairs', x: [6.20, 7.30], z: [12.85, 14.05] },
] as const

function ruinRoof() {
  let left = -4
  for (const { id, x, z } of ruinRoofOpenings) {
    floor(`house-ruin-ceiling-${id}-side`, [left, x[0]], ruinRoofHeight, [upperHallNorth, 17])
    floor(`house-ruin-ceiling-${id}-north`, x, ruinRoofHeight, [upperHallNorth, z[0]])
    floor(`house-ruin-ceiling-${id}-south`, x, ruinRoofHeight, [z[1], 17])
    left = x[1]
  }
  floor('house-ruin-ceiling-east-edge', [left, 8], ruinRoofHeight, [upperHallNorth, 17])
}

function furniture(id: string, x: Range, y: number, height: number, z: Range, surface: Block['surface'] = 'furniture') {
  volume(id, x, [y, y + height], z, surface)
}

function window(id: string, x: Range, z: number, base: number) {
  volume(id, x, [base + 1.28, base + 2.24], [z + 0.082, z + 0.11], 'trim', houseDecor)
  volume(`${id}-pane`, [x[0] + 0.08, x[1] - 0.08], [base + 1.36, base + 2.16], [z + 0.111, z + 0.13], 'window', houseDecor)
}

// Keep the north wall collider continuous while giving the rendered windows real openings.
function lowerWindowWall() {
  let left = -4
  for (const window of ruinWindows) {
    const depth = [5 - wall / 2, 5 + wall / 2] as const
    const heights = [lowerFloor + 1.28, lowerFloor + 2.24] as const
    volume(`house-ruin-${window.id}-wall-pier`, [left, window.left], [lowerFloor, lowerFloor + ceiling], depth, 'wall', houseDecor)
    volume(`house-ruin-${window.id}-wall-below`, [window.left, window.right], [lowerFloor, heights[0]], depth, 'wall', houseDecor)
    volume(`house-ruin-${window.id}-wall-above`, [window.left, window.right], [heights[1], lowerFloor + ceiling], depth, 'wall', houseDecor)
    left = window.right
  }
  volume('house-ruin-kitchen-wall-edge', [left, 8], [lowerFloor, lowerFloor + ceiling], [5 - wall / 2, 5 + wall / 2], 'wall', houseDecor)
}

floor('house-link-floor', [-2.4, -0.9], 0, [3.45, 5.12])
for (const x of [-2.36, -0.94]) partition(`house-link-wall-${x < -2 ? 'left' : 'right'}`, 'x', x, [3.5, 5], 0)
volume('house-link-ceiling', [-2.44, -0.86], [2.28, 2.46], [3.5, 5], 'floor')

floor('house-2f-deck', [-4, stairs.left], 0, [upperHallNorth, 17])
floor('house-2f-east-deck', [stairs.left, 8], 0, [upperHallNorth, stairs.opening])
floor('house-2f-stair-back-deck', [stairs.left, 8], 0, [stairs.end, 17])
ruinRoof()
floor('house-2f-study-mid-deck', [studyWest, stairs.right], 0, [5, upperHallNorth])
floor('house-2f-study-mid-ceiling', [studyWest, stairs.right], 3.16, [5, upperHallNorth])
partition('house-2f-storage-south', 'z', 17, [-4, .60], 0)
partition('house-2f-stair-south', 'z', 17, [5.50, 8], 0)
volume('house-2f-p3-south-collider', [.60, 5.50], [0, ceiling], [collapseSouth-.08,collapseSouth+.08], 'wall')
partition('house-2f-p3-west-extension', 'x', .60, [17, collapseSouth], 0)
partition('house-2f-p3-east-extension', 'x', 5.50, [17, collapseSouth], 0)
floor('house-2f-p3-deck-extension', [.60, 5.50], 0, [17, collapseSouth])
floor('house-2f-p3-roof-extension', [.60, 5.50], ruinRoofHeight, [17, collapseSouth])
// Keep the outer wall's fall protection continuous across the broken panes.
let collapseWallStart = .60
for (const [i, aperture] of collapseWindows.entries()) {
  const depth = [collapseSouth-.08, collapseSouth+.08] as const
  volume(`house-ruin-collapse-pier-${i}`, [collapseWallStart, aperture.left], [0, ceiling], depth, 'wall', houseDecor)
  volume(`house-ruin-collapse-sill-${i}`, [aperture.left, aperture.right], [0, aperture.sill], depth, 'wall', houseDecor)
  volume(`house-ruin-collapse-header-${i}`, [aperture.left, aperture.right], [aperture.top, ceiling], depth, 'wall', houseDecor)
  collapseWallStart = aperture.right
}
volume('house-ruin-collapse-end', [collapseWallStart, 5.50], [0, ceiling], [collapseSouth-.08, collapseSouth+.08], 'wall', houseDecor)
partition('house-2f-wall-west', 'x', -4, [9, 17], 0)
houseBlocks.push(flashlightSill)
volume(tutorialJump, [.24, .55], [0, .22], [9.08, 11.56], 'fixture', openingObstacles)
volume(tutorialMantle, [-2.93, -1.36], [0, tutorialMantleHeight], [11.28, 12.04], 'climb', openingObstacles)
volume('house-promise-hall-mantle-edge', [-2.91, -1.38], [tutorialMantleHeight - .06, tutorialMantleHeight - .003], [11.27, 11.30], 'lintel', houseDecor)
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
partition('house-2f-hall-south', 'z', upperHallSouth, [-4, stairs.left], 0, [[-2.93, -1.36], [4.18, 5.28]])
// Leave headroom for the low finish of the mantle under the header.
const storageLintel = houseBlocks.find(b => b.id === 'house-2f-hall-south-header-0')!
storageLintel.center = [storageLintel.center[0], 2.92, storageLintel.center[2]]
storageLintel.size = [storageLintel.size[0], .12, storageLintel.size[2]]
partition('house-2f-storage-east', 'x', crawlOpening.x, [upperHallSouth, 17], 0, [crawlOpening.z])
volume('house-2f-crouch-passage', [.49, .86], [crawlOpening.height, ceiling], crawlOpening.z, 'lintel')
houseBlocks.push(...p2StorageColliders)
partition('house-2f-stair-guard', 'x', stairs.left, [stairs.opening, 17], 0)
partition('house-2f-stair-end', 'z', stairs.end, [stairs.left, 8], 0)
partition('house-2f-sister-west', 'x', 1.46, [5.7, upperHallNorth], 0)
partition('house-2f-sister-north', 'z', 5.7, [1.46, studyWest], 0)
floor('house-2f-sister-floor', [1.46, studyWest], 0, [5.7, upperHallNorth])
floor('house-2f-sister-ceiling', [1.46, studyWest], ruinRoofHeight, [5.7, upperHallNorth])
volume('house-2f-hall-rubble-core', [.94, 3.43], [0, ceiling], [upperHallNorth, upperHallSouth], 'dark')
// Stepped, collision-only bounds follow the pile's footprint.
volume('house-2f-collapse-west-collider', [.69, 1.48], [0, ceiling], [upperHallSouth + .08, 15.43], 'dark')
volume('house-2f-collapse-turn-collider', [1.48, 1.99], [0, ceiling], [upperHallSouth + .08, 15.58], 'dark')
volume('house-2f-collapse-rubble-collider', [1.99, 3.22], [0, ceiling], [upperHallSouth + .08, 16.23], 'dark')
volume('house-2f-collapse-east-collider', [3.22, 4.0], [0, ceiling], [upperHallSouth + .08, 16.02], 'dark')
volume('house-2f-collapse-approach-collider', collapseApproach.x, [0, collapseApproach.height], collapseApproach.z, 'dark')
for (const [id, door] of [['sister', sisterDoor], ['study', studyDoor]] as const) {
  const [x, , z] = door.center
  for (const offset of [-door.size[0] / 2, door.size[0] / 2]) {
    volume(`house-2f-${id}-jamb-${offset < 0 ? 'left' : 'right'}`, [x + offset - .055, x + offset + .055], [0, 2.18], [z - .09, z + .13], 'trim', houseDecor)
  }
  volume(`house-2f-${id}-pile`, [x - .61, x + .61], [0, .83], [z + .1, z + .55], 'fixture')
}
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

floor('house-1f-deck', [-4, kitchenEast], lowerFloor, [5, foyerSouth])
partition('house-1f-wall-north', 'z', 5, [-4, kitchenEast], lowerFloor)
partition('house-1f-wall-west', 'x', -4, [5, lowerHallSouth], lowerFloor)
partition('house-1f-storage-west', 'x', storageWest, [lowerHallSouth, storageRear], lowerFloor)
partition('house-1f-storage-front-return', 'z', lowerHallSouth, [storageWest, -4], lowerFloor)
partition('house-1f-storage-south', 'z', storageRear, [storageWest, storageRecessWall], lowerFloor)
partition('house-1f-storage-rear-step', 'z', foyerSouth, [storageRecessWall, exitCorridorStart], lowerFloor)
partition('house-1f-storage-rear-east', 'x', storageRecessWall, [foyerSouth, storageRear], lowerFloor)
floor('house-1f-storage-west-floor', [storageWest, -4], lowerFloor, [lowerHallSouth, foyerSouth])
floor('house-1f-storage-rear-floor', [storageWest, storageRecessWall], lowerFloor, [foyerSouth, storageRear])
floor('house-1f-storage-main-ceiling', [storageWest, exitCorridorStart], lowerFloor + 3.10 + .18, [lowerHallSouth, foyerSouth])
floor('house-1f-storage-rear-ceiling', [storageWest, storageRecessWall], lowerFloor + 3.10 + .18, [foyerSouth, storageRear])
// The reserved rear landing is outside a continuous sealed wall.
floor('house-1f-storage-rear-landing', [storageRearEntry.x-.75, storageRearEntry.x+.75], lowerFloor,
  [storageRear+.08, storageRear+.08+storageRearEntry.landing])
partition('house-1f-wall-east', 'x', kitchenEast, [5, lowerHallSouth], lowerFloor)
partition('house-1f-kitchen-west', 'x', 4.15, [5, 14.36], lowerFloor, [[7.35, 8.95]])
partition('house-1f-kitchen-south', 'z', 10.65, [4.15, 8], lowerFloor)
partition('house-1f-stair-west', 'x', stairs.left, [10.65, 15.38], lowerFloor)
partition('house-1f-stair-east', 'x', stairs.right, [10.65, 15.54], lowerFloor)
partition('house-1f-kitchen-annex-south', 'z', 15.55, [8, kitchenEast], lowerFloor)
partition('house-1f-stair-under', 'z', 12.5, [4.15, stairs.left], lowerFloor)
partition('house-1f-cabinet-north', 'x', 5.85, [5, 6.75], lowerFloor)
partition('house-1f-cabinet-south', 'x', 5.85, [9.68, 10.65], lowerFloor)
lowerWindowWall()

const stepDepth = (stairs.end - stairs.slopeStart) / stairs.steps
const rise = -lowerFloor / stairs.steps
for (let i = 0; i < stairs.steps; i++) {
  const z = stairs.slopeStart + i * stepDepth
  volume(`house-stair-tread-${i}`, [stairs.left, stairs.right], [lowerFloor - 0.02, -(i + 1) * rise], [z, z + stepDepth], i % 2 ? 'floor' : 'fixture', houseDecor)
}
volume('house-stair-top-landing', [stairs.left, stairs.right], [-0.18, 0], [stairs.opening, stairs.slopeStart], 'floor', houseDecor)

furniture('house-1f-living-sofa-base', [-3.76, -2.78], lowerFloor, 0.42, [12.40, 15.17])
furniture('house-1f-living-sofa-back', [-3.76, -3.53], lowerFloor + 0.42, 0.49, [12.40, 15.17], 'fixture')
furniture('house-1f-living-coffee-table', [-2.24, -0.97], lowerFloor, 0.42, [14.25, 15.31], 'fixture')
furniture('house-1f-living-media-unit', [-2.84, -.78], lowerFloor, 0.53, [13.31, 13.87])
furniture('house-1f-living-rubble', [3.85, 4.36], lowerFloor, 1.5, [14.36, 15.5], 'fixture')
furniture('house-1f-dining-table', [-0.35, 1.58], lowerFloor, 0.78, [8.11, 9.16], 'fixture')
for (const [i, [x, z]] of [[-.23, 7.45], [.93, 7.32], [-.32, 9.45], [1.1, 9.5]].entries()) {
  if (x === undefined || z === undefined) continue
  furniture(`house-1f-dining-chair-${i}`, [x, x + 0.47], lowerFloor, 0.82, [z, z + 0.49])
}
furniture('house-1f-kitchen-counter', [4.24, 5.65], lowerFloor, 0.86, [5.15, 5.76])
furniture('house-ruin-sink-collider', [6.06, 7.78], lowerFloor, .91, [5.10, 5.80])
furniture('house-ruin-fridge-collider', [7.11, 7.87], lowerFloor, 1.88, [5.91, 6.68])
furniture('house-ruin-bin-collider', [7.35, 7.75], lowerFloor, .52, [7.15, 7.55])
furniture('house-ruin-cabinet-collider', [-3.82,-3.08], lowerFloor, 1.42, [11.67,12.14])
furniture('house-1f-kitchen-climb', [5.4, 6.32], lowerFloor, 1.23, [6.75, 9.68])
furniture('house-1f-foyer-shoe-cabinet', [.5, 1.56], lowerFloor, 0.57, [17.99, 18.48])
for (const {id,x,z,height} of storageFurniture) {
  volume(`house-1f-storage-${id}-collider`, x, [lowerFloor, lowerFloor + height], z, 'dark')
}
// The stair discharge and main hall stay open. The living-room opening and the
// former short route to the exit are filled by the two visible collapse piles.
partition('house-1f-living-dining', 'x', -.72, [5, 15.55], lowerFloor, [[10.80, 12.10]])
volume('house-1f-living-dining-pile', [-.92, -.50], [lowerFloor, lowerFloor + ceiling], [10.76, 12.14], 'dark')
partition('house-1f-living-boundary', 'z', 15.55, [-4, 5.5], lowerFloor, [[-3.05, -1.62], [1.24, 2.77]])
volume('house-1f-living-pile-core', [-3.09, -1.58], [lowerFloor, lowerFloor + ceiling], [15.26, 15.67], 'dark')
volume('house-1f-dining-pile-core', [1.20, 2.81], [lowerFloor, lowerFloor + ceiling], [15.26, 15.67], 'dark')
partition('house-1f-storage-west-foyer', 'x', .10, [lowerHallSouth, foyerSouth], lowerFloor)
partition('house-1f-foyer-north', 'z', lowerHallSouth, [-4, 5.60], lowerFloor, [[-2.86, -1.42], [2.15, 3.65]])
partition('house-1f-foyer-east', 'x', 5.60, [lowerHallSouth, foyerSouth], lowerFloor, [[18.57, 19.99]])
partition('house-1f-foyer-south', 'z', foyerSouth, [.10, 5.60], lowerFloor)
furniture('house-1f-foyer-new-shoe-rack', [4.05, 5.25], lowerFloor, 1.02, [20.18, 20.56])
volume('house-1f-exit-bypass-pile-core', [5.60, kitchenEast], [lowerFloor, lowerFloor + ceiling], [17.71, 18.23], 'dark')
partition('house-1f-exit-turn-north', 'z', 18.41, [5.60, exitCorridorEnd], lowerFloor)
partition('house-1f-exit-turn-return', 'z', 20.07, [5.60, exitTurnWest], lowerFloor)
partition('house-1f-exit-turn-west', 'x', exitTurnWest, [20.07, foyerSouth], lowerFloor)
partition('house-1f-exit-north-wing', 'z', foyerSouth, [5.60, exitTurnWest], lowerFloor)
partition('house-1f-exit-east-shell', 'x', exitCorridorEnd, [18.41, 23.88], lowerFloor)
partition('house-1f-exit-north-return', 'z', lowerHallSouth, [kitchenEast, exitCorridorEnd], lowerFloor)
floor('house-1f-exit-turn-floor', [5.60, exitCorridorEnd], lowerFloor, [18.41, 20.72])
floor('house-1f-exit-turn-roof', [5.60, exitCorridorEnd], lowerFloor+3.20+.18, [18.41, 20.72])
floor('house-1f-main-hall-ceiling-west', [-4, .60], 0, [17, lowerHallSouth])
floor('house-1f-main-hall-ceiling-center', [.60, 5.50], 0, [collapseSouth, lowerHallSouth])
floor('house-1f-main-hall-ceiling-east', [5.50, kitchenEast], 0, [17, lowerHallSouth])
floor('house-1f-foyer-ceiling', [exitCorridorStart, 5.60], lowerFloor+3.20+.18, [lowerHallSouth, foyerSouth])
floor('house-1f-kitchen-annex-ceiling', [8, kitchenEast], 0, [5, 17])

const corridorSpan: Range = [exitCorridorStart, exitCorridorEnd]
const corridorShell: Range = [foyerSouth, exitHall[1] + wall]
export const exitRoofOpening = { x: [2.12, 2.82], z: [21.97, 22.47], top: lowerFloor + 3.20 + .18 } as const
floor('house-1f-exit-hall-floor', corridorSpan, lowerFloor, corridorShell)
floor('house-ruin-exit-ceiling-west', [corridorSpan[0], exitRoofOpening.x[0]], exitRoofOpening.top, corridorShell)
floor('house-ruin-exit-ceiling-east', [exitRoofOpening.x[1], corridorSpan[1]], exitRoofOpening.top, corridorShell)
floor('house-ruin-exit-ceiling-north', exitRoofOpening.x, exitRoofOpening.top, [corridorShell[0], exitRoofOpening.z[0]])
floor('house-ruin-exit-ceiling-south', exitRoofOpening.x, exitRoofOpening.top, [exitRoofOpening.z[1], corridorShell[1]])
partition('house-1f-exit-hall-south', 'z', exitHall[1] + wall / 2, corridorSpan, lowerFloor)
partition('house-1f-exit-hall-end', 'x', exitCorridorStart, corridorShell, lowerFloor, [exitOpening])

const recess: Range = [exitCorridorStart - 1, exitCorridorStart]
const recessHeight: Range = [lowerFloor, lowerFloor + 2.37]
floor('house-scare-recess-floor', recess, lowerFloor, exitOpening)
volume('house-scare-backdrop', [recess[0] - wall / 2, recess[0] + wall / 2], recessHeight, corridorShell, 'dark')
volume('house-scare-recess-north', recess, recessHeight, [exitOpening[0] - wall, exitOpening[0]], 'dark')
volume('house-scare-recess-south', recess, recessHeight, [exitOpening[1], exitOpening[1] + wall], 'dark')
volume('house-scare-recess-ceiling', recess, [lowerFloor + 2.16, lowerFloor + 2.34], exitOpening, 'dark')
volume('house-scare-shadow', [exitCorridorStart - .63, exitCorridorStart - .48], [lowerFloor + .12, lowerFloor + 2.04], [exitCenterZ - .27, exitCenterZ + .27], 'shadow', houseDecor)

export const bedroomLights = [
  [windowLight, bedroomPoint([-10.1, 2.0, 5.58]), [0.87, 0.92, 1], 7],
  ['house-2f-bedroom-bed-light', bedroomPoint([-8.6, 2.62, 7.0]), [0.98, 0.92, 0.81], 16],
  ['house-2f-bedroom-wardrobe-light', bedroomPoint([-12.0, 2.62, 7.2]), [0.98, 0.92, 0.81], 14],
  ['house-2f-bedroom-ensuite-light', bedroomPoint([-8.1, 2.62, 12.46]), [0.93, 0.96, 1], 14],
] as const satisfies readonly (readonly [string, Vec3, Vec3, number])[]
