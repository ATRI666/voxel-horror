import { Materials } from '@forgeax/engine/render'
import { quat } from '@forgeax/engine/math'
import type { SceneEntity } from '@forgeax/engine/types'
import { heldItemClearance, type Player, type Vec3 } from '../src/graybox.ts'
import { flashlightSill } from '../src/house-blockout.ts'

export const flashlightGrip = 'player-flashlight-grip'
export const flashlightBeam = 'player-flashlight-beam'
export const flashlightTool = 'player-flashlight-tool'
export const flashlightPickup = 'ruin-flashlight-pickup'
export const flashlightHome: Vec3 = [.21, -.18, -.49]
export const flashlightHidden: Vec3 = [0, -60, 0]
export const flashlightIntensity = 15
export const pickupContact = .29
export const pickupDuration = .76
// The eye-mounted light must not project the first-person body onto nearby
// walls. Other lights still include this channel in their default caster mask.
export const firstPersonBodyShadowChannel = 0x00000001
const flashlightCasterChannels = 0xfffffffe

const finishes = {
  rubber: [[.022, .030, .031, 1], .08, .28],
  bevel: [[.060, .087, .086, 1], .09, .34],
  lens: [[.17, .22, .19, 1], .055, 1.35],
  button: [[.34, .11, .058, 1], .09, .24],
  sleeve: [[.034, .044, .048, 1], .06, .17],
  hand: [[.34, .18, .13, 1], .09, .33],
  knuckle: [[.45, .24, .18, 1], .09, .36],
} as const

const parts: readonly (readonly [name: string, finish: keyof typeof finishes, pos: Vec3, size: Vec3])[] = [
  ['barrel', 'rubber', [0, 0, .025], [.068, .066, .194]],
  ['tail', 'bevel', [0, 0, .126], [.072, .071, .027]],
  ['neck', 'bevel', [0, 0, -.070], [.085, .082, .060]],
  ['head', 'rubber', [0, 0, -.110], [.104, .099, .063]],
  ['rim', 'bevel', [0, 0, -.143], [.102, .097, .010]],
  ['lens', 'lens', [0, 0, -.150], [.073, .069, .007]],
  ['switch', 'button', [0, .036, -.020], [.024, .010, .029]],
  ['sleeve', 'sleeve', [.053, -.094, .215], [.109, .103, .256]],
  ['wrist', 'hand', [.022, -.064, .110], [.083, .077, .087]],
  ['palm', 'hand', [.031, -.028, .047], [.061, .077, .086]],
  ['fingers', 'knuckle', [-.004, -.039, .025], [.060, .033, .067]],
  ['thumb', 'knuckle', [.035, .012, .019], [.025, .029, .058]],
]
const toolPartCount = 7
const dot = (a: Vec3, b: Vec3) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
// The boards project over the back edge of the sill.
export const flashlightPickupPos: Vec3 = [
  flashlightSill.center[0] + .14,
  flashlightSill.center[1] + flashlightSill.size[1]/2 + .05,
  flashlightSill.center[2] + .06,
]
const identity = [0, 0, 0, 1] as const
const ease = (t: number) => t*t*(3 - 2*t)

export function flashlightPickupTarget(player: Player, eye: Vec3, forward: Vec3) {
  if (player.housePhase !== 'explore' || player.exitNoteOpen || !player.grounded || player.traversal ||
    !['tutorial', 'explore'].includes(player.opening?.phase ?? '')) return null
  const offset: Vec3 = [flashlightPickupPos[0]-eye[0], flashlightPickupPos[1]-eye[1], flashlightPickupPos[2]-eye[2]]
  const distance = Math.hypot(...offset)
  if (distance > 1.35 || dot(offset, forward) < .88 * distance ||
    heldItemClearance(player, eye, [{ offset, halfSize: [0, 0, 0] }]) < 1) return null
  return offset
}

export function flashlightPickupPose(time: number, eye: Vec3, forward: Vec3, right: Vec3, up: Vec3, cameraQuat: ArrayLike<number>) {
  const offset: Vec3 = [flashlightPickupPos[0]-eye[0], flashlightPickupPos[1]-eye[1], flashlightPickupPos[2]-eye[2]]
  const contact: Vec3 = [dot(offset, right), dot(offset, up), -dot(offset, forward)]
  const approaching = time < pickupContact
  const t = ease(approaching ? time/pickupContact : (time-pickupContact)/(pickupDuration-pickupContact))
  const start: Vec3 = approaching ? [.32, -.64, -.34] : contact
  const end = approaching ? contact : flashlightHome
  const rotationAtContact = quat.invert(quat.create(), Array.from(cameraQuat))
  const rotation = quat.slerp(quat.create(), approaching ? identity : rotationAtContact,
    approaching ? rotationAtContact : identity, t)
  return {
    pos: [start[0]+(end[0]-start[0])*t, start[1]+(end[1]-start[1])*t + (approaching ? 0 : .13*Math.sin(Math.PI*t)),
      start[2]+(end[2]-start[2])*t] as Vec3,
    quat: Array.from(rotation),
  }
}

