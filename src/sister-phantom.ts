import { collapseDoor } from './house-blockout.ts'
import type { Vec3 } from './graybox.ts'

export const sisterPhantomStart: Vec3 = [1.50, 0, 16.96]
const windowTurn = 1.48
const threshold = 2.86
export const sisterPhantomRunEnd = 3.39
export const sisterPhantomDoorTime = sisterPhantomRunEnd + .32
export const sisterPhantomDoor: Vec3 = [collapseDoor.center[0], .95, collapseDoor.center[2] + .12]
export const sisterPhantomSteps = Array.from({ length: 15 }, (_, index) => .09 + index * .235)

const doorSide: Vec3 = [collapseDoor.center[0], 0, 16.80]
const doorway: Vec3 = [collapseDoor.center[0], 0, collapseDoor.center[2]]

const smooth = (time: number, start: number, stop: number) => {
  const t = Math.min(1, Math.max(0, (time - start) / (stop - start)))
  return t * t * (3 - 2 * t)
}

export function sisterPhantomDoorSwing(age: number | null) {
  if (age === null) return 0
  return smooth(age, threshold - .52, threshold - .12) * (1 - smooth(age, sisterPhantomRunEnd, sisterPhantomDoorTime))
}

// Use the rig's local -Z as forward. The root rotates only about world Y.
function curve(start: Vec3, control: Vec3, end: Vec3, t: number) {
  const one = 1 - t
  const sample = (axis: 0 | 2) => one ** 2 * start[axis] + 2 * one * t * control[axis] + t ** 2 * end[axis]
  const tangent = (axis: 0 | 2) => one * (control[axis] - start[axis]) + t * (end[axis] - control[axis])
  return { at: [sample(0), 0, sample(2)] as Vec3, yaw: Math.atan2(-tangent(0), -tangent(2)) }
}

export function sisterPhantomPose(time: number) {
  const age = Math.min(time, sisterPhantomRunEnd)
  if (age < windowTurn) {
    // Start in the bend beside the opening, round the brick pier, then turn
    // north along the existing window lane.
    const t = Math.max(0, age / windowTurn)
    const across = [3.20, 0, 17.30] as const
    return t < .51
      ? curve(sisterPhantomStart, [1.73, 0, 17.30], across, t / .51)
      : curve(across, [doorSide[0], 0, 17.30], doorSide, (t - .51) / .49)
  }
  if (age < threshold) {
    return curve(doorSide, [doorway[0], 0, 14.21], doorway, (age - windowTurn) / (threshold - windowTurn))
  }
  return curve(doorway, [doorway[0], 0, 10.30], [6.59, 0, 10.21], (age - threshold) / (sisterPhantomRunEnd - threshold))
}
