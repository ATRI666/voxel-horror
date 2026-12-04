import type { EntityHandle, World } from '@forgeax/engine/ecs'
import { quat } from '@forgeax/engine/math'
import { Skin } from '@forgeax/engine/skinning'
import { Camera, Fog, PointLight, SpotLight } from '@forgeax/engine/render'
import { Name, Transform } from '@forgeax/engine/scene'
import type { Block, Player, Vec3 } from '../../src/graybox.ts'
import { ruinRevealed } from '../../src/ruin.ts'
import { bedroomDecor, houseDecor, openingObstacles } from '../../src/house-blockout.ts'
import { bedroomDoorLocal, bedroomSealBoards, bedroomSealProgress, bedroomHallFrame, bedroomPoint, bedroomWindowProgress, chores, openingDoorAngle, openingProps, sisterPose } from '../../src/opening.ts'
import { sisterPhantomDoorTime, sisterPhantomPose, sisterPhantomRunEnd, sisterPhantomSteps } from '../../src/sister-phantom.ts'
import { bedroomCurtains, bedroomDaylight, bedroomExterior, bedroomSash, bedroomSun, curtainHomes, sashHome, windowOpeningFor } from './bedroom.ts'

export const outsideBedroomScenery = 'outside-bedroom'
export const sisterSceneGuid = '01a23ac0-03c9-7ace-8e70-24bc7b62078b'
export const sisterActor = 'house-promise-sister'
const hidden: Vec3 = [0, -50, 0]
const axisY: Vec3 = [0, 1, 0]
const axisZ: Vec3 = [0, 0, 1]

