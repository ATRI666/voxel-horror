import type { Block, Controls, Player, Vec3 } from './graybox.ts'

export const openingChannel = 'voxel-horror/opening'
// Keep authored bedroom, ensuite and street coordinates in the same local space.
export const bedroomDoorLocal: Block = { id: 'house-promise-door', center: [-6, 1.08, 8.1025], size: [0.14, 2.16, 1.2], surface: 'door' }
export const bedroomHallFrame = [-1.65, 0, 9] as const
export const bedroomYaw = Math.PI / 2
export const bedroomDirection = ([x, y, z]: Vec3): Vec3 => [-z, y, x]
export const bedroomPoint = ([x, y, z]: Vec3): Vec3 => [bedroomHallFrame[0] + bedroomDoorLocal.center[2] - z, y, bedroomHallFrame[2] + x - bedroomDoorLocal.center[0]]
export const bedroomDoor: Block = { ...bedroomDoorLocal, center: bedroomPoint(bedroomDoorLocal.center), size: [bedroomDoorLocal.size[2], bedroomDoorLocal.size[1], bedroomDoorLocal.size[0]] }
const [wakeX, , wakeZ] = bedroomPoint([-12.02, 0, 5.99])
export const openingSpawn = { x: wakeX, z: wakeZ, yaw: Math.PI / 2 + bedroomYaw, pitch: -0.26 }
export const bedside = bedroomPoint([-10.84, 0, 6.15])
const threshold = bedroomPoint([bedroomDoorLocal.center[0], 0, bedroomDoorLocal.center[2]])
const hall = bedroomPoint([bedroomDoorLocal.center[0] + 1.05, 0, bedroomDoorLocal.center[2]])
const center = bedroomPoint([-9.1, 0, 7.8])
const standingSpot = bedroomPoint([-10.79, 0, 6.55])

export const chores = [
  { name: '更换衣服', done: '已更换衣服', at: bedroomPoint([-13.28, 1.2, 8.93]), seconds: 2.2 },
  { name: '洗漱', done: '洗漱完成', at: bedroomPoint([-8.25, 0.93, 13.32]), seconds: 3.4 },
  { name: '整理床铺', done: '床铺已整理', at: bedroomPoint([-11.30, 0.56, 6.92]), seconds: 2.3 },
  { name: '打开窗户', done: '窗户已打开', at: bedroomPoint([-10.1, 1.66, 5.14]), seconds: 1.75 },
] as const satisfies readonly { name: string, done: string, at: Vec3, seconds: number }[]

const wakeLines = [
  [5.8, '哥……'], [7.3, '哥哥！起床啦！'], [9.7, '太阳都晒到屁股啦，你怎么还在睡呀？'],
  [13.1, '不是说好了今天陪我出去玩的吗？'], [16.3, '快起来啦，今天可是你答应我的！'],
  [20, '我先出去等你，你赶紧收拾一下哦！'],
] as const
const reminderLines = [
  [4.9, '哥！你好了没有呀？'], [7, '我都在楼下等你半天啦！'],
  [10.3, '不是说好了今天一起出去玩的吗？'], [13.4, '快点快点，我先下去等你！'],
  [16.2, '你可不许又赖床哦！'], [19.1, '记得出来找我！'],
] as const

export type Opening = {
  phase: 'wake' | 'rise' | 'chores' | 'reminder' | 'leave' | 'reveal' | 'tutorial' | 'explore'
  time: number
  completed: number
  active: number
  elapsed: number
  tip: number
  notice: number
}
export const startOpening = (): Opening => ({ phase: 'wake', time: 0, completed: 0, active: -1, elapsed: 0, tip: 0, notice: -1 })
export const choresDone = (opening: Opening) => opening.completed === (1 << chores.length) - 1
export const doorReleased = (opening: Opening) => ['reveal', 'tutorial', 'explore'].includes(opening.phase)
export const cutsPlayerControl = (opening: Opening) => ['wake', 'rise', 'reminder'].includes(opening.phase) ||
  (opening.phase === 'reveal' && opening.time < 1.8) || opening.active >= 0

/** The two Sister takes that pin the camera. The skip key ends them at once. */
export const skippableTake = (opening: Opening) =>
  (opening.phase === 'wake' && opening.time >= 2.4) || opening.phase === 'reminder'
export function skipTake(opening: Opening): Opening {
  if (opening.phase === 'wake') return { ...opening, phase: 'rise', time: 0 }
  if (opening.phase === 'reminder') return { ...opening, phase: 'leave', time: 0, notice: -1 }
  return opening
}
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const mix = (from: number, to: number, t: number) => from + (to - from) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const progress = (time: number, start: number, end: number) => clamp((time - start) / (end - start))

export function bedroomWindowProgress(state: Opening) {
  if (state.completed & (1 << 3)) return 1
  return state.active === 3 ? ease(clamp(state.elapsed / chores[3].seconds)) : 0
}

function faces(player: Player, [x, , z]: Vec3, range: number) {
  const dx = x - player.x
  const dz = z - player.z
  const distance = Math.hypot(dx, dz)
  return distance <= range && dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw) > 0.67 * distance
}

