import { bedroomCollisionBlocks, collapseDoor, collapseDoorParked, collapseSouth, exitHallWidth, exitKey, frontDoor, houseBlocks, houseEntrance, lowerFloor, openingObstacles, sisterDoor, stairHeight, storageDoor, storageDoorPanels, studyDoor } from './house-blockout.ts'
import { advanceOpening, advanceTutorial, bedroomDoor, bedroomExitPose, bedroomExitSealed, cutsPlayerControl, doorReleased, openingPlayerReady, openingSpawn, reminderLookTarget, startOpening, tutorialMantle, type Opening } from './opening.ts'
import { scarePhaseAt, scareTriggerDistance, type Look } from './scare.ts'
import { crawlLookStep, type CrawlLook } from './crawl-look.ts'
import { sisterPhantomDoorSwing, sisterPhantomDoorTime } from './sister-phantom.ts'

export type Vec3 = readonly [number, number, number]
export type Block = { id: string, center: Vec3, size: Vec3, surface: 'floor' | 'wall' | 'lintel' | 'door' | 'trim' | 'vault' | 'climb' | 'furniture' | 'fixture' | 'window' | 'dark' | 'shadow' }
type TraversalKind = 'vault' | 'climb'
export const mantleReachEnd = 0.24
const mantleLiftEnd = 0.66
type Traversal = {
  kind: TraversalKind, progress: number, obstacleId: string,
  fromX: number, fromZ: number, gripX: number, gripZ: number, toX: number, toZ: number, base: number, top: number,
}
const traversalFaces = [
  { axis: 'x', across: 'z', axisIndex: 0, acrossIndex: 2, sign: -1 },
  { axis: 'x', across: 'z', axisIndex: 0, acrossIndex: 2, sign: 1 },
  { axis: 'z', across: 'x', axisIndex: 2, acrossIndex: 0, sign: -1 },
  { axis: 'z', across: 'x', axisIndex: 2, acrossIndex: 0, sign: 1 },
] as const

export const spawn = { x: 0, z: 2.4 }
export const standingHeight = 1.72
export const crouchingHeight = 1.02
export const lookSettingsChannel = 'voxel-horror/look-settings'
export const defaultLookSensitivity = 100
export const minLookSensitivity = 25
export const maxLookSensitivity = 200
export const maxLookDown = 1.54
const radiansPerPixel = 0.001
const maxMouseDelta = 240
const radius = 0.28
const crouchTransitionSeconds = 0.2
// Map 100 Outlast movement units to one graybox world unit.
const walkSpeed = 2
const runSpeed = 4.5
const crouchSpeed = 0.75
const backwardSpeedMultiplier = 0.65
const strafeSpeedMultiplier = 0.8
const walkingJumpForwardSpeed = 4.5
const runningJumpForwardSpeed = 6.5
const jumpSpeed = 4.5
const jumpBufferSeconds = 0.15
const gravity = 16
const dropSteeringAcceleration = 20
const block = (id: string, center: Vec3, size: Vec3, surface: Block['surface'] = 'wall'): Block =>
  ({ id, center, size, surface })

