import type { Block, Controls, Player, Vec3 } from './graybox.ts'
import { lowerFloor, stairHeight, stairs } from './house-blockout.ts'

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
  [5.8, '……哥。', 0.34], [7.3, '几点了还睡啊。', 1.23], [9.7, '早饭我都吃完了，你还躺着。', 2.10],
  [13.1, '昨天你自己答应今天带我出门的。', 2.42], [16.3, '赶紧去换衣服洗把脸，别磨蹭了。', 2.82],
  [20, '我在楼下等你，搞快点啊。', 2.01],
] as const
const reminderLines = [
  [4.9, '还没弄完吗？', 0.99], [7, '怎么上面半天没动静。', 1.45],
  [10.3, '外头今天安静得有点奇怪，冷飕飕的。', 2.96], [13.4, '算了，我先去楼梯口等你。', 2.04],
  [16.2, '别在屋里待太久了。', 1.35], [19.1, '记得出来找我。', 1.05],
] as const

export const bedroomDoorOpenTime = 2.2
export const bedroomReactionTime = 2.85
export const bedroomWalkOutTime = 3.90
export const doorCloseTime = 5.28
export const boardStart = 5.73
export const bedroomExitDuration = 6.45
export const bedroomSealBoards: readonly Block[] = [
  { id: 'house-bedroom-seal-lower', center: [threshold[0], .57, threshold[2]+.105], size: [1.39,.19,.085], surface: 'trim' },
  { id: 'house-bedroom-seal-middle', center: [threshold[0], 1.15, threshold[2]+.15], size: [1.46,.21,.09], surface: 'trim' },
  { id: 'house-bedroom-seal-upper', center: [threshold[0], 1.70, threshold[2]+.106], size: [1.40,.18,.086], surface: 'trim' },
]
export type Opening = {
  phase: 'wake' | 'rise' | 'chores' | 'reminder' | 'leave' | 'reveal' | 'tutorial' | 'explore'
  time: number
  completed: number
  active: number
  elapsed: number
  tip: number
  notice: number
  exitFrom?: Pick<Player, 'x' | 'z' | 'yaw' | 'pitch'>
}
export const startOpening = (): Opening => ({ phase: 'wake', time: 0, completed: 0, active: -1, elapsed: 0, tip: 0, notice: -1 })
export const choresDone = (opening: Opening) => opening.completed === (1 << chores.length) - 1
export const doorReleased = (opening: Opening) => ['reveal', 'tutorial', 'explore'].includes(opening.phase)
export const bedroomExitSealed = (opening: Opening) =>
  opening.phase === 'tutorial' || opening.phase === 'explore' || (opening.phase === 'reveal' && opening.time >= boardStart)

export const cutsPlayerControl = (opening: Opening) => ['wake', 'rise', 'reminder'].includes(opening.phase) ||
  opening.phase === 'reveal' || opening.active >= 0

/** The two Sister takes that pin the camera. The skip key ends them at once. */
export const skippableTake = (opening: Opening) =>
  (opening.phase === 'wake' && opening.time >= 2.4) || opening.phase === 'reminder'
export function skipTake(opening: Opening): Opening {
  if (opening.phase === 'wake') return { ...opening, phase: 'rise', time: 0 }
  if (opening.phase === 'reminder') return { ...opening, phase: 'leave', time: 0, notice: -1 }
  return opening
}

/** The dedicated chores key finishes all four bedroom chores at once. */
export const allChores = (1 << chores.length) - 1
export const canSkipChores = (opening: Opening) => opening.phase === 'chores' && opening.completed !== allChores
export function skipChores(opening: Opening): Opening {
  if (!canSkipChores(opening)) return opening
  return { ...opening, completed: allChores, active: -1, elapsed: 0, time: 0, notice: -1 }
}
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const mix = (from: number, to: number, t: number) => from + (to - from) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const progress = (time: number, start: number, end: number) => clamp((time - start) / (end - start))