export function openingTarget(opening: Opening, player: Player) {
  if (opening.phase === 'leave') return faces(player, bedroomDoor.center, 1.75) ? 'door' : null
  if (opening.phase !== 'chores' || opening.active >= 0) return null
  const index = chores.findIndex(({ at }, i) => !(opening.completed & (1 << i)) && faces(player, at, 1.65))
  return index < 0 ? null : index
}

export function advanceOpening(value: Opening, player: Player, input: Controls, delta: number): Opening {
  const state = { ...value, time: value.time + delta }
  const change = (phase: Opening['phase']): Opening => ({ ...state, phase, time: 0 })
  if (input.skip && skippableTake(state)) return skipTake(state)
  if (state.phase === 'wake' && state.time >= 29) return change('rise')
  if (state.phase === 'rise' && state.time >= 1.2) return change('chores')
  if (state.phase === 'reminder' && state.time >= 27) return change('leave')
  if (state.phase === 'reveal' && state.time >= 3) return change('tutorial')
  if (state.phase === 'leave' && input.interact && openingTarget(state, player) === 'door') return change('reveal')
  if (state.phase !== 'chores') return state
  if (state.active >= 0) {
    state.elapsed += delta
    if (state.elapsed >= chores[state.active]!.seconds) {
      state.completed |= 1 << state.active
      state.notice = state.active
      state.active = -1
      state.elapsed = 0
      state.time = 0
    }
    return state
  }
  if (choresDone(state) && state.time >= 2) return change('reminder')
  const target = input.interact && openingTarget(state, player)
  if (typeof target === 'number') return { ...state, active: target, elapsed: 0, notice: -1 }
  return state
}

export const tutorialSteps = ['移动', '奔跑', '下蹲', '跳跃', '攀爬'] as const
export const tutorialMantle = 'house-promise-mantle'
export const tutorialJump = 'house-promise-debris'
export const mantlePrompt = (player: Player) => player.y > -0.2 && player.x > 3.55 && player.x < 5.45 && player.z > 9.2 && player.z < 11.1
export function advanceTutorial(state: Opening, previous: Player, player: Player, input: Controls): Opening {
  if (state.phase !== 'tutorial') return state
  const moved = Math.hypot(player.x - previous.x, player.z - previous.z) > 0.004
  const checks = [
    player.z > bedroomHallFrame[2] && moved,
    player.x > -3.4 && player.x < 0.35 && moved && input.sprint && !input.crouch,
    player.x > 0.45 && player.x < 1.5 && player.z > 9.05 && player.z < 11.65 && player.crouchProgress > 0.85 && moved,
    previous.x < 3.28 && player.x >= 3.28 && player.z > 9.05 && player.z < 11.65 && !previous.grounded && !player.traversal,
    previous.traversal?.kind === 'climb' && !player.traversal && mantlePrompt(player),
  ]
  if (!checks[state.tip]) return state
  const tip = state.tip + 1
  return { ...state, tip, phase: tip === tutorialSteps.length ? 'explore' : state.phase }
}

export function tutorialHint(state: Opening, player: Player) {
  if (state.phase !== 'tutorial') return -1
  const insideApproach = player.z > 8.96 && player.z < 11.65 && player.y > -0.22
  const near = [true, player.x > -3.4 && player.x < 0.35, insideApproach && player.x > -1.75 && player.x < 1.5,
    insideApproach && player.x > 1.4 && player.x < 3.7, mantlePrompt(player)]
  return near[state.tip] ? state.tip : -1
}

export function openingDoorAngle(state: Opening) {
  if (doorReleased(state)) return (state.phase === 'reveal' ? ease(progress(state.time, 0, 2.2)) : 1) * 1.40
  if (state.phase !== 'wake' && state.phase !== 'reminder') return 0
  const t = state.time
  const reminder = state.phase === 'reminder'
  return 1.4 * Math.max(ease(progress(t, reminder ? 1.8 : 0.8, reminder ? 2.7 : 2)) * (1 - ease(progress(t, 4.7, 5.6))),
    ease(progress(t, 21.9, 23.1)) * (1 - ease(progress(t, 25.7, 26.7))))
}

function walk(from: Vec3, to: Vec3, time: number, start: number, end: number): Vec3 {
  const p = progress(time, start, end)
  return [mix(from[0], to[0], p), 0, mix(from[2], to[2], p)]
}