export const door = block('door', [0, 1.1, -11.8], [1.5, 2.2, 0.22], 'door')
const practiceTraversalBlocks = [
  block('practice-platform', [1.52, 0.57, 0.32], [1.36, 1.14, 1.12], 'climb'),
  block('low-barrier', [-1.52, 0.43, -14.45], [1.36, 0.86, 0.48], 'vault'),
  block('high-platform', [1.52, 0.67, -14.45], [1.36, 1.34, 1.18], 'climb'),
] as const
export const blocks: readonly Block[] = [
  block('floor', [0, -0.18, -6.5], [6.6, 0.36, 21], 'floor'),
  block('room-left', [-3.15, 1.45, 0.8], [0.3, 2.9, 5.4]),
  block('room-right', [3.15, 1.45, 0.8], [0.3, 2.9, 5.4]),
  block('room-back-left', [-2.795, 1.45, 3.5], [1.01, 2.9, 0.3]),
  block('room-back-right', [1.145, 1.45, 3.5], [4.31, 2.9, 0.3]),
  block('room-back-header', [-1.65, 2.53, 3.5], [1.28, 0.74, 0.3], 'trim'),
  block('entrance-left', [-2.05, 1.45, -1.9], [2.2, 2.9, 0.3]),
  block('entrance-right', [2.05, 1.45, -1.9], [2.2, 2.9, 0.3]),
  block('hall-left', [-1.1, 1.45, -6.85], [0.3, 2.9, 10]),
  block('hall-right', [1.1, 1.45, -6.85], [0.3, 2.9, 10]),
  block('crawl-ceiling', [0, 2.08, -8.3], [2.1, 1.84, 2.6], 'lintel'),
  block('door-left', [-0.95, 1.45, -11.8], [0.4, 2.9, 0.3], 'trim'),
  block('door-right', [0.95, 1.45, -11.8], [0.4, 2.9, 0.3], 'trim'),
  block('door-top', [0, 2.55, -11.8], [1.5, 0.7, 0.3], 'trim'),
  block('exit-left-front', [-2.05, 1.45, -11.8], [1.8, 2.9, 0.3]),
  block('exit-right-front', [2.05, 1.45, -11.8], [1.8, 2.9, 0.3]),
  block('exit-left', [-3.15, 1.45, -14.25], [0.3, 2.9, 5.2]),
  block('exit-right', [3.15, 1.45, -14.25], [0.3, 2.9, 5.2]),
  block('exit-back', [0, 1.45, -16.85], [6.6, 2.9, 0.3]),
  ...practiceTraversalBlocks,
  ...houseBlocks,
]
const traversalBlocks = [...blocks, ...openingObstacles].filter(block => block.surface === 'vault' || block.surface === 'climb')
const supportBlocks = blocks.filter(block => ['floor', 'vault', 'climb', 'furniture', 'fixture'].includes(block.surface))
const houseCollisionBlocks = [...houseBlocks.filter(block => !block.id.startsWith('house-link-')), ...bedroomCollisionBlocks]
const houseSupportBlocks = houseCollisionBlocks.filter(block => ['floor', 'vault', 'climb', 'furniture', 'fixture'].includes(block.surface))
const ruinSupportBlocks = [...houseSupportBlocks, ...openingObstacles]
export type HousePhase = 'explore' | 'scare' | 'blackout' | 'complete'

export type Player = {
  x: number, y: number, z: number, verticalSpeed: number, airSpeedX: number, airSpeedZ: number,
  yaw: number, pitch: number, height: number, crouchProgress: number, doorOpen: boolean,
  grounded: boolean, steppedOff: boolean, traversal: Traversal | null,
  jumpBuffer: number, opening?: Opening,
  houseLinkOpen: boolean, housePhase: HousePhase, scareTime: number,
  collapseDoorOpen: boolean, storageDoorOpen: boolean, storageDoorProgress: number, exitKeyTaken: boolean, exitNoteOpen: boolean, exitNoteRead: boolean,
  exitLockAttempts: number, collapseLightningAge: number | null,
  crawlLook: CrawlLook | null, sisterPhantomAge: number | null,
  sisterPhantomStaged: boolean, sisterPhantomDoorPlayed: boolean,
  /** Where the camera pointed the instant the take grabbed it. */
  scareFrom: Look | null,
}
export const startPlayer = (): Player => ({
  ...spawn, y: 0, verticalSpeed: 0, airSpeedX: 0, airSpeedZ: 0,
  yaw: 0, pitch: 0, height: standingHeight, crouchProgress: 0, doorOpen: false,
  grounded: true, steppedOff: false, traversal: null,
  jumpBuffer: 0,
  houseLinkOpen: false, housePhase: 'explore', scareTime: 0, scareFrom: null,
  collapseDoorOpen: false, storageDoorOpen: false, storageDoorProgress: 0, exitKeyTaken: false, exitNoteOpen: false, exitNoteRead: false,
  exitLockAttempts: 0, collapseLightningAge: null,
  crawlLook: null, sisterPhantomAge: null, sisterPhantomStaged: false, sisterPhantomDoorPlayed: false,
})
export const startGamePlayer = (): Player => ({ ...startPlayer(), ...openingSpawn, opening: startOpening() })
export const collapseDoorMotion = (player: Player) => player.collapseDoorOpen ? 1 : sisterPhantomDoorSwing(player.sisterPhantomAge)
export type Controls = {
  side: number, forward: number, lookX: number, lookY: number,
  sprint: boolean, crouch: boolean, interact: boolean, jump: boolean, restart?: boolean, skip?: boolean, chores?: boolean,
}