export const titleStartChannel = 'voxel-horror/title-start'
export const titleChannel = 'voxel-horror/title'
/** Title screen: stand still on the bedroom's open floor and turn on the spot, one turn in 15 s. */
export const titleSpot: Vec3 = bedroomPoint([-9.6, 0, 7.9])
export const titleTurnSeconds = 15
// Start the turn facing the sunlit window so the title opens on the bright wall.
export const titleStartYaw = Math.PI / 2
// The camera sits exactly where the first-person eye sits once the game starts.
export const titleEyeHeight = 1.6
export const titleFadeSeconds = 1.6
export const titleHoldSeconds = 3.6
export const titleCinematicSeconds = titleFadeSeconds + titleHoldSeconds
export function titleCamera(time: number): { eye: Vec3, yaw: number } {
  return {
    eye: [titleSpot[0], titleEyeHeight, titleSpot[2]],
    yaw: titleStartYaw + (time / titleTurnSeconds) * Math.PI * 2,
  }
}
/** Blackout while the start card plays: -1 means the player has not pressed start yet. */
export const titleFade = (started: number) => started < 0 ? 0 : clamp(started / titleFadeSeconds)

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
  if (input.chores && canSkipChores(state)) return skipChores(state)
  if (input.skip && skippableTake(state)) return skipTake(state)
  if (state.phase === 'wake' && state.time >= 29) return change('rise')
  if (state.phase === 'rise' && state.time >= 1.2) return change('chores')
  if (state.phase === 'reminder' && state.time >= 27) return change('leave')
  if (state.phase === 'reveal' && state.time >= bedroomExitDuration) return { ...change('tutorial'), exitFrom: undefined, tip: 1 }
  if (state.phase === 'leave' && input.interact && openingTarget(state, player) === 'door') {
    const { x, z, yaw, pitch } = player
    return { ...change('reveal'), exitFrom: { x, z, yaw, pitch } }
  }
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
export const tutorialMantleHeight = 1.68
export const tutorialJump = 'house-promise-debris'
export const mantlePrompt = (player: Player) => player.y > -.2 && player.y < .9 &&
  player.x > -2.93 && player.x < -1.36 && player.z > 10.4 && player.z < 12.9
export function advanceTutorial(state: Opening, previous: Player, player: Player, input: Controls): Opening {
  if (state.phase !== 'tutorial') return state
  if (previous.traversal?.obstacleId === tutorialMantle && !player.traversal && player.grounded) {
    return { ...state, tip: 2 }
  }
  if (player.x > 1 && player.z > 15.35 && player.z < 16.85 && player.crouchProgress > .80) {
    return { ...state, tip: tutorialSteps.length, phase: 'explore' }
  }
  const moved = Math.hypot(player.x - previous.x, player.z - previous.z) > 0.004
  const checks = [
    player.z > bedroomHallFrame[2] && moved,
    player.x > -3.4 && player.x < 0.35 && moved && input.sprint && !input.crouch,
  ]
  if (!checks[state.tip]) return state
  return { ...state, tip: state.tip + 1 }
}

export function tutorialHint(state: Opening, player: Player) {
  if (state.phase !== 'tutorial') return -1
  if (mantlePrompt(player)) return 4
  const insideApproach = player.z > 8.96 && player.z < 11.65 && player.y > -0.22
  if (player.z > 12.1 && player.x < 1.05) return 2
  const near = [true, insideApproach && player.x > -3.4 && player.x < 0.35]
  return near[state.tip] ? state.tip : -1
}

