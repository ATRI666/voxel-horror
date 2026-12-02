import { frontDoor, lowerFloor } from './house-blockout.ts'

// The entry-hall scare is one continuous locked-camera take. Every duration,
// angle and distance lives here so the renderer, the DOM overlay and the
// headless checks all read the same numbers instead of drifting apart.
export const scareChannel = 'voxel-horror/scare'

/** Vertical field of view of the first-person camera (`perspective()` in the pack). */
export const cameraFieldOfView = Math.PI / 2.7

/** The camera aspect the projection maths assumes. */
export const cameraAspect = 16 / 9

/** The take starts this far in front of the door, automatically. */
export const scareTriggerDistance = 4

export const scareTimeline = {
  /** Forced pan from wherever the player looked onto the door centre. */
  turn: 0.6,
  /** Left leaf swings in with ease-in-out. */
  door: 1.1,
  /** Dead silence once the door stands open. */
  dead: 0.12,
  /** She takes half a step out of the black and fades in. */
  emerge: 0.34,
  /** Accelerating rush that closes the gap. */
  rush: 0.11,
  /** Hard shake; the frame keeps blackening through it. */
  impact: 0.22,
  /** Black finishes filling the frame. */
  fade: 0.5,
  /** Black stays put until the scream runs out. */
  hold: 2.9,
} as const

export const scareShape = {
  /** Opening angle of the left leaf, in radians. */
  doorAngle: (106 * Math.PI) / 180,
  /** How far she steps out of the doorway while fading in, in metres. */
  emergeStep: 0.12,
  /** The scream starts this long before the rush commits. */
  screamLead: 0.09,
  /** Length of the scream asset. */
  screamSeconds: 3.02,
  /** Silhouette height in metres; matches the standing eye height. */
  figureHeight: 1.72,
  /** Aspect of the figure artwork (width / height). */
  figureAspect: 232 / 956,
  /** Distance the rush covers; the take ends this close to the lens. */
  rushTravel: 3.56,
  /** Never let her pass through the lens if the trigger fired too late. */
  minimumStandoff: 0.3,
  /** Lean into the rush. */
  rushRoll: (2.5 * Math.PI) / 180,
  /** Hard shake amplitude at the moment of contact, in metres / radians. */
  shakeOffset: 0.055,
  shakeRoll: (1.7 * Math.PI) / 180,
  /** Share of the frame that black has eaten by the end of the impact. */
  swallowedArea: 0.4,
} as const

const t = scareTimeline

const turnStart = 0
const doorStart = turnStart + t.turn
const doorEnd = doorStart + t.door
const deadEnd = doorEnd + t.dead
const emergeEnd = deadEnd + t.emerge
const rushEnd = emergeEnd + t.rush
const impactEnd = rushEnd + t.impact
const fadeEnd = impactEnd + t.fade
const holdEnd = fadeEnd + t.hold

/** Absolute seconds into the take for each beat. */
export const scareCue = {
  turnStart,
  doorStart,
  doorEnd,
  deadEnd,
  emergeEnd,
  rushEnd,
  impactEnd,
  fadeEnd,
  holdEnd,
  /** The scream drops in just before she commits to the rush. */
  screamStart: emergeEnd - scareShape.screamLead,
  /** Black starts eating the frame halfway through the impact. */
  swallowStart: rushEnd + t.impact * 0.5,
  /** Total length of the take. */
  total: holdEnd,
} as const

/** Door plane in world space, plus the hinge the leaf turns on. */
export const scareDoor = {
  x: frontDoor.center[0],
  z: frontDoor.center[2],
  floor: lowerFloor,
  top: lowerFloor + 2.16,
  /** Vertical centre of the opening. */
  midY: frontDoor.center[1],
  /** Hinge sits on the north edge of the opening. */
  hingeZ: frontDoor.center[2] - frontDoor.size[2] / 2,
  /** The leaf is `frontDoor.size[2]` wide and hinged at `hingeZ`. */
  leafWidth: frontDoor.size[2],
  /** Open edge of the opening. */
  openZ: frontDoor.center[2] + frontDoor.size[2] / 2,
} as const

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

/** Cubic ease-in-out. */
export const easeInOut = (value: number) => {
  const x = clamp01(value)
  return x * x * (3 - 2 * x)
}

export const doorSwingAt = (time: number) =>
  scareShape.doorAngle * easeInOut((time - doorStart) / t.door)