function overlaps(block: Block, x: number, y: number, z: number, height: number, toX: number, toZ: number) {
  const [cx, cy, cz] = block.center
  const [width, blockHeight, depth] = block.size
  const dx = Math.max(0, Math.min(x, toX) - (cx + width / 2), (cx - width / 2) - Math.max(x, toX))
  const dz = Math.max(0, Math.min(z, toZ) - (cz + depth / 2), (cz - depth / 2) - Math.max(z, toZ))
  return cy - blockHeight / 2 < y + height && cy + blockHeight / 2 > y + 1e-7 && dx * dx + dz * dz < radius * radius
}

function somePlayerSolid(player: Player, hit: (block: Block) => boolean) {
  return (player.opening ? houseCollisionBlocks : blocks).some(hit) ||
    (!player.opening && ((!player.doorOpen && hit(door)) ||
      (!player.houseLinkOpen && hit(houseEntrance)))) ||
    (player.housePhase === 'explore' && hit(frontDoor)) ||
    (player.opening !== undefined && (doorReleased(player.opening)
      ? openingObstacles.some(hit) || (bedroomExitSealed(player.opening) && hit(bedroomDoor))
      : hit(bedroomDoor))) ||
    hit(sisterDoor) || hit(studyDoor) ||
    (player.opening !== undefined && player.z > 15 && storageDoorPanels(player.storageDoorProgress).some(hit)) ||
    hit(collapseDoorMotion(player) > .84 ? collapseDoorParked : collapseDoor)
}

// The optional endpoint sweeps along a single horizontal axis.
function blocked(x: number, y: number, z: number, height: number, player: Player, toX = x, toZ = z) {
  return somePlayerSolid(player, block => overlaps(block, x, y, z, height, toX, toZ))
}

export function heldItemClearance(player: Player, origin: Vec3,
  probes: readonly { offset: Vec3, halfSize: Vec3 }[]) {
  let clearance = 1
  const reach = Math.max(0, ...probes.map(({offset,halfSize}) => Math.max(
    Math.abs(offset[0])+halfSize[0], Math.abs(offset[1])+halfSize[1], Math.abs(offset[2])+halfSize[2]))) + .012
  somePlayerSolid(player, block => {
    // Skip geometry outside the swept viewmodel's reach.
    if (block.center.some((value, axis) => Math.abs(value - origin[axis]!) > block.size[axis]! / 2 + reach)) return false
    for (const { offset, halfSize } of probes) {
      let entry = 0, exit = clearance
      for (let axis = 0; axis < 3 && entry <= exit; axis++) {
        const slop = block.size[axis]! / 2 + halfSize[axis]! + .012
        const relative = block.center[axis]! - origin[axis]!
        const delta = offset[axis]!
        if (Math.abs(delta) < 1e-8) {
          if (Math.abs(relative) > slop) exit = -1
          continue
        }
        const a = (relative - slop) / delta, b = (relative + slop) / delta
        entry = Math.max(entry, Math.min(a,b))
        exit = Math.min(exit, Math.max(a,b))
      }
      if (entry <= exit) clearance = Math.max(0, entry - .005)
    }
    return clearance === 0
  })
  return clearance
}

export function crawlAnimationAt(player: Player) {
  const { x, y, z } = player
  const passage = (player.opening ? houseCollisionBlocks : blocks).find(block =>
    (block.id === 'crawl-ceiling' || block.id === 'house-2f-crouch-passage') &&
    overlaps(block, x, y, z, standingHeight, x, z))
  if (!passage) return undefined
  return passage.id === 'crawl-ceiling' ? 'Pipe_Crawl_Loop' : 'Crawl_Loop'
}

