import assert from 'node:assert/strict'
import { houseInteraction, startGamePlayer, updatePlayer } from '../src/graybox.ts'
import { frontDoor, lowerFloor } from '../src/house-blockout.ts'
import { storageAisles } from '../src/lower-storage.ts'
import { ruinWeather } from '../src/ruin.ts'
import { bedroomExitDuration, tutorialMantleHeight } from '../src/opening.ts'
import { scareTriggerDistance } from '../src/scare.ts'

const start = startGamePlayer()
let player = { ...start, x: -1.65, z: 8.3, yaw: Math.PI, pitch: 0, opening: { ...start.opening, phase: 'leave' } }
const neutral = { side: 0, forward: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, interact: false, jump: false }
function frames(n, input = {}) {
  for (let i = 0; i < n; i++) player = updatePlayer(player, { ...neutral, ...input }, 1 / 60)
}
function face(yaw, pitch = 0) {
  player = { ...player, yaw, pitch }
}
function move(yaw, done, label, crouch = false) {
  face(yaw)
  for (let i = 0; i < 540 && !done(player); i++) frames(1, { forward: 1, crouch })
  assert(done(player), `${label}: x=${player.x.toFixed(2)} y=${player.y.toFixed(2)} z=${player.z.toFixed(2)}`)
}