export function openingDoorAngle(state: Opening) {
  if (state.phase === 'reveal') {
    const t = state.time
    return 1.40 * ease(progress(t, 0, bedroomDoorOpenTime)) * (1 - ease(progress(t, doorCloseTime, boardStart)))
  }
  if (bedroomExitSealed(state)) return 0
  if (state.phase !== 'wake' && state.phase !== 'reminder') return 0
  const t = state.time
  const reminder = state.phase === 'reminder'
  return 1.4 * Math.max(ease(progress(t, reminder ? 1.8 : 0.8, reminder ? 2.7 : 2)) * (1 - ease(progress(t, 4.7, 5.6))),
    ease(progress(t, 21.9, 23.1)) * (1 - ease(progress(t, 25.7, 26.7))))
}

export function bedroomExitPose(state: Opening) {
  if (state.phase !== 'reveal' || !state.exitFrom) return
  const from = state.exitFrom
  const align = ease(progress(state.time, 1.05, bedroomDoorOpenTime))
  const cross = ease(progress(state.time, bedroomWalkOutTime, doorCloseTime))
  const turn = ease(progress(state.time, 0, .65))
  const stagedZ = Math.max(from.z, threshold[2]-.58)
  const yawDelta = Math.atan2(Math.sin(Math.PI-from.yaw), Math.cos(Math.PI-from.yaw))
  return {
    x: mix(from.x, threshold[0], align), z: mix(mix(from.z, stagedZ, align), hall[2], cross),
    yaw: from.yaw + yawDelta*turn, pitch: mix(from.pitch, 0, turn),
  }
}

export function bedroomSealProgress(state: Opening, board: number) {
  if (!bedroomExitSealed(state)) return 0
  if (state.phase !== 'reveal') return 1
  const start = boardStart + board*.135
  return ease(progress(state.time, start, start+.30))
}

function walk(from: Vec3, to: Vec3, time: number, start: number, end: number): Vec3 {
  const p = progress(time, start, end)
  return [mix(from[0], to[0], p), 0, mix(from[2], to[2], p)]
}

function speechWindow(lines: readonly (readonly [number, string, number])[], time: number) {
  let activeIndex = -1
  let talking = 0
  let speechElapsed = 0
  for (const [i, [start, , duration]] of lines.entries()) {
    const u = time - start
    if (u >= 0 && u <= duration) {
      activeIndex = i
      speechElapsed = u
      talking = ease(clamp(u / 0.09)) * ease(clamp((duration - u) / 0.14))
    }
  }
  return { activeIndex, talking, speechElapsed }
}