function groundBelow(x: number, y: number, z: number, opening: Opening | undefined) {
  let ground = z < 5 ? 0 : lowerFloor
  const stair = stairHeight(x, z)
  if (stair !== undefined && stair <= y + 1e-7) ground = Math.max(ground, stair)
  for (const { center: [cx, cy, cz], size: [width, height, length] } of (opening ? doorReleased(opening) ? ruinSupportBlocks : houseSupportBlocks : supportBlocks)) {
    const top = Math.round((cy + height / 2) * 1e8) / 1e8
    const dx = Math.max(0, Math.abs(x - cx) - width / 2)
    const dz = Math.max(0, Math.abs(z - cz) - length / 2)
    if (top <= y + 1e-7 && dx * dx + dz * dz < radius * radius) ground = Math.max(ground, top)
  }
  return ground
}

function aboveStairs(y: number, surface: number | undefined) {
  return surface === undefined || y >= surface - 1e-7
}

function mantleReady(player: Player) {
  const opening = player.opening
  return !opening || opening.phase === 'explore' || opening.phase === 'tutorial'
}

function startTraversal(player: Player, only?: string, kindOnly?: TraversalKind): Traversal | null {
  const base = player.y
  const forward = { x: Math.sin(player.yaw), z: -Math.cos(player.yaw) }
  let nearest = 0.82
  let target: Traversal | null = null
  for (const obstacle of traversalBlocks) {
    if (player.opening && !obstacle.id.startsWith('house-')) continue
    if (only ? obstacle.id !== only : obstacle.id === tutorialMantle && !mantleReady(player)) continue
    if (kindOnly && (obstacle.surface === 'vault' ? 'vault' : 'climb') !== kindOnly) continue
    const kind: TraversalKind = obstacle.surface === 'vault' ? 'vault' : 'climb'
    const top = obstacle.center[1] + obstacle.size[1] / 2
    if (Math.abs(obstacle.center[1] - obstacle.size[1] / 2 - base) > 1e-7) continue
    const crossY = top + (kind === 'vault' ? 0.06 : 0)
    const landingY = kind === 'vault' ? base : top
    const clearance = obstacle.id === tutorialMantle ? crouchingHeight : standingHeight
    for (const { axis, across, axisIndex, acrossIndex, sign } of traversalFaces) {
      const requiredAlignment = obstacle.id === tutorialMantle ? 0.65 : 0.85
      if (forward[axis] * sign > -requiredAlignment) continue
      const center = obstacle.center[axisIndex]
      const halfWidth = obstacle.size[axisIndex] / 2
      const distance = (player[axis] - center) * sign - halfWidth
      if (distance < 0 || distance > nearest) continue
      if (Math.abs(player[across] - obstacle.center[acrossIndex]) > obstacle.size[acrossIndex] / 2 - 0.1) continue
      const landing = { x: player.x, z: player.z }
      landing[axis] = kind === 'vault' ? center - sign * (halfWidth + radius + 0.12) : center
      if (blocked(player.x, base, player.z, Math.max(standingHeight, clearance + crossY - base), player) ||
        blocked(player.x, crossY, player.z, clearance, player, landing.x, landing.z) ||
        blocked(landing.x, landingY, landing.z, clearance + crossY - landingY, player)) continue
      const grip = { x: player.x, z: player.z }
      if (kind === 'climb') {
        grip[axis] = center + sign * (halfWidth + Math.min(distance, 0.43))
        if (blocked(player.x, base, player.z, standingHeight, player, grip.x, grip.z)) continue
      }
      nearest = distance
      target = { kind, progress: 0, obstacleId: obstacle.id, fromX: player.x, fromZ: player.z,
        gripX: grip.x, gripZ: grip.z, toX: landing.x, toZ: landing.z, base, top }
    }
  }
  return target
}