frames(1, { interact: true })
frames(Math.ceil((bedroomExitDuration + .2) * 60))
assert(player.z > 10, 'the reveal walks outside without input')
const outside = player
face(0)
frames(140, {forward: 1})
assert(player.z > 9.30, 'the barricaded bedroom blocks re-entry')
player = outside
assert.equal(player.opening.phase, 'tutorial')
move(Math.PI, p => p.z >= 10.2, 'bedroom exit')
const leftHall = player
for (const z of [9.25, 10.2, 11.37]) {
  for (const input of [{}, { crouch: true }, { jump: true, sprint: true }]) {
    player = { ...leftHall, z }
    face(Math.PI / 2)
    for (let i = 0; i < 150; i++) {
      frames(1, { ...input, forward: 1, jump: input.jump && i % 35 === 0 })
      assert(player.x < .75, `P1 blocks the approach at z=${z}`)
      assert.equal(player.traversal, null, 'P1 does not trigger a mantle or vault')
    }
  }
}
player = leftHall
move(-Math.PI / 2, p => p.x <= -2.15, 'line up with high opening')
move(Math.PI, p => p.z >= 10.9, 'approach high opening')
const mantleApproach = player
frames(1, { forward: 1, sprint: true })
const runningIntoMantle = player
frames(1, { forward: 1, sprint: true, jump: true })
assert.equal(player.traversal, null, 'a running jump in grab range does not turn into a climb')
assert(player.y > runningIntoMantle.y && !player.grounded)
assert.equal(player.z, runningIntoMantle.z, 'the high opening still stops horizontal movement on takeoff')
assert.equal(player.airSpeedZ, 6.5, 'a blocked takeoff retains forward momentum')
player = mantleApproach
frames(1, { jump: true })
assert.equal(player.traversal?.obstacleId, 'house-promise-mantle')
frames(57)
assert.equal(player.y, tutorialMantleHeight)
assert(player.grounded)
move(Math.PI, p => p.z >= 13.1 && p.y === 0, 'drop into the dressed storage room')
const inStorage = player
move(-Math.PI / 2, p => p.x <= -2.77, 'reach the side rack')
frames(90, { forward: 1 })
assert(player.x > -3.02, 'side rack stops a walking player')
assert.equal(player.traversal, null)
player = inStorage
move(Math.PI / 2, p => p.x >= -.72, 'reach the stacked crates')
frames(90, { forward: 1, jump: true })
assert(player.x < -.48, 'stacked crates cannot be walked through')
assert.equal(player.traversal, null)
player = inStorage
move(Math.PI, p => p.z >= 16.05, 'drop into storage and reach lower opening')
move(Math.PI / 2, p => p.x >= .15, 'low opening approach')
frames(50, { forward: 1 })
assert(player.x < .24, 'standing player is blocked by low roof')
move(Math.PI / 2, p => p.x >= .60, 'enter low opening', true)
frames(20)
assert(player.crouchProgress > .9, 'standing remains blocked below ceiling')
move(Math.PI / 2, p => p.x >= 1.18, 'crawl out into the first bend', true)
assert.equal(player.opening.phase, 'explore')
frames(55, { forward: 1, sprint: true, jump: true })
assert(player.x < 1.72, 'the broken corner blocks the straight shortcut from P2')
assert.equal(player.traversal, null)
move(Math.PI, p => p.z >= 17.16, 'turn toward the outer wall')
move(Math.PI / 2, p => p.x >= 1.9, 'turn along the boarded windows')
assert(player.collapseLightningAge !== null)
assert(ruinWeather(player.collapseLightningAge).flash > 0)
frames(8)
assert(ruinWeather(player.collapseLightningAge).thunder >= 0)
frames(80)
assert.equal(player.crouchProgress, 0)
assert.equal(ruinWeather(player.collapseLightningAge).flash, 0)
move(-Math.PI / 2, p => p.x <= 1.4, 'leave lightning region')
move(Math.PI / 2, p => p.x >= 2.80, 'reach the middle of the window gallery')
const gallery = player
face(0)
for (let i=0;i<100;i++) {
  frames(1, { forward: 1, sprint: true, jump: i%28===0 })
  assert(player.z > 16.49, 'the north edge blocks jumps into the collapse pile')
  assert.equal(player.traversal, null)
}
player = gallery
face(Math.PI)
frames(85, { forward: 1, sprint: true, jump: true })
assert(player.z < 17.32, 'the glazed outer wall still provides fall protection')
assert.equal(player.traversal, null)
player = gallery
move(Math.PI / 2, p => p.x >= 4.68, 're-enter lightning region and reach L-turn')
assert(player.collapseLightningAge > 1, 'lightning does not retrigger')
move(0, p => p.z <= 12.36, 'walk north along right branch of collapse room')
assert.equal(houseInteraction(player), 'collapse-open')
frames(1, { interact: true })
assert(player.collapseDoorOpen)
frames(1, { interact: true })
assert(!player.collapseDoorOpen)
frames(1, { interact: true })
assert(player.collapseDoorOpen)
move(0, p => p.z <= 10.24, 'return through door to upper hall')
move(Math.PI / 2, p => p.x >= 6.75, 'reach stair opening from hall')
move(Math.PI, p => p.z >= 16.20, 'descend intact stairs')
assert.equal(player.y, lowerFloor)
face(Math.PI)
frames(100, { forward: 1 })
assert(player.z < 17.52, 'collapse blocks the lower direct exit route')
move(-Math.PI / 2, p => p.x <= 2.9, 'walk west along lower main hall')
move(Math.PI, p => p.z >= 19.24, 'enter foyer through north opening')
move(Math.PI / 2, p => p.x >= 10.28, 'leave foyer through east opening')
move(Math.PI, p => p.z >= 22.22, 'follow vertical leg of L exit')
move(-Math.PI / 2, p => p.x <= 1.36, 'follow west leg of L exit')
assert.equal(player.housePhase, 'explore')
assert.equal(houseInteraction(player), 'try-lock')
frames(1, { interact: true })
assert.equal(player.housePhase, 'explore')
assert.equal(houseInteraction(player), 'note')
frames(1, { interact: true })
assert(player.exitNoteOpen)
const atNote = player.x
frames(15, { forward: 1 })
assert.equal(player.x, atNote)
frames(1, { interact: true })
assert(player.exitNoteRead && !player.exitNoteOpen)
assert.equal(houseInteraction(player), 'no-key')
frames(1, { interact: true })
assert.equal(player.housePhase, 'explore')
const lockedDoor = player
move(Math.PI / 2, p => p.x >= 10.28, 'back along L exit')
move(0, p => p.z <= 19.24, 'return to east foyer opening')
move(-Math.PI / 2, p => p.x <= 2.9, 'return through foyer')
move(0, p => p.z <= 16.35, 'return to main hall')
move(-Math.PI / 2, p => p.x <= -2.15, 'reach lower storage doorway')
move(Math.PI, p => p.z >= 17.16, 'face storage door')
assert.equal(houseInteraction(player), 'storage-open')
frames(70, {forward: 1})
assert(player.z < 17.60, 'closed storage door blocks the route')
frames(1, {interact: true})
frames(75)
assert.equal(player.storageDoorProgress, 1)
move(Math.PI, p => p.z >= 18.51, 'enter lower storage')
move(-Math.PI / 2, p => p.x <= storageAisles[1], 'line up with the middle aisle')
const storageFront = player
for (let i=0;i<storageAisles.length;i++) {
  player = storageFront
  const aisle = storageAisles[i]
  if (i!==1) move(i===0 ? -Math.PI/2 : Math.PI/2, p => Math.abs(p.x-aisle) < .035, 'reach a side aisle')
  move(Math.PI, p => p.z >= 22.04, 'reach the rear cross aisle', i===0)
  face(0,.75)
  for (let frame=0;frame<150&&player.z>18.52;frame++) {
    frames(1,{forward:1,sprint:true})
    assert.equal(player.traversal,null)
  }
  assert(player.z <= 18.52, 'sprint back through the clear aisle')
  assert.equal(player.y,lowerFloor)
}
player = storageFront
move(Math.PI, p => p.z >= 19.35, 'reach the center of the racks')
const rackApproach = player
for (const direction of [-1,1]) {
  player = rackApproach
  face(direction*Math.PI/2)
  for (let frame=0;frame<100;frame++) {
    frames(1,{forward:1,sprint:true,jump:frame%25===0})
    assert.equal(player.traversal,null)
    assert(player.x >= -4.18 && player.x <= -3.32, 'both racks block running jumps')
  }
}
player = rackApproach
move(Math.PI, p => p.z >= 22.04, 'walk to the rear key table')
move(Math.PI/2, p => p.x >= -3.18, 'line up with rear table')
face(Math.PI, .75)
assert.equal(houseInteraction(player), 'key')
frames(2, { interact: true })
assert(player.exitKeyTaken)
move(-Math.PI/2, p => p.x <= storageAisles[1], 'return to middle aisle')
move(0, p => p.z <= 18.55, 'return through middle aisle with key')
move(Math.PI / 2, p => p.x >= -2.16, 'line up with original doorway')
move(0, p => p.z <= 16.35, 'leave lower storage')
move(Math.PI / 2, p => p.x >= 2.9, 'return to foyer entrance')
move(Math.PI, p => p.z >= 19.24, 'enter foyer with key')
move(Math.PI / 2, p => p.x >= 10.28, 'leave through foyer side opening')
move(Math.PI, p => p.z >= 22.22, 'turn to final door')
const triggerX = frontDoor.center[0] + scareTriggerDistance
move(-Math.PI / 2, p => p.x <= triggerX + .25, 'approach the end of the exit corridor with the key')
assert.equal(player.housePhase, 'explore')
move(-Math.PI / 2, p => p.housePhase === 'scare', 'start the scare by walking into range')
assert(Math.abs(player.x - triggerX) < .05)
assert.equal(player.housePhase, 'scare')
frames(2, { interact: true })
assert(player.scareTime > 0)
frames(500)
assert.equal(player.housePhase, 'complete')
frames(1, { restart: true })
assert.equal(player.opening.phase, 'wake')
assert(!player.exitKeyTaken && !player.exitNoteRead && player.collapseLightningAge === null)
const keyFirst = { ...lockedDoor, x: triggerX + .02, exitNoteRead: false, exitKeyTaken: true, exitLockAttempts: 0 }
const outsideCorridor = [
  { x: triggerX, z: 20 },
  { x: frontDoor.center[0] - .35, z: frontDoor.center[2] },
]
for (const position of outsideCorridor) {
  player = { ...keyFirst, ...position }
  frames(1)
  assert.equal(player.housePhase, 'explore')
}
player = keyFirst
frames(1, { forward: 1 })
assert(!player.exitNoteRead && player.housePhase === 'scare')
console.log('PASS: V5 movement, L routes, permanent blocks, a single lightning cue, doors, paper, early key, scare and reset')
