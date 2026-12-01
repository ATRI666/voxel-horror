export type Vec3 = readonly [number, number, number]
export type Block = { id: string, center: Vec3, size: Vec3, surface: 'floor' | 'wall' | 'lintel' | 'door' | 'trim' }

export const spawn = { x: 0, z: 2.4 }
export const standingHeight = 1.72
export const crouchingHeight = 1.02
export const lookSettingsChannel = 'voxel-horror/look-settings'
export const defaultLookSensitivity = 100
export const minLookSensitivity = 25
export const maxLookSensitivity = 200
const radiansPerPixel = 0.001
const maxMouseDelta = 240
const radius = 0.28
const crouchTransitionSeconds = 0.2
const jumpSpeed = 4.5
const gravity = 16
const block = (id: string, center: Vec3, size: Vec3, surface: Block['surface'] = 'wall'): Block =>
  ({ id, center, size, surface })

export const door = block('door', [0, 1.1, -11.8], [1.5, 2.2, 0.22], 'door')
export const blocks: readonly Block[] = [
  block('floor', [0, -0.18, -6.5], [6.6, 0.36, 21], 'floor'),
  block('room-left', [-3.15, 1.45, 0.8], [0.3, 2.9, 5.4]),
  block('room-right', [3.15, 1.45, 0.8], [0.3, 2.9, 5.4]),
  block('room-back', [0, 1.45, 3.5], [6.6, 2.9, 0.3]),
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
]

export type Player = {
  x: number, y: number, z: number, verticalSpeed: number,
  yaw: number, pitch: number, height: number, crouchProgress: number, doorOpen: boolean,
}
export const startPlayer = (): Player => ({
  ...spawn, y: 0, verticalSpeed: 0, yaw: 0, pitch: 0, height: standingHeight, crouchProgress: 0, doorOpen: false,
})
export type Controls = {
  side: number, forward: number, lookX: number, lookY: number,
  sprint: boolean, crouch: boolean, interact: boolean, jump: boolean,
}

function overlaps(block: Block, x: number, y: number, z: number, height: number) {
  const [cx, cy, cz] = block.center
  const [width, depth, length] = block.size
  const dx = Math.max(0, Math.abs(x - cx) - width / 2)
  const dz = Math.max(0, Math.abs(z - cz) - length / 2)
  return cy - depth / 2 < y + height && cy + depth / 2 > y && dx * dx + dz * dz < radius * radius
}

function blocked(x: number, y: number, z: number, height: number, doorOpen: boolean) {
  return blocks.some(block => overlaps(block, x, y, z, height)) || (!doorOpen && overlaps(door, x, y, z, height))
}

export function canOpenDoor(player: Player) {
  if (player.doorOpen) return false
  const dx = door.center[0] - player.x
  const eye = player.y + player.height - 0.12
  const halfHeight = door.size[1] / 2
  const targetY = Math.max(door.center[1] - halfHeight, Math.min(eye, door.center[1] + halfHeight))
  const dy = targetY - eye
  const dz = door.center[2] - player.z
  const distance = Math.hypot(dx, dy, dz)
  const alignment = Math.cos(player.pitch) * (dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw))
    - dy * Math.sin(player.pitch)
  return distance <= 1.6 && alignment > distance * 0.75
}

export function updatePlayer(previous: Player, input: Controls, elapsed: number, sensitivity = defaultLookSensitivity): Player {
  const lookScale = Math.hypot(input.lookX, input.lookY) <= maxMouseDelta ? radiansPerPixel * sensitivity / 100 : 0
  const lookX = lookScale ? input.lookX * lookScale : 0
  const lookY = lookScale ? input.lookY * lookScale : 0
  const player = {
    ...previous,
    yaw: (previous.yaw + lookX) % (2 * Math.PI),
    pitch: Math.max(-1.45, Math.min(1.45, previous.pitch + lookY)),
  }
  if (input.interact && canOpenDoor(player)) player.doorOpen = true
  const delta = Math.max(0, Math.min(elapsed, 0.05))
  const shouldCrouch = input.crouch || (player.crouchProgress > 0 &&
    blocked(player.x, player.y, player.z, standingHeight, player.doorOpen))
  const crouchStep = delta / crouchTransitionSeconds
  const crouchProgress = Math.max(0, Math.min(1, player.crouchProgress + (shouldCrouch ? crouchStep : -crouchStep)))
  if (crouchProgress !== player.crouchProgress) {
    player.crouchProgress = crouchProgress
    const easedCrouch = crouchProgress * crouchProgress * (3 - 2 * crouchProgress)
    player.height = standingHeight + (crouchingHeight - standingHeight) * easedCrouch
  }

  const speed = player.crouchProgress > 0 ? 1.65 : input.sprint ? 5.6 : 3.4
  const stride = speed * delta / Math.max(1, Math.hypot(input.side, input.forward))
  const x = player.x + stride * (input.side * Math.cos(player.yaw) + input.forward * Math.sin(player.yaw))
  const z = player.z + stride * (input.side * Math.sin(player.yaw) - input.forward * Math.cos(player.yaw))
  if (!blocked(x, player.y, player.z, player.height, player.doorOpen)) player.x = x
  if (!blocked(player.x, player.y, z, player.height, player.doorOpen)) player.z = z

  if (delta > 0 && input.jump && !input.crouch && player.y === 0 && player.crouchProgress === 0) {
    player.verticalSpeed = jumpSpeed
  }
  if (player.y > 0 || player.verticalSpeed > 0) {
    const nextY = Math.max(0, player.y + (player.verticalSpeed - gravity * delta / 2) * delta)
    if (blocked(player.x, nextY, player.z, player.height, player.doorOpen)) {
      player.verticalSpeed = 0
    } else {
      player.y = nextY
      player.verticalSpeed = nextY === 0 ? 0 : player.verticalSpeed - gravity * delta
    }
  }
  return player
}