function advanceTraversal(player: Player, traversal: Traversal, delta: number): Player {
  const vault = traversal.kind === 'vault'
  const liftEnd = vault ? 0.32 : mantleLiftEnd
  const crossEnd = vault ? 0.7 : 1
  const progress = Math.min(1, traversal.progress + delta / (vault ? 0.57 : 0.9))
  const smooth = (value: number) => {
    const t = Math.min(1, Math.max(0, value))
    return t * t * (3 - 2 * t)
  }
  const cross = smooth((progress - liftEnd) / (crossEnd - liftEnd))
  const descent = vault ? smooth((progress - crossEnd) / (1 - crossEnd)) : 0
  const reach = vault ? 0 : smooth(progress / mantleReachEnd)
  const x = traversal.fromX + (traversal.gripX - traversal.fromX) * reach
  const z = traversal.fromZ + (traversal.gripZ - traversal.fromZ) * reach
  player.x = x + (traversal.toX - x) * cross
  player.z = z + (traversal.toZ - z) * cross
  player.y = traversal.base + (traversal.top - traversal.base + (vault ? 0.06 : 0)) * smooth(vault ? progress / liftEnd : (progress - mantleReachEnd) / (liftEnd - mantleReachEnd)) * (1 - descent)
  if (traversal.obstacleId === tutorialMantle) {
    player.crouchProgress = smooth((progress - mantleReachEnd) / .28)
    player.height = standingHeight + (crouchingHeight - standingHeight) * player.crouchProgress
  }
  player.verticalSpeed = player.airSpeedX = player.airSpeedZ = 0
  player.grounded = progress === 1
  player.traversal = progress === 1 ? null : { ...traversal, progress }
  return player
}

export function facingDoor(player: Player, target: Block) {
  const [x, y, z] = target.center
  if ((player.y >= -0.1) !== (y > 0)) return false
  const dx = x - player.x
  const eye = player.y + player.height - 0.12
  const halfHeight = target.size[1] / 2
  const targetY = Math.max(y - halfHeight, Math.min(eye, y + halfHeight))
  const dy = targetY - eye
  const dz = z - player.z
  const distance = Math.hypot(dx, dy, dz)
  const alignment = Math.cos(player.pitch) * (dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw))
    - dy * Math.sin(player.pitch)
  return distance <= 1.6 && alignment > distance * 0.75
}

export function canOpenDoor(player: Player) {
  return !player.opening && !player.doorOpen && facingDoor(player, door)
}

// The entry-hall take grabs the player from several metres back, so it does not
// need the player to aim at the door the way the small interior doors do.
function nearFrontDoor(player: Player) {
  if (player.housePhase !== 'explore' || !player.grounded || player.y >= lowerFloor + .1) return false
  const distanceFromDoor = player.x - frontDoor.center[0]
  const offsetFromHall = Math.abs(player.z - frontDoor.center[2])
  if (!player.opening) return Math.hypot(distanceFromDoor, offsetFromHall) <= scareTriggerDistance
  // Keep the trigger inside the last stretch of corridor and out of adjoining rooms.
  return player.exitKeyTaken && distanceFromDoor >= 0 && distanceFromDoor <= scareTriggerDistance &&
    offsetFromHall < exitHallWidth / 2
}

export function houseInteraction(player: Player) {
  if (player.housePhase !== 'explore') return null
  if (!player.opening && !player.houseLinkOpen && facingDoor(player, houseEntrance)) return 'link'
  if (facingDoor(player, sisterDoor) || facingDoor(player, studyDoor)) return 'locked'
  if (!player.collapseDoorOpen && sisterPhantomDoorSwing(player.sisterPhantomAge) === 0 && facingDoor(player, collapseDoor) &&
    !overlaps(collapseDoorParked, player.x, player.y, player.z, player.height, player.x, player.z)) return 'collapse-open'
  if (player.collapseDoorOpen && facingDoor(player, collapseDoor)) {
    if (!overlaps(collapseDoor, player.x, player.y, player.z, player.height, player.x, player.z)) return 'collapse-close'
  }
  if (player.opening && !player.traversal && facingDoor(player, storageDoor)) {
    return player.storageDoorOpen ? 'storage-close' : 'storage-open'
  }
  if (player.opening && !player.exitKeyTaken && player.y < lowerFloor + .1 &&
    facingDoor(player, { ...exitKey, size: [.5, .5, .5] })) return 'key'
  if (facingDoor(player, frontDoor)) {
    if (!player.opening) return 'finish'
    if (!player.exitNoteRead && (player.exitLockAttempts > 0 || player.exitKeyTaken)) return 'note'
    return player.exitKeyTaken ? 'finish' : player.exitNoteRead ? 'no-key' : 'try-lock'
  }
  return null
}