/** Signed shortest angular distance from `from` to `to`. */
export function shortestAngle(from: number, to: number): number {
  let delta = (to - from) % (2 * Math.PI)
  if (delta > Math.PI) delta -= 2 * Math.PI
  if (delta < -Math.PI) delta += 2 * Math.PI
  return delta
}

export type Look = { readonly yaw: number, readonly pitch: number }

/**
 * Look angles that point from `eye` at `target` in this camera's convention
 * (`focus = eye + [cos(pitch)sin(yaw), -sin(pitch), -cos(pitch)cos(yaw)]`).
 */
export function lookAtTarget(
  eye: readonly [number, number, number],
  target: readonly [number, number, number],
): Look {
  const dx = target[0] - eye[0]
  const dy = target[1] - eye[1]
  const dz = target[2] - eye[2]
  return {
    yaw: Math.atan2(dx, -dz),
    pitch: Math.atan2(-dy, Math.max(1e-6, Math.hypot(dx, dz))),
  }
}

/** Forced pan onto the door, easing out of wherever the player was looking. */
export function lockedLook(from: Look, target: Look, time: number): Look {
  const blend = easeInOut(time / t.turn)
  return {
    yaw: from.yaw + shortestAngle(from.yaw, target.yaw) * blend,
    pitch: from.pitch + (target.pitch - from.pitch) * blend,
  }
}

export type Silhouette = {
  readonly visible: boolean
  /** Horizontal gap between the camera and her, in metres. */
  readonly distance: number
  readonly opacity: number
  readonly roll: number
}

/**
 * Distance / opacity / lean of the silhouette at `time`.
 * `doorDistance` is the camera-to-door gap frozen when the take started.
 */
export function silhouetteAt(time: number, doorDistance: number): Silhouette {
  const reach = Math.min(scareShape.rushTravel, Math.max(0, doorDistance - scareShape.minimumStandoff))
  const standoff = Math.max(scareShape.minimumStandoff, doorDistance)
  if (time < deadEnd) return { visible: false, distance: standoff, opacity: 0, roll: 0 }
  if (time < emergeEnd) {
    const progress = clamp01((time - deadEnd) / t.emerge)
    return {
      visible: true,
      distance: standoff - scareShape.emergeStep * progress,
      opacity: progress,
      roll: 0,
    }
  }
  if (time < rushEnd) {
    const progress = clamp01((time - emergeEnd) / t.rush)
    const from = standoff - scareShape.emergeStep
    // Accelerating: nearly the whole gap disappears in the final frames.
    const closing = progress * progress * progress
    return {
      visible: true,
      distance: from - reach * closing,
      opacity: 1,
      roll: scareShape.rushRoll * progress,
    }
  }
  return {
    visible: true,
    distance: standoff - scareShape.emergeStep - reach,
    opacity: 1,
    roll: scareShape.rushRoll,
  }
}

/** Deterministic pseudo-noise so every replay shakes the same way. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453
  return (value - Math.floor(value)) * 2 - 1
}

export type Shake = { readonly right: number, readonly up: number, readonly roll: number }

export function shakeAt(time: number): Shake {
  if (time < rushEnd || time >= impactEnd) return { right: 0, up: 0, roll: 0 }
  const progress = (time - rushEnd) / t.impact
  const decay = 1 - progress * progress
  const step = Math.round(time * 200)
  return {
    right: noise(step) * scareShape.shakeOffset * decay,
    up: noise(step + 91) * scareShape.shakeOffset * decay,
    roll: noise(step + 173) * scareShape.shakeRoll * decay,
  }
}

/**
 * Radius of the growing black disc, in percent of the length a CSS
 * `circle(<r>%)` uses (that reference is `sqrt(w² + h²) / sqrt(2)`), so the
 * overlay can hand the number straight to `clip-path: circle(<r>% at 50% 50%)`
 * and stay correct at any window shape.
 * A disc of radius `R` covers `π R² / (w · h)` of the frame, so the 40% beat is
 * `R = sqrt(0.4 · w · h / π)`.
 */
const frameWidth = 16
const frameHeight = 9
const circleReference = Math.hypot(frameWidth, frameHeight) / Math.SQRT2
const swallowedRadius = 100 * Math.sqrt(
  (scareShape.swallowedArea * frameWidth * frameHeight) / (Math.PI * circleReference * circleReference),
)

export function blackoutRadiusAt(time: number): number {
  if (time < scareCue.swallowStart) return 0
  if (time < impactEnd) {
    return swallowedRadius * easeInOut((time - scareCue.swallowStart) / (impactEnd - scareCue.swallowStart))
  }
  if (time < fadeEnd) return swallowedRadius + (100 - swallowedRadius) * easeInOut((time - impactEnd) / t.fade)
  return 100
}