export function sisterPose(state: Opening, player: Player, exploreElapsed = -1) {
  const angle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
  const signedDelta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

  if (state.phase === 'tutorial' || (state.phase === 'explore' && exploreElapsed >= 0 && exploreElapsed < 3.6)) {
    if (state.phase === 'tutorial' && player.x <= 1.45) return null
    const stairWait: Vec3 = [(stairs.left + stairs.right) / 2, 0, stairs.opening - 0.55]
    const stairBottom: Vec3 = [(stairs.left + stairs.right) / 2, lowerFloor, stairs.end - 0.15]
    const downYaw = 0
    if (state.phase === 'tutorial') {
      const yaw = Math.atan2(player.x - stairWait[0], player.z - stairWait[2])
      const waveCycle = Math.max(0, Math.sin(state.time * 1.45))
      const wave = waveCycle > 0.05 ? ease(Math.min(1, waveCycle * 1.6)) : 0
      return {
        at: stairWait, yaw, stride: 0, bob: 0, talk: 0, talking: 0, lean: 0, tap: 0, close: 0, push: 0,
        gestureL: 0, gestureR: 0, point: 0, wave, lookBack: 0, headYaw: 0, stance: 1, hips: false, hipsL: false, footTap: 0,
      }
    }
    const turnDown = ease(progress(exploreElapsed, 0, 0.5))
    const walkP = ease(progress(exploreElapsed, 0.45, 3.45))
    const z = mix(stairWait[2], stairBottom[2], walkP)
    const y = stairHeight(stairWait[0], z) ?? 0
    const at: Vec3 = [stairWait[0], y, z]
    const towardPlayer = Math.atan2(player.x - stairWait[0], player.z - stairWait[2])
    const yaw = angle(towardPlayer, downYaw, turnDown)
    const strideGain = ease(progress(exploreElapsed, 0.45, 0.72)) * (1 - ease(progress(exploreElapsed, 3.25, 3.6)))
    const pace = Math.max(0, exploreElapsed - 0.45) * 11.5
    const stride = Math.sin(pace) * strideGain
    const bob = strideGain * 0.008 * (1 + Math.cos(2 * pace))
    const wave = 1 - ease(progress(exploreElapsed, 0, 0.4))
    return {
      at, yaw, stride, bob, talk: 0, talking: 0, lean: -0.06 * strideGain, tap: 0, close: 0, push: 0,
      gestureL: 0, gestureR: 0, point: 0, wave: Math.max(0, wave) * 0.6, lookBack: 0, headYaw: 0, stance: 1 - strideGain, hips: false, hipsL: false, footTap: 0,
    }
  }

  if (state.phase !== 'wake' && state.phase !== 'reminder') return null
  const { time } = state
  const reminder = state.phase === 'reminder'
  const arrive = reminder ? 4.8 : 5.8
  const destination = reminder ? center : bedside
  const sideStepSpot: Vec3 = [mix(center[0], threshold[0], 0.30), 0, mix(center[2], threshold[2], 0.30)]
  const turn = 22
  const depart = turn + 0.42
  const exitCrossing = 25.5
  const entering = reminder ? 2 : 1.15
  const crossing = reminder ? 3 : 2.15
  if (time < entering || time >= 26.4) return null

  let at: Vec3
  if (time < crossing) {
    at = walk(hall, threshold, time, entering, crossing)
  } else if (time < arrive) {
    at = walk(threshold, destination, time, crossing, arrive)
  } else if (reminder && time >= 13.2 && time < 14.8) {
    const pStep = ease(progress(time, 13.2, 14.8))
    at = [mix(center[0], sideStepSpot[0], pStep), 0, mix(center[2], sideStepSpot[2], pStep)]
  } else if (reminder && time >= 14.8 && time < turn + 0.42) {
    at = sideStepSpot
  } else if (time < turn + 0.42) {
    at = destination
  } else if (time < 25.5) {
    const departFrom = reminder ? sideStepSpot : destination
    at = walk(departFrom, threshold, time, turn + 0.42, 25.5)
  } else {
    at = walk(threshold, hall, time, 25.5, 26.4)
  }

  const towardDoor = Math.atan2(threshold[0] - at[0], threshold[2] - at[2])
  const towardPlayer = Math.atan2(player.x - at[0], player.z - at[2])
  const towardBed = Math.atan2(destination[0] - threshold[0], destination[2] - threshold[2])
  const towardIn = Math.atan2(threshold[0] - hall[0], threshold[2] - hall[2])
  const towardOut = Math.atan2(hall[0] - threshold[0], hall[2] - threshold[2])
  const halfTurnYaw = angle(towardPlayer, towardDoor, 0.56 * ease(progress(time, 13.2, 14.9)))
  const yaw = time < arrive
    ? angle(angle(towardIn, towardBed, ease(progress(time, crossing - 0.15, crossing + 0.35))), towardPlayer, ease(progress(time, arrive - 0.45, arrive)))
    : time < turn
      ? (reminder ? halfTurnYaw : towardPlayer)
      : time < 25.25
        ? angle(reminder ? halfTurnYaw : towardPlayer, towardDoor, ease(progress(time, turn, turn + 0.42)))
        : angle(towardDoor, towardOut, ease(progress(time, 25.25, 25.75)))

  const paceArrive = (time - entering) * 11
  const paceStep = Math.max(0, time - 13.2) * 9.5
  const paceDepart = Math.max(0, time - turn - 0.42) * 11
  const gainArrive = ease(progress(time, entering, entering + 0.2)) * (1 - ease(progress(time, arrive - 0.32, arrive)))
  const gainStep = reminder ? ease(progress(time, 13.2, 13.45)) * (1 - ease(progress(time, 14.55, 14.85))) : 0
  const gainDepart = ease(progress(time, turn + 0.42, turn + 0.66))
  const strideGain = Math.max(gainArrive, gainStep, gainDepart)
  const stride = time < arrive
    ? Math.sin(paceArrive) * gainArrive
    : time < turn + 0.42
      ? Math.sin(paceStep) * gainStep * 0.72
      : Math.sin(paceDepart) * gainDepart
  const activePace = time < arrive ? paceArrive : time < turn + 0.42 ? paceStep : paceDepart
  const bob = strideGain * 0.0085 * (1 + Math.cos(2 * activePace))

  // Point 1: Speech-driven mouth/head/gesture envelope locked strictly to real audio durations
  const lines = reminder ? reminderLines : wakeLines
  const speech = speechWindow(lines, time)
  const talking = speech.talking
  const talk = talking * (0.25 + 0.75 * Math.sin(speech.speechElapsed * 10.5))

  // Point 2: Straighten up naturally right after wake-up tap (8.0..9.0s)
  const lean = reminder
    ? 0.05 * (1 - ease(progress(time, 13.0, 14.2)))
    : 0.40 * ease(progress(time, 5.3, 6.2)) * (1 - ease(progress(time, 7.9, 9.0)))
  const tap = reminder ? 0 : ease(progress(time, 5.55, 6.35)) * (1 - ease(progress(time, 7.2, 8.0)))
  const close = ease(progress(time, 25.15, 26.15))
  const push = ease(progress(time, entering - 0.05, entering + 0.35)) * (1 - ease(progress(time, entering + 0.55, entering + 0.95)))

  // Point 2: Asymmetric single-hand gestures & pointing toward wardrobe/ensuite at wake_05 (16.3..19.12s)
  const point = !reminder ? ease(progress(time, 16.35, 16.75)) * (1 - ease(progress(time, 18.6, 19.25))) : 0
  const wakeRightTalk = !reminder && (speech.activeIndex === 2 || speech.activeIndex === 5) ? talking : 0
  const wakeLeftTalk = !reminder && speech.activeIndex === 3 ? talking : 0
  const remRightTalk = reminder && (speech.activeIndex === 0 || speech.activeIndex === 1 || speech.activeIndex === 4 || speech.activeIndex === 5) ? talking : 0
  const gestureR = wakeRightTalk * 0.9 + remRightTalk * 0.75
  const gestureL = wakeLeftTalk * 0.9

  const lookBack = ease(progress(time, 24.75, 25.2)) * (1 - ease(progress(time, 25.6, 26.05)))
  const trackYaw = time >= arrive && time < turn ? Math.max(-0.62, Math.min(0.62, signedDelta(towardPlayer, yaw))) : 0
  const pointGlance = -0.22 * point
  const headYaw = trackYaw + pointGlance + lookBack * 0.45

  // Point 3 & 4: Relaxed contrapposto stance & single-hand hip pose during first half of reminder
  const stance = time >= arrive - 0.25 && time < turn + 0.35 ? (1 - strideGain) : 0
  const hipsL = reminder && time > 5.0 && time < 13.4
  const hips = hipsL
  const footTap = hipsL && talking < 0.15 ? Math.pow(Math.max(0, Math.sin(time * 4.4)), 6) * (0.5 + 0.5 * Math.sin(time * 1.15)) : 0
  return {
    at, yaw, stride, bob, talk, talking, lean, tap, close, push,
    gestureL, gestureR, point, wave: 0, lookBack, headYaw, stance, hips, hipsL, footTap,
  }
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
      : state.phase === 'reveal' ? (state.time >= boardStart ? 'barricade' : state.time >= doorCloseTime ? 'close' : 'reveal') : state.active >= 0 ? ['cloth', 'water', 'cloth', 'window'][state.active] : ''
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