// Snapshot the look direction so the forced pan starts from what the player saw.
const grabCamera = (player: Player): Player => ({
  ...player, housePhase: 'scare', scareTime: 0, scareFrom: { yaw: player.yaw, pitch: player.pitch },
})

export function updatePlayer(previous: Player, input: Controls, elapsed: number, sensitivity = defaultLookSensitivity): Player {
  const delta = Math.max(0, Math.min(elapsed, 0.05))
  if (previous.housePhase !== 'explore') {
    if (previous.housePhase === 'complete' && input.restart) return previous.opening ? startGamePlayer() : startPlayer()
    if (previous.housePhase === 'complete') return previous
    const scareTime = previous.scareTime + delta
    return { ...previous, scareTime, housePhase: scarePhaseAt(scareTime) }
  }
  if (previous.exitNoteOpen) return input.interact || input.skip
    ? { ...previous, exitNoteOpen: false, exitNoteRead: true } : previous
  const lookScale = Math.hypot(input.lookX, input.lookY) <= maxMouseDelta ? radiansPerPixel * sensitivity / 100 : 0
  const lookX = lookScale ? input.lookX * lookScale : 0
  const lookY = lookScale ? input.lookY * lookScale : 0
  const passage = previous.grounded && !previous.traversal && previous.crouchProgress > .9
    ? crawlAnimationAt(previous) : undefined
  const axis = passage === 'Crawl_Loop' ? (previous.x < .675 ? Math.PI / 2 : -Math.PI / 2)
    : previous.z > -8.3 ? 0 : Math.PI
  const view = crawlLookStep(previous.crawlLook, passage, axis, previous.yaw, previous.pitch, lookX, lookY, delta, maxLookDown)
  const player = { ...previous, yaw: view.yaw, pitch: view.pitch, crawlLook: view.crawl }
  if (player.collapseLightningAge !== null) player.collapseLightningAge = Math.min(3, player.collapseLightningAge + delta)
  if (previous.opening) {
    const current = previous.opening
    player.opening = advanceOpening(current, player, input, delta)
    if (player.opening.phase === 'tutorial' || player.opening.phase === 'explore') {
      player.sisterPhantomStaged = true
    }
    if (current.phase === 'wake' || current.phase === 'rise') {
      player.yaw = openingSpawn.yaw + Math.max(-0.55, Math.min(0.55, player.yaw - openingSpawn.yaw))
      player.pitch = Math.max(-0.5, Math.min(0.33, player.pitch))
    }
    const target = reminderLookTarget(player.opening, player)
    if (target && lookX === 0 && lookY === 0) {
      const dx = target[0] - player.x
      const dz = target[2] - player.z
      const distance = Math.hypot(dx, dz)
      // Ease off when the actor passes close to the camera to avoid a sudden turn.
      const tracking = Math.max(0, Math.min(1, (distance - 0.35) / 0.45))
      const yaw = Math.atan2(dx, -dz)
      const pitch = Math.atan2(player.y + player.height - 0.12 - target[1], distance)
      const blend = (1 - Math.exp(-delta * 5)) * tracking
      player.yaw += Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)) * blend
      player.pitch += (pitch - player.pitch) * blend
    }
    if (current.phase === 'rise' && player.opening.phase === 'chores') return openingPlayerReady(player)
    const exitPose = bedroomExitPose(player.opening)
    if (exitPose) {
      return { ...player, ...exitPose, y: 0, height: standingHeight, crouchProgress: 0, grounded: true,
        verticalSpeed: 0, airSpeedX: 0, airSpeedZ: 0, jumpBuffer: 0 }
    }
    if (cutsPlayerControl(current) || cutsPlayerControl(player.opening)) return player
  }
  if (input.interact && canOpenDoor(player)) player.doorOpen = true
  if (input.interact) {
    const interaction = houseInteraction(player)
    if (interaction === 'link') player.houseLinkOpen = true
    if (interaction === 'finish') return grabCamera(player)
    if (interaction === 'collapse-open') player.collapseDoorOpen = true
    if (interaction === 'collapse-close') player.collapseDoorOpen = false
    if (interaction === 'storage-open' || interaction === 'storage-close') player.storageDoorOpen = interaction === 'storage-open'
    if (interaction === 'key') player.exitKeyTaken = true
    if (interaction === 'try-lock' || interaction === 'no-key') player.exitLockAttempts++
    if (interaction === 'note') return { ...player, exitNoteOpen: true, jumpBuffer: 0 }
  }
  const doorTarget = Number(player.storageDoorOpen)
  if (player.storageDoorProgress !== doorTarget) {
    const progress = Math.max(0, Math.min(1, player.storageDoorProgress + (doorTarget ? 1 : -1)*delta/.85))
    const hitsPlayer = storageDoorPanels(progress).some(panel =>
      overlaps(panel, player.x, player.y, player.z, player.height, player.x, player.z))
    if (!hitsPlayer) player.storageDoorProgress = progress
  }
  if (player.traversal) {
    const moving = advanceTraversal(player, player.traversal, delta)
    if (player.opening) moving.opening = advanceTutorial(player.opening, previous, moving, input)
    return moving
  }
  const shouldCrouch = input.crouch || (player.crouchProgress > 0 &&
    blocked(player.x, player.y, player.z, standingHeight, player))
  const crouchStep = delta / crouchTransitionSeconds
  const crouchProgress = Math.max(0, Math.min(1, player.crouchProgress + (shouldCrouch ? crouchStep : -crouchStep)))
  if (crouchProgress !== player.crouchProgress) {
    player.crouchProgress = crouchProgress
    const easedCrouch = crouchProgress * crouchProgress * (3 - 2 * crouchProgress)
    player.height = standingHeight + (crouchingHeight - standingHeight) * easedCrouch
  }

  const grounded = player.grounded
  // Keep a jump pressed just before touchdown, or sampled on a zero-time frame.
  player.jumpBuffer = input.crouch ? 0 : input.jump ? jumpBufferSeconds : Math.max(0, player.jumpBuffer - delta)
  const takingOff = grounded && delta > 0 && player.jumpBuffer > 0 && player.crouchProgress === 0
  if (takingOff) player.jumpBuffer = 0
  // Choose traversal only after resolving the jump, so sprint takes priority in grab range.
  if (takingOff && !input.sprint) {
    if (player.opening && mantleReady(player)) {
      const traversal = startTraversal(player, tutorialMantle, 'climb') ?? startTraversal(player, undefined, 'climb')
      if (traversal) {
        const climbing = advanceTraversal(player, traversal, delta)
        climbing.opening = advanceTutorial(player.opening, previous, climbing, input)
        return climbing
      }
    }
    if (input.forward > 0) {
      const traversal = startTraversal(player)
      if (traversal) return advanceTraversal(player, traversal, delta)
    }
  }
  const speed = player.crouchProgress > 0 ? crouchSpeed : input.sprint ? runSpeed : walkSpeed
  const inputLength = Math.max(1, Math.hypot(input.side, input.forward))
  const sideSpeed = input.side * strafeSpeedMultiplier * speed / inputLength
  const forwardSpeed = input.forward / inputLength * (takingOff && input.forward > 0
    ? (input.sprint ? runningJumpForwardSpeed : walkingJumpForwardSpeed)
    : speed * (input.forward < 0 ? backwardSpeedMultiplier : 1))
  const movementYaw = passage && player.crawlLook ? player.crawlLook.axis : player.yaw
  const sinYaw = Math.sin(movementYaw)
  const cosYaw = Math.cos(movementYaw)
  const moveSpeedX = sideSpeed * cosYaw + forwardSpeed * sinYaw
  const moveSpeedZ = sideSpeed * sinYaw - forwardSpeed * cosYaw
  if (takingOff) {
    player.verticalSpeed = jumpSpeed
    player.airSpeedX = moveSpeedX
    player.airSpeedZ = moveSpeedZ
  } else if (player.steppedOff && (input.side !== 0 || input.forward !== 0)) {
    const changeX = moveSpeedX - player.airSpeedX
    const changeZ = moveSpeedZ - player.airSpeedZ
    const change = Math.hypot(changeX, changeZ)
    const steer = change > 0 ? Math.min(1, dropSteeringAcceleration * delta / change) : 0
    player.airSpeedX += changeX * steer
    player.airSpeedZ += changeZ * steer
  }
  const x = player.x + (grounded ? moveSpeedX : player.airSpeedX) * delta
  const z = player.z + (grounded ? moveSpeedZ : player.airSpeedZ) * delta
  // A jump that starts against a low step is still rising when the first frames are
  // blocked; keep the takeoff momentum so the body carries over once the feet clear it.
  if (blocked(x, player.y, player.z, player.height, player)) {
    if (grounded && !takingOff) player.airSpeedX = 0
  } else if (aboveStairs(player.y, stairHeight(x, player.z))) player.x = x
  const nextStair = stairHeight(player.x, z)
  const followsStair = grounded && !takingOff && nextStair !== undefined && Math.abs(nextStair - player.y) <= 0.18
  const stepY = followsStair ? nextStair : player.y
  if (blocked(player.x, stepY, z, player.height, player)) {
    if (grounded && !takingOff) player.airSpeedZ = 0
  } else if (aboveStairs(stepY, nextStair)) {
    player.z = z
    player.y = stepY
  }

  const ground = groundBelow(player.x, player.y, player.z, player.opening)
  if (grounded && !takingOff && delta > 0 && player.y > ground) {
    // Keep the actual step velocity when support ends at a platform edge.
    player.airSpeedX = (player.x - previous.x) / delta
    player.airSpeedZ = (player.z - previous.z) / delta
    player.steppedOff = true
  }
  if (player.y > ground || player.verticalSpeed > 0) {
    const nextY = Math.max(ground, player.y + (player.verticalSpeed - gravity * delta / 2) * delta)
    if (blocked(player.x, nextY, player.z, player.height, player)) {
      player.verticalSpeed = 0
    } else {
      player.y = nextY
      player.verticalSpeed = nextY === ground ? 0 : player.verticalSpeed - gravity * delta
    }
  }
  player.grounded = player.y === ground && player.verticalSpeed === 0
  if (player.grounded) {
    player.airSpeedX = 0
    player.airSpeedZ = 0
    player.steppedOff = false
  }
  // Once the exit is unlocked, walking into the trigger starts the take.
  if (nearFrontDoor(player)) return grabCamera(player)
  if (player.opening && doorReleased(player.opening) && player.collapseLightningAge === null &&
    player.x >= 1.75 && player.x <= 3.90 && player.z >= 15.39 && player.z <= collapseSouth && player.y >= -.05 && player.y < 1.04) {
    player.collapseLightningAge = 0
  }
  if (player.opening) player.opening = advanceTutorial(player.opening, previous, player, input)
  if (previous.sisterPhantomAge !== null) {
    const age = Math.min(sisterPhantomDoorTime, previous.sisterPhantomAge + delta)
    player.sisterPhantomAge = age
    if (collapseDoorMotion(previous) > .84 && collapseDoorMotion(player) <= .84 &&
      overlaps(collapseDoor, player.x, player.y, player.z, player.height, player.x, player.z)) {
      player.collapseDoorOpen = true
    }
    if (previous.sisterPhantomAge < sisterPhantomDoorTime && age >= sisterPhantomDoorTime) {
      player.sisterPhantomDoorPlayed = !player.collapseDoorOpen
    }
  } else if (player.sisterPhantomStaged && !previous.grounded && previous.y > 0 && player.grounded && player.y === 0 &&
    player.x >= -3.21 && player.x <= -1.08 && player.z > 12.04 && player.z < 14.20) {
    // Start on the storage-room touchdown, below the raised mantle shelf.
    player.sisterPhantomAge = 0
  }
  return player
}

