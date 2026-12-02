import assert from 'node:assert/strict'
import { canOpenDoor, crouchingHeight, maxLookDown, standingHeight, startPlayer, updatePlayer } from '../src/graybox.ts'
import { houseBlocks, lowerFloor, stairs, stairHeight } from '../src/house-blockout.ts'

const neutral = { side: 0, forward: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, interact: false, jump: false }
function step(player, values, count = 1, elapsed = 1 / 60) {
  for (let i = 0; i < count; i++) player = updatePlayer(player, { ...neutral, ...values }, elapsed)
  return player
}

const start = startPlayer()
const takeoff = step(start, { forward: 1, jump: true })
assert(takeoff.y > 0 && takeoff.z < start.z)
assert.equal(takeoff.airSpeedZ, -4.5)
assert.equal(step(start, { forward: 1, sprint: true, jump: true }).airSpeedZ, -6.5)
const airborne = step(takeoff, {}, 20)
assert(airborne.y > 0 && airborne.verticalSpeed < 0)
assert(airborne.z < takeoff.z)
assert.equal(step(airborne, { jump: true }).y, step(airborne, {}).y)
assert.equal(step(airborne, {}, 60).y, 0)
const running = step(start, { forward: 1, sprint: true }, 5)
const zeroTimeJump = step(running, { forward: 1, sprint: true, jump: true }, 1, 0)
const bufferedRunJump = step(zeroTimeJump, { forward: 1, sprint: true })
assert(bufferedRunJump.y > 0 && bufferedRunJump.airSpeedZ === -6.5)
assert.equal(step(start, { crouch: true, jump: true }).y, 0)
const lowering = step(start, { crouch: true }, 6)
assert(lowering.height < standingHeight && lowering.height > crouchingHeight)
assert.equal(step(lowering, {}, 7).height, standingHeight)
const lowered = step(start, { crouch: true }, 13)
assert.equal(lowered.height, crouchingHeight)
const rising = step(lowered, {}, 6)
assert(rising.height > crouchingHeight && rising.height < standingHeight)
assert.equal(step(rising, {}, 7).height, standingHeight)
const loweringAt30Fps = step(start, { crouch: true }, 3, 1 / 30)
assert(Math.abs(loweringAt30Fps.height - lowering.height) < 1e-9)
const walk = step(start, { forward: 1 }, 60)
const run = step(start, { forward: 1, sprint: true }, 60)
assert(Math.abs(start.z - walk.z - 2) < 1e-9)
assert(Math.abs(start.z - run.z - 4.5) < 1e-9)
assert(Math.abs(step(start, { side: 1 }, 60).x - 1.6) < 1e-9)
assert(Math.abs(step(start, { forward: -1 }, 30).z - start.z - 0.65) < 1e-9)
assert(Math.abs(start.z - step(start, { forward: 1, crouch: true }, 60).z - 0.75) < 1e-9)
const turned = step(start, { lookX: Math.PI / 16 / 0.001 }, 8)
const look = step(turned, { forward: 1 })
assert(look.x > start.x && Math.abs(look.z - start.z) < 1e-9)
assert.equal(step(start, { lookY: 200 }, 10).pitch, maxLookDown)
assert.equal(step(start, { lookX: 450, lookY: -70 }).yaw, start.yaw)
assert.equal(step(start, { lookY: Infinity }).pitch, start.pitch)
const mouse = { ...neutral, lookX: 100, lookY: -100 }
assert.equal(updatePlayer(start, mouse, 1 / 60).yaw, 0.1)
assert.equal(updatePlayer(start, mouse, 1 / 60, 50).yaw, 0.05)
const wall = step(start, { side: 1 }, 140)
assert(wall.x <= 3 - 0.28 && wall.x > 2.65)
const blocked = step(start, { forward: 1, sprint: true }, 220)
assert(blocked.z > -7 && blocked.z < -6.5)
const low = step(blocked, { forward: 1, crouch: true }, 120)
assert(low.z < -8 && low.z > -9)
const release = step(low, { forward: 1 }, 10)
assert.equal(release.height, crouchingHeight)
assert.equal(step(release, { jump: true }).y, 0)
const shut = step(release, { forward: 1 }, 260)
assert.equal(shut.height, standingHeight)
assert(shut.z > -11.8 && shut.z < -11.3)
assert.equal(canOpenDoor(shut), true)
assert.equal(canOpenDoor({ ...shut, yaw: Math.PI }), false)
assert.equal(step(start, { interact: true }).doorOpen, false)
const open = step(shut, { interact: true })
assert.equal(open.doorOpen, true)
const end = step(open, { forward: 1 }, 150)
assert(end.z < -15 && end.z > -16.7)

