import { Materials } from '@forgeax/engine/render'
import type { SceneEntity } from '@forgeax/engine/types'
import { heldItemClearance, type Player, type Vec3 } from '../src/graybox.ts'

export const flashlightGrip = 'player-flashlight-grip'
export const flashlightBeam = 'player-flashlight-beam'
export const flashlightHome: Vec3 = [.21, -.18, -.49]
export const flashlightHidden: Vec3 = [0, -60, 0]
export const flashlightIntensity = 55

const finishes = {
  rubber: '#263031',
  bevel: '#455453',
  lens: '#777f73',
  button: '#9d5c43',
  sleeve: '#333a3c',
  hand: '#9e7462',
  knuckle: '#b38773',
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

export function flashlightClearance(player: Player, eye: Vec3, forward: Vec3) {
  const right: Vec3 = [Math.cos(player.yaw), 0, Math.sin(player.yaw)]
  const up: Vec3 = [-right[2]*forward[1], right[2]*forward[0]-right[0]*forward[2], right[0]*forward[1]]
  const xyz = (axis: (i: 0|1|2) => number): Vec3 => [axis(0),axis(1),axis(2)]
  return heldItemClearance(player, eye, parts.map(([, , pos, size]) => ({
    offset: xyz(i => right[i]*(flashlightHome[0]+pos[0])
      + up[i]*(flashlightHome[1]+pos[1]) - forward[i]*(flashlightHome[2]+pos[2])),
    halfSize: xyz(i => (Math.abs(right[i])*size[0] + Math.abs(up[i])*size[1]
      + Math.abs(forward[i])*size[2])/2),
  })))
}

export function flashlightMaterials() {
  return Object.fromEntries(Object.entries(finishes).map(([finish, color]) =>
    [`material/flashlight-${finish}`, Materials.unlit(color)]))
}

export function flashlightEntities(guid: (key: string) => string): Record<string, SceneEntity> {
  return {
    [flashlightGrip]: { components: {
      Name: { value: flashlightGrip }, Transform: { pos: flashlightHidden }, ChildOf: { parent: 'camera' },
    } },
    [flashlightBeam]: { components: {
      Name: { value: flashlightBeam }, Transform: {},
      // One shadow map covers both the bright inner cone and its wide, feathered skirt.
      SpotLight: {
        direction: [0, 0, -1], color: [.88, .94, 1], intensity: 0, range: 11,
        innerConeDeg: 11, outerConeDeg: 42, castShadow: false, nearPlane: .08, normalBias: .014,
      },
    } },
    ...Object.fromEntries(parts.map(([name, finish, pos, scale]) => [`player-flashlight-${name}`, { components: {
      Name: { value: `player-flashlight-${name}` }, Transform: { pos, scale },
      ChildOf: { parent: flashlightGrip },
      MeshFilter: { assetHandle: guid('mesh/trim') },
      MeshRenderer: { materials: [guid(`material/flashlight-${finish}`)] },
      ShadowParticipation: { cast: false, receive: false },
    } }])),
  }
}
