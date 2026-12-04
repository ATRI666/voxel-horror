import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { crouchingHeight, standingHeight, startGamePlayer, updatePlayer } from '../src/graybox.ts'
import { bedroomDoor, bedroomPoint, bedroomYaw, bedroomWindowProgress, chores, cutsPlayerControl, openingCamera, openingDoorAngle, openingView, sisterPose, tutorialMantleHeight } from '../src/opening.ts'

const idle = { side: 0, forward: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, interact: false, jump: false }
function step(player, input = {}, frames = 1) {
  for (let i = 0; i < frames; i++) player = updatePlayer(player, { ...idle, ...input }, 1 / 60)
  return player
}
const initial = startGamePlayer()
let player = step(initial, { forward: 1, jump: true, lookX: 100 }, 90)
assert.equal(player.x, initial.x)
assert.equal(player.z, initial.z)
assert.equal(openingCamera(player.opening, player)[1], 0.77)
assert(Math.abs(player.yaw - initial.yaw) <= 0.56)
const entry = sisterPose({ ...player.opening, time: 2.8 }, player)
const wake = sisterPose({ ...player.opening, time: 6.45 }, player)
assert(entry.at[2] > wake.at[2])
assert(wake.lean > 0.3 && wake.tap > 0.5)
assert.equal(openingView({ ...player.opening, time: 7.6 }, player).line, '几点了还睡啊。')
player = step(player, {}, 1800)
assert.equal(player.opening.phase, 'chores')
assert.equal(openingCamera(player.opening, player), undefined)
// The skip key ends a pinned take: mid-wake it jumps to rising, but the fade-in
// itself is never skippable, so a stray press cannot black out the first beat.
const fresh = startGamePlayer()
assert.equal(step(step(fresh, {}, 60), { skip: true }).opening.phase, 'wake')
const woken = step(fresh, {}, 200)
assert.equal(woken.opening.phase, 'wake')
assert.equal(openingView(woken.opening, woken).skippable, true)
const skipped = step(woken, { skip: true })
assert.equal(skipped.opening.phase, 'rise')
assert.equal(openingView(skipped.opening, skipped).skippable, false)
const face = (x, z, yaw) => ({ ...player, x, z, yaw, pitch: 0 })
const roomFace = (x, z, yaw) => {
  const [worldX, , worldZ] = bedroomPoint([x, 0, z])
  return face(worldX, worldZ, yaw + bedroomYaw)
}
assert.equal(step(roomFace(-6.7, 8.2, Math.PI / 2), { interact: true }).opening.phase, 'chores')
const windowApproach = roomFace(-10.1, 6.2, 0)
assert.equal(bedroomWindowProgress(windowApproach.opening), 0)
assert.equal(openingView(windowApproach.opening, windowApproach).target, 3)
assert.equal(openingView({ ...windowApproach.opening, time: 1 }, { ...windowApproach, yaw: Math.PI + bedroomYaw }).target, null)
const sliding = step(windowApproach, { interact: true })
const halfway = step(sliding, {}, Math.round(chores[3].seconds * 30))
assert(bedroomWindowProgress(halfway.opening) > 0.45 && bedroomWindowProgress(halfway.opening) < 0.56)
const opened = step(halfway, {}, Math.ceil(chores[3].seconds * 60))
assert.equal(bedroomWindowProgress(opened.opening), 1)
assert.equal(openingView(opened.opening, opened).target, null)
assert.equal(openingView(startGamePlayer().opening, startGamePlayer()).windowOpen, 0)
const stations = [[-12.3, 8.93, -Math.PI / 2], [-8.25, 12.35, Math.PI], [-10.42, 6.92, -Math.PI / 2], [-10.1, 6.2, 0]]
for (const [index, [x, z, yaw]] of stations.entries()) {
  player = roomFace(x, z, yaw)
  assert.equal(openingView(player.opening, player).target, index)
  player = step(player, { interact: true })
  assert.equal(player.opening.active, index)
  assert.equal(step(player, { forward: 1 }, 20).z, player.z)
  player = step(player, {}, Math.ceil(chores[index].seconds * 60) + 1)
  assert(player.opening.completed & (1 << index))
}
player = step(player, {}, 130)
assert.equal(player.opening.phase, 'reminder')
assert(sisterPose({ ...player.opening, time: 8 }, player).hips)
// The reminder take is skippable too: it hands control straight back.
const reminderSkipped = step({ ...player, opening: { ...player.opening, time: 12 } }, { skip: true })
assert.equal(reminderSkipped.opening.phase, 'leave')
assert.equal(cutsPlayerControl(reminderSkipped.opening), false)