const vaultStart = { ...open, x: -1.52, z: -13.76 }
const vault = step(vaultStart, { forward: 1, jump: true })
assert.equal(vault.traversal.kind, 'vault')
const vaultEnd = step(vault, {}, 48)
assert.equal(vaultEnd.traversal, null)
assert(vaultEnd.grounded && vaultEnd.y === 0 && vaultEnd.z < -15)

const climbStart = { ...open, x: 1.52, z: -13.42 }
const climb = step(climbStart, { forward: 1, jump: true })
assert.equal(climb.traversal.kind, 'climb')
for (const obstacle of [climbStart, vaultStart]) {
  const sprintJump = step(obstacle, { forward: 1, sprint: true, jump: true })
  assert.equal(sprintJump.traversal, null)
  assert(sprintJump.y > obstacle.y && !sprintJump.grounded)
  assert.equal(sprintJump.airSpeedZ, -6.5)
}
const reaching = step(climb, {}, 10)
assert.equal(reaching.y, reaching.traversal.base)
assert(reaching.z < climb.z && reaching.z > reaching.traversal.gripZ)
const pressing = step(climb, {}, 24)
assert(pressing.y > pressing.traversal.base && pressing.y < pressing.traversal.top)
assert(Math.abs(pressing.z - pressing.traversal.gripZ) < 1e-9)
const climbEnd = step(climb, {}, 60)
assert.equal(climbEnd.traversal, null)
assert(climbEnd.grounded && climbEnd.y === 1.34)
const dropped = step(climbEnd, { forward: 1 }, 100)
assert(dropped.grounded && dropped.y === 0 && dropped.z < climbEnd.z)
assert.equal(step(climbStart, { forward: 1, jump: true, crouch: true }).traversal, null)
assert.equal(step({ ...vaultStart, yaw: Math.PI }, { forward: 1, jump: true }).traversal, null)
const alignedInPracticeRoom = step(start, { side: 1 }, 57)
const approachedPracticePlatform = step(alignedInPracticeRoom, { forward: 1 }, 31)
const practiceClimb = step(approachedPracticePlatform, { forward: 1, jump: true })
assert.equal(practiceClimb.traversal?.kind, 'climb')
const practiceTop = step(practiceClimb, {}, 60)
assert(practiceTop.grounded && practiceTop.y === 1.14 && !practiceTop.doorOpen)
for (const elapsed of [1 / 30, 1 / 60, 1 / 120]) {
  let falling = practiceTop
  const frameBudget = Math.ceil(1 / elapsed)
  for (let frame = 0; frame < frameBudget && falling.grounded; frame++) {
    falling = step(falling, { side: -1 }, 1, elapsed)
  }
  assert(falling.steppedOff && !falling.grounded)
  assert(Math.abs(falling.airSpeedX + 1.6) < 1e-9)
  assert(step(falling, {}, 1, elapsed).x < falling.x)
  const steering = step(falling, { forward: 1 }, 1, elapsed)
  assert(steering.z < falling.z && steering.airSpeedX > falling.airSpeedX && !steering.grounded)
  for (let frame = 0; frame < frameBudget && !falling.grounded; frame++) {
    const next = step(falling, { side: -1 }, 1, elapsed)
    assert(Math.abs(falling.x - next.x - 1.6 * elapsed) < 1e-9)
    falling = next
  }
  assert(falling.grounded && falling.y === 0 && !falling.steppedOff)
  assert(Math.abs(falling.x - step(falling, { side: -1 }, 1, elapsed).x - 1.6 * elapsed) < 1e-9)
}
const runningDrop = step(practiceTop, { side: -1, sprint: true }, 18)
assert(runningDrop.steppedOff && Math.abs(runningDrop.airSpeedX + 3.6) < 1e-9)