export function flashlightMarker(offset: Vec3, forward: Vec3, right: Vec3, up: Vec3, fov: number) {
  const scale = 50 / (dot(offset, forward) * Math.tan(fov / 2))
  return [Math.round(dot(offset, right)*scale*10)/10, Math.round((50-dot(offset, up)*scale)*10)/10] as const
}

export function flashlightClearance(player: Player, eye: Vec3, forward: Vec3,
  right: Vec3 = [Math.cos(player.yaw), 0, Math.sin(player.yaw)]) {
  const up: Vec3 = [-right[2]*forward[1], right[2]*forward[0]-right[0]*forward[2], right[0]*forward[1]]
  const xyz = (axis: (i: 0|1|2) => number): Vec3 => [axis(0),axis(1),axis(2)]
  return heldItemClearance(player, eye, parts.map(([, , pos, size]) => ({
    offset: xyz(i => right[i]*(flashlightHome[0]+pos[0])
      + up[i]*(flashlightHome[1]+pos[1]) - forward[i]*(flashlightHome[2]+pos[2])),
    halfSize: xyz(i => (Math.abs(right[i])*size[0] + Math.abs(up[i])*size[1]
      + Math.abs(forward[i])*size[2])/2),
  })))
}

const materialKey = (finish: string, lit: boolean) => `material/flashlight-${finish}-${lit ? 'on' : 'off'}`
export function flashlightMaterials() {
  return Object.fromEntries(Object.entries(finishes).flatMap(([finish, [tint, off, on]]) =>
    [false, true].map(lit => [materialKey(finish, lit), Materials.standard({
      surfaceModule: 'voxel_horror::ruin_surface', colorSpace: 'linear',
      parameters: [{ name: 'tint', type: 'color' }, { name: 'metal', type: 'f32' }, { name: 'roughness', type: 'f32' }, { name: 'glow', type: 'f32' }],
      values: { tint, metal: 0, roughness: .82, glow: lit ? on : off },
    })])))
}

export const flashlightHeldMaterials = parts.map(([name, finish]) => ({
  id: `player-flashlight-${name}`, off: materialKey(finish, false), on: materialKey(finish, true),
}))

export function flashlightEntities(guid: (key: string) => string, ruinRoot: string): Record<string, SceneEntity> {
  function mesh(pos: Vec3, scale: Vec3, finish: keyof typeof finishes, parent: string, name: string, held: boolean): SceneEntity {
    return { components: {
      Name: { value: name }, Transform: { pos, scale }, ChildOf: { parent },
      MeshFilter: { assetHandle: guid('mesh/trim') },
      MeshRenderer: { materials: [guid(materialKey(finish, false))] },
      ShadowParticipation: { cast: !held, receive: !held },
    } }
  }
  return {
    [flashlightGrip]: { components: {
      Name: { value: flashlightGrip }, Transform: { pos: flashlightHidden }, ChildOf: { parent: 'camera' },
    } },
    [flashlightTool]: { components: {
      Name: { value: flashlightTool }, Transform: {}, ChildOf: { parent: flashlightGrip },
    } },
    [flashlightPickup]: { components: {
      Name: { value: flashlightPickup }, Transform: { pos: flashlightPickupPos }, ChildOf: { parent: ruinRoot },
    } },
    [flashlightBeam]: { components: {
      Name: { value: flashlightBeam }, Transform: {},
      // One shadow map covers both the bright inner cone and its wide, feathered skirt.
      SpotLight: {
        direction: [0, 0, -1], color: [.88, .94, 1], intensity: 0, range: 11,
        innerConeDeg: 11, outerConeDeg: 42, castShadow: false, nearPlane: .08, normalBias: .014,
        shadowCasterChannels: flashlightCasterChannels,
      },
    } },
    ...Object.fromEntries(parts.map(([name, finish, pos, scale], i) => [
      `player-flashlight-${name}`, mesh(pos, scale, finish, i < toolPartCount ? flashlightTool : flashlightGrip, name, true),
    ])),
    ...Object.fromEntries(parts.slice(0, toolPartCount).map(([name, finish, pos, scale]) => [
      `ruin-flashlight-${name}`, mesh(pos, scale, finish, flashlightPickup, name, false),
    ])),
  }
}