const cameraStart = { ...roomFace(-10.1, 6, 0), opening: { ...player.opening, time: 0 } }
const bearing = (from, x, z) => Math.atan2(x - from.x, from.z - z)
const angleError = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
const atDoor = step(cameraStart, {}, 114)
assert(angleError(atDoor.yaw, bearing(atDoor, bedroomDoor.center[0], bedroomDoor.center[2])) < 0.03)
const entering = step(atDoor, {}, 108)
const walking = sisterPose(entering.opening, entering)
const stopped = sisterPose({ ...entering.opening, time: 5 }, entering)
const walkingError = angleError(entering.yaw, bearing(entering, walking.at[0], walking.at[2]))
const destinationError = angleError(entering.yaw, bearing(entering, stopped.at[0], stopped.at[2]))
assert(walkingError < 0.15 && destinationError > walkingError + 0.1)
const arrived = step(entering, {}, 103)
assert(angleError(arrived.yaw, bearing(arrived, stopped.at[0], stopped.at[2])) < 0.06)
assert.deepEqual([arrived.x, arrived.y, arrived.z], [cameraStart.x, cameraStart.y, cameraStart.z])
assert.equal(step(arrived, {}, 60).yaw, arrived.yaw)

player = step(player, {}, 1625)
assert.equal(player.opening.phase, "leave")
assert.equal(openingDoorAngle(player.opening), 0)
player = step(face(bedroomDoor.center[0], bedroomDoor.center[2] - 0.7, Math.PI), { interact: true })
assert.equal(player.opening.phase, "reveal")
assert.equal(player.housePhase, "explore")
player = step(player, {}, 135)
assert(openingDoorAngle(player.opening) > 1.3)
const pausedZ = player.z
player = step(player, {}, 39)
assert.equal(player.z, pausedZ)
assert(openingDoorAngle(player.opening) > 1.3)
player = step(player, {}, 225)
assert.equal(player.opening.phase, 'tutorial')
assert.equal(openingDoorAngle(player.opening), 0)
assert.equal(player.opening.tip, 1)
assert(player.z > bedroomDoor.center[2])
// The V5 storage-room break uses the original climb action from either side.
for (const [x, z, yaw] of [[-2.15, 10.94, Math.PI + .42], [-2.15, 12.36, 0]]) {
  const approach = { ...fresh, x, y: 0, z, yaw, pitch: 0.2, opening: { ...fresh.opening, phase: "tutorial", tip: 1 } }
  const climbing = step(approach, { jump: true })
  assert.equal(climbing.traversal?.obstacleId, "house-promise-mantle")
  const landed = step(climbing, {}, 60)
  assert.equal(landed.opening.tip, 2)
  assert.equal(landed.traversal, null)
  assert.equal(landed.grounded, true)
  assert.equal(landed.y, tutorialMantleHeight)
  assert(landed.y > standingHeight - .12, 'the ledge is higher than the standing eye')
  assert.equal(landed.crouchProgress, 1)
  assert.equal(landed.height, crouchingHeight)
  assert.equal(landed.sisterPhantomStaged, true)
}

for (const [phase, enterAt] of [["wake", 1.65], ["reminder", 2.55]]) {
  for (const [time, sign] of [[enterAt, -1], [25.85, 1]]) {
    const pose = sisterPose({ ...fresh.opening, phase, time }, fresh)
    const later = sisterPose({ ...fresh.opening, phase, time: time + 0.05 }, fresh)
    assert((later.at[2] - pose.at[2]) * sign > 0)
    assert(Math.cos(pose.yaw) * sign > 0.98, phase + " Sister must face her direction of travel through the doorway")
  }
}

const rig = readFileSync(new URL("../assets/characters/sister.glb", import.meta.url))
const glb = JSON.parse(rig.subarray(20, 20 + rig.readUInt32LE(12)))
assert.equal(glb.skins.length, 1)
assert.equal(glb.skins[0].joints.length, 14)
const skinnedNodes = glb.nodes.filter(node => node.skin === 0 && Number.isInteger(node.mesh))
assert(skinnedNodes.length > 0, "Sister has visible geometry bound to the rig")
for (const { mesh } of skinnedNodes) {
  assert(glb.meshes[mesh].primitives.every(({ attributes }) =>
    "JOINTS_0" in attributes && "WEIGHTS_0" in attributes))
}
console.log("PASS: bedside lock, Sister pose and skin, four chores, reminder, bedroom door reveal, and movement to mantle tutorial")