function innerWallFace(id, axis, sign) {
  const block = houseBlocks.find(block => block.id === id)
  assert(block, `Missing wall ${id}`)
  return block.center[axis] + sign * block.size[axis] / 2
}
const hallWidth = innerWallFace('house-2f-hall-south-end', 2, -1) - innerWallFace('house-2f-hall-north-end', 2, 1)
assert(Math.abs(hallWidth - 1.64 * 1.5) < 1e-9)
const studyWidth = innerWallFace('house-2f-study-east-end', 0, -1) - innerWallFace('house-2f-study-divider-end', 0, 1)
const studyDepth = innerWallFace('house-2f-hall-north-end', 2, -1) - innerWallFace('house-2f-study-north-end', 2, 1)
assert(Math.abs(studyWidth * studyDepth - 4.34 * 3.84 * 2.5) < 1e-9)
const hall = step({ ...start, x: 3.4, z: 9.85, yaw: Math.PI }, { forward: 1 }, 30)
assert(hall.z > 10.65 && hall.grounded && hall.y === 0)
const stairApproach = step(step({ ...hall, yaw: 0 }, { forward: 1 }, 19), { side: 1 }, 110)
assert(stairApproach.x > 6.3 && stairApproach.grounded && stairApproach.y === 0)
const studyEntry = step(stairApproach, { forward: 1 }, 89)
const studyEast = step(studyEntry, { side: 1 }, 90)
const studyNorth = step(studyEast, { forward: 1 }, 93)
assert(studyNorth.x > 8.65 && studyNorth.z < 4.65 && studyNorth.grounded && studyNorth.y === 0)
const stairBottom = step({ ...stairApproach, yaw: Math.PI }, { forward: 1 }, 182)
assert(stairBottom.z > stairs.landingEnd && stairBottom.grounded && stairBottom.y === lowerFloor)
const stairTop = step({ ...stairBottom, yaw: 0 }, { forward: 1 }, 182)
assert(stairTop.z < stairs.opening && stairTop.grounded && stairTop.y === 0)

for (const elapsed of [1 / 120, 1 / 60, 1 / 30, 0.05]) {
  for (const [z, yaw] of [[12.8, Math.PI], [14.8, 0], [12.15, 0]]) {
    const x = (stairs.left + stairs.right) / 2
    const stairStart = { ...start, x, z, yaw, y: stairHeight(x, z) }
    let jumping = step(stairStart, { forward: 1, sprint: true, jump: true }, 1, elapsed)
    assert(!jumping.grounded && jumping.y > stairStart.y && Math.abs(jumping.airSpeedZ) === 6.5)
    for (let frame = 0; frame < Math.ceil(2 / elapsed) && !jumping.grounded; frame++) {
      jumping = step(jumping, { forward: 1, sprint: true }, 1, elapsed)
      const surface = stairHeight(jumping.x, jumping.z)
      assert(surface === undefined || jumping.y >= surface - 1e-7, 'Jump entered the solid stairs')
    }
    assert(jumping.grounded, 'Jump failed to land on the stairs or landing')
  }
}
for (const [x, z, yaw] of [[1.52, -0.65, Math.PI], [0.45, 0.32, Math.PI / 2], [2.6, 0.32, -Math.PI / 2]]) {
  const climb = step({ ...start, x, z, yaw }, { forward: 1, jump: true })
  assert.equal(climb.traversal?.kind, 'climb')
  const standing = step(climb, {}, 60)
  assert(standing.grounded && standing.y === 1.14)
  assert(Math.abs(standing.x - 1.52) < 1e-9 && Math.abs(standing.z - 0.32) < 1e-9)
}
for (const [x, z, yaw, endX, endZ] of [
  [-1.52, -15.13, Math.PI, -1.52, -13.81],
  [-2.61, -14.45, Math.PI / 2, -0.44, -14.45],
  [-0.42, -14.45, -Math.PI / 2, -2.6, -14.45],
]) {
  const vault = step({ ...open, x, z, yaw }, { forward: 1, jump: true })
  assert.equal(vault.traversal?.kind, 'vault')
  const landed = step(vault, {}, 48)
  assert(landed.grounded && landed.y === 0)
  assert(Math.abs(landed.x - endX) < 1e-9 && Math.abs(landed.z - endZ) < 1e-9)
}
console.log('PASS: movement, running jumps, stair landing, crouch clearance, door, vault, climb, platform drop, and house dimensions')