export function sisterPose(state: Opening, player: Player) {
  if (state.phase !== 'wake' && state.phase !== 'reminder') return null
  const { time } = state
  const reminder = state.phase === 'reminder'
  const arrive = reminder ? 4.8 : 5.8
  const destination = reminder ? center : bedside
  const turn = 22
  const entering = reminder ? 2 : 1.15
  const crossing = reminder ? 3 : 2.15
  if (time < entering || time >= 26.4) return null
  const at = time < crossing ? walk(hall, threshold, time, entering, crossing) : time < arrive ? walk(threshold, destination, time, crossing, arrive)
    : time < turn + 0.42 ? destination : time < 25.5 ? walk(destination, threshold, time, turn + 0.42, 25.5)
      : walk(threshold, hall, time, 25.5, 26.4)
  const towardDoor = Math.atan2(threshold[0] - destination[0], threshold[2] - destination[2])
  const towardPlayer = Math.atan2(player.x - at[0], player.z - at[2])
  const towardBed = Math.atan2(destination[0] - threshold[0], destination[2] - threshold[2])
  const angle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
  const yaw = time < crossing ? bedroomYaw - Math.PI / 2 : time < arrive ? angle(towardBed, towardPlayer, ease(progress(time, arrive - 0.45, arrive)))
    : angle(towardPlayer, towardDoor, ease(progress(time, turn, turn + 0.42)))
  const pace = time < arrive ? (time - entering) * 11 : (time - turn - 0.42) * 11
  const strideGain = Math.max(ease(progress(time, entering, entering + 0.2)) * (1 - ease(progress(time, arrive - 0.32, arrive))),
    ease(progress(time, turn + 0.42, turn + 0.66)))
  const stride = Math.sin(pace) * strideGain
  const talk = time >= arrive && time < 22 ? Math.sin(time * 8.5) : 0
  const lean = reminder ? 0.07 : 0.42 * ease(progress(time, 5.3, 6.4)) * (1 - ease(progress(time, 17.8, 19.6)))
  const tap = reminder ? 0 : ease(progress(time, 5.55, 6.35)) * (1 - ease(progress(time, 7.2, 8)))
  const close = ease(progress(time, 25.15, 26.15))
  return { at, yaw, stride, talk, lean, tap, close, hips: reminder && time > 5 && time < 20 }
}

export function reminderLookTarget(state: Opening, player: Player): Vec3 | undefined {
  if (state.phase !== 'reminder' || state.time < 0.9 || state.time >= 5.35) return
  const sister = sisterPose(state, player)
  if (!sister) return [threshold[0], 1.29, threshold[2]]
  const visible = ease(progress(state.time, 2, 2.65))
  return [mix(threshold[0], sister.at[0], visible), sister.at[1] + 1.29, mix(threshold[2], sister.at[2], visible)]
}

export function openingCamera(state: Opening, player: Player): Vec3 | undefined {
  if (state.phase === 'wake') return [openingSpawn.x, 0.77, openingSpawn.z]
  if (state.phase === 'rise') {
    const t = ease(progress(state.time, 0, 1.2))
    return [mix(openingSpawn.x, standingSpot[0], t), mix(0.77, 1.6, t), mix(openingSpawn.z, standingSpot[2], t)]
  }
  if (state.active === 1 || state.active === 2) {
    const t = state.elapsed / chores[state.active]!.seconds
    return [player.x, player.y + player.height - 0.12 - 0.16 * Math.sin(Math.PI * t), player.z]
  }
}

export function openingView(state: Opening, player: Player) {
  const dialogue = state.phase === 'wake' ? wakeLines : state.phase === 'reminder' ? reminderLines : []
  let lineIndex = -1
  for (const [index, [start]] of dialogue.entries()) if (state.time >= start) lineIndex = index
  const candidate = dialogue[lineIndex]
  const line = candidate && state.time < candidate[0] + 3.15 ? candidate : undefined
  const cue = state.phase === 'wake' ? (state.time > 25.7 ? 'close' : state.time > 22.42 ? 'steps-away' : state.time > 1.25 && state.time < 5.55 ? 'steps' : '')
    : state.phase === 'reminder' ? (state.time > 25.7 ? 'close' : state.time > 22.42 ? 'steps-away' : state.time >= 4.8 ? '' : state.time > 2 ? 'steps' : state.time > 0.8 ? 'knock' : 'approach')
      : state.phase === 'reveal' ? 'reveal' : state.active >= 0 ? ['cloth', 'water', 'cloth', 'window'][state.active] : ''
  return { phase: state.phase, completed: state.completed, active: state.active, target: openingTarget(state, player),
    tip: tutorialHint(state, player), windowOpen: bedroomWindowProgress(state), line: line?.[1] ?? '', voice: line ? lineIndex + (state.phase === 'wake' ? 0 : 6) : -1,
    cue, notice: state.time < 1.9 ? state.notice : -1, skippable: skippableTake(state),
    fade: state.phase === 'wake' ? Math.round(20 * (1 - ease(progress(state.time, 0, 2.3)))) / 20
      : state.active === 0 ? Math.round(20 * Math.sin(Math.PI * clamp(state.elapsed / chores[0].seconds))) / 20 : 0 }
}

export function openingPlayerReady(player: Player): Player {
  return { ...player, x: standingSpot[0], z: standingSpot[2], y: standingSpot[1], pitch: 0 }
}

export const windowLight = 'house-promise-window-light'
export const openingProps = {
  blanket: 'house-promise-blanket', wardrobe: 'house-promise-wardrobe-leaf', water: 'house-promise-water',
} as const