export function openingScene(world: World, resolve: (id: string) => EntityHandle, sisterRoot: EntityHandle) {
  const actor = resolve(sisterActor)
  const door = resolve(bedroomDoorLocal.id)
  const seal = bedroomSealBoards.map(board => ({ board, entity: resolve(board.id), progress: 0 }))
  const daylight = resolve(bedroomDaylight)
  const sun = resolve(bedroomSun)
  const sash = resolve(bedroomSash)
  const curtains = bedroomCurtains.map(resolve)
  const fog = resolve('fog')
  const camera = resolve('camera')
  const house = resolve(outsideBedroomScenery)
  const exterior = resolve(bedroomExterior)
  let breezeTime = 0
  let lastWindow = -1
  let lastMorning: boolean | undefined
  let lastShowHouse: boolean | undefined
  const props = new Map(Object.values(openingProps).map(id => {
    const block = bedroomDecor.find(prop => prop.id === id)!
    return [id, { block, entity: resolve(id) }]
  }))
  const wreckage = [...openingObstacles, ...houseDecor.filter(prop => prop.id.startsWith('house-promise-hall-'))].map(block => ({ block, entity: resolve(block.id) }))
  const nodes = [...world.iterDescendants(sisterRoot)]
  const boneNames = ['Hips', 'Spine', 'Chest', 'Head', 'UpperArm.L', 'Forearm.L', 'UpperArm.R', 'Forearm.R',
    'Thigh.L', 'Shin.L', 'Foot.L', 'Thigh.R', 'Shin.R', 'Foot.R'] as const
  const named = new Map(nodes.flatMap(entity => {
    const name = world.get(entity, Name)
    return name.ok && !world.get(entity, Skin).ok ? [[name.value.value, entity] as const] : []
  }))
  const bones = boneNames.map(name => {
    const entity = named.get(name)
    if (entity === undefined) throw new Error('Missing Sister bone: ' + name)
    return entity
  })
  for (const entity of nodes) {
    if (world.get(entity, Skin).ok) world.set(entity, Skin, { joints: bones }).unwrap()
  }
  const rotation = quat.create()
  const boneRotation = (name: typeof boneNames[number], pitch: number, yaw = 0, roll = 0) => {
    quat.fromEuler(rotation, pitch, yaw, roll, 'XYZ')
    world.set(named.get(name)!, Transform, { quat: Array.from(rotation) }).unwrap()
  }
  let lastPose = false
  let lastWreckage: boolean | undefined
  let lastProps = ''
  let lastDoor = -1
  let seenTutorial = false
  let stairExitTime = -1
  const place = (entry: { block: Block; entity: EntityHandle }, pos: Vec3, scale = entry.block.size) => {
    world.set(entry.entity, Transform, { pos, scale }).unwrap()
  }
  return (player: Player, elapsed = 0) => {
    const state = player.opening
    if (!state) return
    if (state.phase === 'tutorial') {
      seenTutorial = true
      stairExitTime = -1
    } else if (state.phase === 'explore') {
      if (seenTutorial) stairExitTime = stairExitTime < 0 ? 0 : stairExitTime + elapsed
    } else {
      seenTutorial = false
      stairExitTime = -1
    }
    const take = player.sisterPhantomAge
    const inPhantomTake = player.sisterPhantomStaged && (take === null || take < sisterPhantomDoorTime)
    const pose = player.sisterPhantomStaged ? null : sisterPose(state, player, stairExitTime)
    if (inPhantomTake) {
      const age = take ?? 0
      const { at, yaw } = sisterPhantomPose(age)
      const gait = Math.max(0, Math.min(1, age / .13, (sisterPhantomRunEnd - age) / .18))
      const phase = (age - sisterPhantomSteps[0]!) * Math.PI / (sisterPhantomSteps[1]! - sisterPhantomSteps[0]!)
      const swing = Math.cos(phase) * gait
      quat.fromAxisAngle(rotation, axisY, yaw)
      world.set(actor, Transform, { pos: [at[0], at[1] + gait * .035 * Math.sin(phase) ** 2, at[2]], quat: Array.from(rotation) }).unwrap()
      boneRotation('Hips', 0, -.075 * swing, .035 * swing)
      boneRotation('Spine', -.15 * gait, .07 * swing, 0)
      boneRotation('Chest', -.06 * gait, .05 * swing, -.035 * swing)
      boneRotation('Head', .12 * gait)
      for (const [side, sign] of [['L', -1], ['R', 1]] as const) {
        const stride = sign * swing
        boneRotation(`Thigh.${side}`, .59 * stride - .05 * gait)
        boneRotation(`Shin.${side}`, -.08 * gait - .72 * Math.max(0, stride))
        boneRotation(`Foot.${side}`, -.18 * stride)
        boneRotation(`UpperArm.${side}`, -.48 * stride, 0, .09 * sign)
        boneRotation(`Forearm.${side}`, .12 + .57 * gait - .15 * stride)
      }
    } else if (pose) {
      // The rigged Sister faces local -Z.
      quat.fromAxisAngle(rotation, axisY, pose.yaw + Math.PI)
      const stance = pose.stance
      const breath = Math.sin(state.time * 2.1)
      const idleTilt = (1 - pose.talking) * 0.032 * Math.sin(state.time * 0.9)
      world.set(actor, Transform, { pos: [pose.at[0], pose.at[1] + pose.bob - stance * 0.008, pose.at[2]], quat: Array.from(rotation) }).unwrap()
      boneRotation('Hips', 0, -pose.stride * 0.055 + stance * 0.055, pose.stride * 0.026 + stance * 0.034 + (pose.hips ? 0.02 * Math.sin(state.time * 2.1) : 0))
      boneRotation('Spine', -pose.lean * 0.65, pose.stride * 0.045 + pose.talk * 0.022 - stance * 0.03, -stance * 0.022)
      boneRotation('Chest', -pose.lean * 0.25 + 0.015 * breath, -pose.stride * 0.03, pose.wave * 0.04 - stance * 0.014)
      boneRotation('Head', pose.lean * 0.22 + pose.talk * 0.048 + (pose.hips ? -0.02 : 0), pose.headYaw + pose.talk * 0.038, (pose.hips ? 0.045 * Math.sin(state.time * 1.35) : idleTilt) - pose.wave * 0.06)
      const rightReach = pose.tap * (0.82 + 0.19 * Math.sin(state.time * 17)) + 0.55 * pose.close + 0.52 * pose.push
      const rightForearmReach = pose.tap * 0.44 + pose.close * 0.30 + pose.push * 0.26
      const waveSwing = Math.sin(state.time * 6.5)
      for (const [side, sign] of [['L', -1], ['R', 1]] as const) {
        const legStancePitch = side === 'L' ? -0.02 * stance : 0.07 * stance
        const legStanceRoll = side === 'L' ? -0.022 * stance : 0.042 * stance
        const shinStance = side === 'L' ? -0.03 * stance : -0.14 * stance
        const footStance = side === 'L' ? 0.02 * stance : 0.06 * stance
        boneRotation(`Thigh.${side}`, sign * pose.stride * 0.33 + legStancePitch, 0, legStanceRoll)
        boneRotation(`Shin.${side}`, -Math.max(0, sign * pose.stride) * 0.34 - Math.max(0, -sign * pose.stride) * 0.10 + shinStance)
        boneRotation(`Foot.${side}`, -sign * pose.stride * 0.10 + footStance + (side === 'R' ? pose.footTap * 0.14 : 0))
        if (side === 'L' && pose.hipsL) {
          boneRotation('UpperArm.L', -0.18, 0, -0.48)
          boneRotation('Forearm.L', 0.42, 0, 1.15)
        } else if (side === 'L' && pose.point > 0.01) {
          boneRotation('UpperArm.L', 0.78 * pose.point, -0.24 * pose.point, -0.46 * pose.point)
          boneRotation('Forearm.L', 0.36 * pose.point, 0, -0.05 * pose.point)
        } else if (pose.wave > 0 && side === 'R') {
          boneRotation('UpperArm.R', 1.15 * pose.wave, 0, (0.42 + 0.14 * waveSwing) * pose.wave)
          boneRotation('Forearm.R', 0.65 * pose.wave, 0, (0.28 * waveSwing) * pose.wave)
        } else {
          const gest = side === 'L' ? pose.gestureL : pose.gestureR
          const armSwing = gest * (0.28 + 0.08 * Math.sin(state.time * 3.1))
          const forearmLift = gest * (0.35 + 0.10 * Math.sin(state.time * 3.1 + 0.6))
          boneRotation(`UpperArm.${side}`, -sign * pose.stride * 0.28 + (side === 'R' ? rightReach : 0) + armSwing, 0, sign * (0.04 * stance + gest * 0.10))
          boneRotation(`Forearm.${side}`, 0.12 + (side === 'R' ? rightForearmReach : 0) + forearmLift, 0, -sign * gest * 0.14)
        }
      }
    } else if (lastPose) world.set(actor, Transform, { pos: hidden }).unwrap()
    lastPose = inPhantomTake || Boolean(pose)

    const angle = openingDoorAngle(state)
    if (angle !== lastDoor) {
      const [x, y, z] = bedroomDoorLocal.center
      const half = bedroomDoorLocal.size[2] / 2
      const turned = (centerX: number, centerY: number, centerZ: number) => {
        const dz = centerZ - (z - half)
        return [x + (centerX - x) * Math.cos(angle) + dz * Math.sin(angle), centerY,
          z - half + dz * Math.cos(angle) - (centerX - x) * Math.sin(angle)]
      }
      quat.fromAxisAngle(rotation, axisY, angle)
      world.set(door, Transform, { pos: turned(x, y, z), quat: Array.from(rotation) }).unwrap()
      lastDoor = angle
    }
    for (const [i, entry] of seal.entries()) {
      const amount = bedroomSealProgress(state, i)
      if (amount === entry.progress) continue
      const [x,y,z] = entry.board.center
      const side = i === 1 ? -1 : 1
      quat.fromAxisAngle(rotation, axisZ, side*(.11 + (1-amount)*.38))
      world.set(entry.entity, Transform, {
        pos: amount > 0 ? [x+(1-amount)*side*.64,y+(1-amount)*.18,z] : hidden,
        quat: Array.from(rotation),
      }).unwrap()
      entry.progress = amount
    }
    const revealed = ['reveal', 'tutorial', 'explore'].includes(state.phase)
    if (revealed !== lastWreckage) {
      for (const entry of wreckage) {
        place(entry, revealed ? entry.block.center : hidden)
        if (entry.block.id.endsWith('cabinet') || entry.block.id.endsWith('beam')) {
          quat.fromAxisAngle(rotation, axisZ, entry.block.id.endsWith('cabinet') ? -0.61 : 0.17)
          world.set(entry.entity, Transform, { quat: Array.from(rotation) }).unwrap()
        }
      }
      lastWreckage = revealed
    }
    // Load the complete ruin while the opening door still masks the swap.
    const showHouse = ruinRevealed(player)
    if (showHouse !== lastShowHouse) {
      world.set(house, Transform, { pos: showHouse ? [0, 0, 0] : hidden }).unwrap()
      world.set(exterior, Transform, { pos: showHouse ? hidden : [0, 0, 0] }).unwrap()
      lastShowHouse = showHouse
    }
    const morning = !showHouse
    const lightingChanged = morning !== lastMorning
    if (lightingChanged) {
      world.set(fog, Fog, morning ? { color: [0.39, 0.52, 0.69], density: 0.011 } : { color: [0.012, 0.016, 0.024], density: 0.036 }).unwrap()
      world.set(camera, Camera, { clearColor: morning ? [0.34, 0.54, 0.79, 1] : [0.012, 0.016, 0.024, 1] }).unwrap()
      lastMorning = morning
    }
    if (morning) breezeTime += elapsed
    const windowAmount = bedroomWindowProgress(state)
    const frame = windowOpeningFor(windowAmount)
    if (windowAmount !== lastWindow) {
      world.set(sash, Transform, { pos: [sashHome[0] + frame.slide, sashHome[1], sashHome[2]] }).unwrap()
    }
    if (lightingChanged || windowAmount !== lastWindow) {
      world.set(daylight, PointLight, { intensity: morning ? frame.fill : 0 }).unwrap()
      world.set(sun, SpotLight, { intensity: morning ? frame.sun : 0, castShadow: morning }).unwrap()
      lastWindow = windowAmount
    }
    if (morning || elapsed === 0) for (const [i, entity] of curtains.entries()) {
      const [x, y, z] = curtainHomes[i]!
      const sway = Math.sin(breezeTime * 1.57 + i * 1.9) * frame.sway + Math.sin(breezeTime * 0.8 + i) * frame.sway * 0.22
      quat.fromEuler(rotation, sway, sway * 0.24, (i === 0 ? 1 : -1) * sway * 0.45, 'XYZ')
      world.set(entity, Transform, { pos: [x, y, z], quat: Array.from(rotation), scale: [frame.curtainWidth, 1, 1] }).unwrap()
    }
    const propKey = `${state.completed}/${state.active}/${state.elapsed}`
    if (propKey === lastProps) return
    lastProps = propKey
    const amount = (task: number) => {
      const t = state.completed & (1 << task) ? 1 : state.active === task ? Math.min(1, state.elapsed / chores[task]!.seconds) : 0
      return t * t * (3 - 2 * t)
    }
    const blanket = props.get(openingProps.blanket)!
    const { center: [bx, by, bz], size: [bw, bh, bd] } = blanket.block
    const makingBed = amount(2)
    place(blanket, [bx + 0.08 * (1 - makingBed), by - 0.048 * makingBed, bz - 0.04 * makingBed], [bw, bh - 0.075 * makingBed, bd + 0.15 * makingBed])
    quat.fromAxisAngle(rotation, axisY, 0.15 * (1 - makingBed))
    world.set(blanket.entity, Transform, { quat: Array.from(rotation) }).unwrap()
    const wardrobe = props.get(openingProps.wardrobe)!
    const { center: [wx, wy, wz], size: [, , width] } = wardrobe.block
    const swing = state.active === 0 ? Math.sin(Math.PI * amount(0)) * 1.05 : 0
    quat.fromAxisAngle(rotation, axisY, swing)
    world.set(wardrobe.entity, Transform, { pos: [wx + width / 2 * Math.sin(swing), wy, wz - width / 2 * (1 - Math.cos(swing))], quat: Array.from(rotation) }).unwrap()
    const water = props.get(openingProps.water)!
    place(water, state.active === 1 ? water.block.center : hidden)
  }
}