export type ScarePhase = 'scare' | 'blackout' | 'complete'

export function scarePhaseAt(time: number): ScarePhase {
  if (time >= holdEnd) return 'complete'
  if (time >= fadeEnd) return 'blackout'
  return 'scare'
}

/** True once the scream should be audible. */
export const screamStarted = (time: number) => time >= scareCue.screamStart

export type Vec3Tuple = readonly [number, number, number]

export const subtract = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple =>
  [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

export const cross = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export function normalize(a: Vec3Tuple): Vec3Tuple {
  const length = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}

export const dot = (a: Vec3Tuple, b: Vec3Tuple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function scale(a: Vec3Tuple, factor: number): Vec3Tuple {
  return [a[0] * factor, a[1] * factor, a[2] * factor]
}

export function add(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

export type CameraBasis = {
  readonly eye: Vec3Tuple
  readonly forward: Vec3Tuple
  readonly right: Vec3Tuple
  readonly up: Vec3Tuple
}

export function cameraBasis(eye: Vec3Tuple, target: Vec3Tuple): CameraBasis {
  const forward = normalize(subtract(target, eye))
  const right = normalize(cross(forward, [0, 1, 0]))
  return { eye, forward, right, up: cross(right, forward) }
}

export type ScreenPoint = { readonly x: number, readonly y: number }

/**
 * Project a world point to viewport percentages (0–100, origin top-left).
 * Returns `null` when the point sits behind the camera.
 */
export function projectToScreen(
  basis: CameraBasis,
  point: Vec3Tuple,
  aspect = cameraAspect,
): ScreenPoint | null {
  const view = subtract(point, basis.eye)
  const depth = dot(view, basis.forward)
  if (depth <= 0.02) return null
  const halfHeight = Math.tan(cameraFieldOfView / 2)
  const halfWidth = halfHeight * aspect
  return {
    x: 50 + (dot(view, basis.right) / depth) / halfWidth * 50,
    y: 50 - (dot(view, basis.up) / depth) / halfHeight * 50,
  }
}

export type ScareSetup = {
  /** Frozen camera eye for the whole take. */
  readonly eye: Vec3Tuple
  /** Frozen look target: the middle of the doorway. */
  readonly target: Vec3Tuple
  readonly aspect: number
  /** Frozen horizontal gap between the camera and the door plane. */
  readonly doorDistance: number
}

export function makeScareSetup(
  eye: Vec3Tuple,
  aspect = cameraAspect,
  target: Vec3Tuple = [frontDoor.center[0], frontDoor.center[1], frontDoor.center[2]],
): ScareSetup {
  return {
    eye,
    target,
    aspect,
    doorDistance: Math.hypot(target[0] - eye[0], target[2] - eye[2]),
  }
}

/** Ground position of her feet for a given metred horizontal gap. */
export function silhouetteFeet(setup: ScareSetup, distance: number): readonly [number, number] {
  const [fromX, , fromZ] = setup.target
  const [toX, , toZ] = setup.eye
  const span = Math.hypot(fromX - toX, fromZ - toZ) || 1
  const keep = Math.max(0, Math.min(1, distance / span))
  return [toX + (fromX - toX) * keep, toZ + (fromZ - toZ) * keep]
}

export type SilhouetteQuad = {
  /** Viewport percentages, origin top-left. */
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
  readonly opacity: number
  readonly roll: number
}

/** Screen-space box of the silhouette, or `null` while she is hidden. */
export function silhouetteQuad(setup: ScareSetup, time: number): SilhouetteQuad | null {
  const figure = silhouetteAt(time, setup.doorDistance)
  if (!figure.visible || figure.opacity <= 0) return null
  const basis = cameraBasis(setup.eye, setup.target)
  const [x, z] = silhouetteFeet(setup, figure.distance)
  const feet: Vec3Tuple = [x, scareDoor.floor, z]
  const head: Vec3Tuple = [x, scareDoor.floor + scareShape.figureHeight, z]
  const bottom = projectToScreen(basis, feet, setup.aspect)
  const top = projectToScreen(basis, head, setup.aspect)
  if (!bottom || !top) return null
  const height = bottom.y - top.y
  if (height <= 0.01) return null
  const width = height * scareShape.figureAspect / setup.aspect
  return {
    left: bottom.x - width / 2,
    top: top.y,
    width,
    height,
    opacity: figure.opacity,
    roll: (figure.roll * 180) / Math.PI,
  }
}

/**
 * Corner points of the still-dark part of the doorway, in viewport percentages,
 * in the order top-left, top-right, bottom-right, bottom-left.
 * The leaf is hinged on the north edge, so black is revealed from the south.
 */
export function voidPolygon(setup: ScareSetup, time: number): readonly ScreenPoint[] | null {
  const covered = scareDoor.leafWidth * Math.cos(doorSwingAt(time))
  const from = scareDoor.hingeZ + Math.max(0, Math.min(scareDoor.leafWidth, covered))
  const to = scareDoor.openZ
  if (to - from < 0.02) return null
  const basis = cameraBasis(setup.eye, setup.target)
  const corners: Vec3Tuple[] = [
    [scareDoor.x, scareDoor.top, from],
    [scareDoor.x, scareDoor.top, to],
    [scareDoor.x, scareDoor.floor, to],
    [scareDoor.x, scareDoor.floor, from],
  ]
  const projected: ScreenPoint[] = []
  for (const corner of corners) {
    const point = projectToScreen(basis, corner, setup.aspect)
    if (!point) return null
    projected.push(point)
  }
  return projected
}

/** `clip-path: polygon(...)` value for `voidPolygon`. */
export const polygonPath = (points: readonly ScreenPoint[]) =>
  `polygon(${points.map(point => `${point.x.toFixed(3)}% ${point.y.toFixed(3)}%`).join(',')})`

/**
 * Screen-space offset (viewport percentages) and roll (degrees) that keeps a DOM
 * layer glued to a world plane `depth` metres ahead while the camera shakes.
 */
export function overlayShift(
  depth: number,
  shake: Shake,
  aspect = cameraAspect,
): { readonly x: number, readonly y: number, readonly roll: number } {
  if (shake.right === 0 && shake.up === 0 && shake.roll === 0) return { x: 0, y: 0, roll: 0 }
  const halfHeight = Math.tan(cameraFieldOfView / 2) * Math.max(0.1, depth)
  return {
    x: -(shake.right / halfHeight) / aspect * 50,
    y: (shake.up / halfHeight) * 50,
    roll: (-shake.roll * 180) / Math.PI,
  }
}

/**
 * Camera transform for the take: frozen eye, forced look, then the impact shake
 * layered on top.
 */
export function scareCamera(
  setup: ScareSetup,
  from: Look,
  time: number,
): { eye: Vec3Tuple, focus: Vec3Tuple, up: Vec3Tuple } {
  const look = lockedLook(from, lookAtTarget(setup.eye, setup.target), time)
  const forward: Vec3Tuple = [
    Math.cos(look.pitch) * Math.sin(look.yaw),
    -Math.sin(look.pitch),
    -Math.cos(look.pitch) * Math.cos(look.yaw),
  ]
  const right = normalize(cross(forward, [0, 1, 0]))
  const levelUp = cross(right, forward)
  const shake = shakeAt(time)
  const eye = add(add(setup.eye, scale(right, shake.right)), scale(levelUp, shake.up))
  // Rolling the up vector tilts the picture without moving the lens.
  const rolled = add(scale(levelUp, Math.cos(shake.roll)), scale(right, Math.sin(shake.roll)))
  return { eye, focus: add(eye, forward), up: rolled }
}

/**
 * One serialisable frame of the overlay: everything the DOM layer needs, and
 * everything the headless checks assert on. `null` quads mean "not on screen".
 */
export type ScareOverlay = {
  readonly time: number
  readonly phase: ScarePhase
  /** `clip-path: polygon(...)` for the still-black part of the doorway. */
  readonly voidPath: string | null
  readonly figure: SilhouetteQuad | null
  /** Radius of the black swallow, as percent of the distance to the farthest corner. */
  readonly blackout: number
  /** Screen shift that keeps the overlay glued to the world while the camera shakes. */
  readonly shift: { readonly x: number, readonly y: number, readonly roll: number }
  /** True once the scream should have started. */
  readonly scream: boolean
}

export function scareOverlay(setup: ScareSetup, time: number): ScareOverlay {
  const corners = voidPolygon(setup, time)
  const figure = silhouetteQuad(setup, time)
  const shake = shakeAt(time)
  return {
    time,
    phase: scarePhaseAt(time),
    voidPath: corners ? polygonPath(corners) : null,
    figure,
    blackout: blackoutRadiusAt(time),
    shift: overlayShift(Math.max(scareShape.minimumStandoff, silhouetteAt(time, setup.doorDistance).distance), shake, setup.aspect),
    scream: screamStarted(time),
  }
}

