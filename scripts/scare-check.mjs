import assert from 'node:assert/strict'
import { startPlayer, updatePlayer } from '../src/graybox.ts'
import { frontDoor, lowerFloor } from '../src/house-blockout.ts'
import {
  scareCue,
  scareDoor,
  scareOverlay,
  scarePhaseAt,
  scareShape,
  scareTimeline,
  scareTriggerDistance,
  blackoutRadiusAt,
  doorSwingAt,
  makeScareSetup,
  silhouetteAt,
  silhouetteQuad,
  voidPolygon,
} from '../src/scare.ts'

const neutral = { side: 0, forward: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, interact: false, jump: false }
const step = (player, values, count = 1, elapsed = 1 / 60) => {
  for (let i = 0; i < count; i++) player = updatePlayer(player, { ...neutral, ...values }, elapsed)
  return player
}

// --- the take is exactly the sum of its beats -------------------------------
const { turn, door, dead, emerge, rush, impact, fade, hold } = scareTimeline
assert.equal(scareCue.total, turn + door + dead + emerge + rush + impact + fade + hold)
assert.equal(scareCue.doorStart, turn)
assert.equal(scareCue.doorEnd, turn + door)
assert.equal(scareCue.deadEnd, scareCue.doorEnd + dead)
assert.equal(scareCue.emergeEnd, scareCue.deadEnd + emerge)
assert.equal(scareCue.rushEnd, scareCue.emergeEnd + rush)
assert.equal(scareCue.impactEnd, scareCue.rushEnd + impact)
assert.equal(scareCue.fadeEnd, scareCue.impactEnd + fade)
assert.equal(scareCue.holdEnd, scareCue.fadeEnd + hold)
assert.equal(scareCue.screamStart, scareCue.emergeEnd - scareShape.screamLead)
assert(scareCue.screamStart < scareCue.emergeEnd)
// The black must outlast the scream: its tail rings out inside the hold.
assert(scareCue.screamStart + scareShape.screamSeconds <= scareCue.holdEnd)
assert(scareCue.screamStart + scareShape.screamSeconds > scareCue.fadeEnd)

// --- the door swings a clean 106 degrees, eased, then stops ----------------
assert.equal(doorSwingAt(0), 0)
assert.equal(doorSwingAt(scareCue.doorStart), 0)
assert(Math.abs(doorSwingAt(scareCue.doorStart + door / 2) - scareShape.doorAngle / 2) < 1e-12)
assert.equal(doorSwingAt(scareCue.doorEnd), scareShape.doorAngle)
assert.equal(doorSwingAt(scareCue.holdEnd), scareShape.doorAngle)
assert(Math.abs((scareShape.doorAngle * 180) / Math.PI - 106) < 1e-9)
// Eased, not linear: the first tenth of the beat covers well under a tenth of the arc.
assert(doorSwingAt(scareCue.doorStart + door * 0.1) < scareShape.doorAngle * 0.1)

// --- she waits behind the door, then emerges and rushes -------------------
const setup = makeScareSetup([scareDoor.x - scareTriggerDistance, lowerFloor + 1.6, scareDoor.z])
assert(setup.doorDistance > 3.9 && setup.doorDistance < 4.1)
assert.equal(silhouetteAt(0, setup.doorDistance).visible, false)
assert.equal(silhouetteAt(scareCue.doorEnd, setup.doorDistance).visible, false)
const emerged = silhouetteAt(scareCue.emergeEnd - 1e-6, setup.doorDistance)
assert(emerged.visible && emerged.opacity > 0.99)
assert(Math.abs(emerged.distance - (setup.doorDistance - scareShape.emergeStep)) < 1e-6)
// The rush ends close to the lens, never through it.
const landed = silhouetteAt(scareCue.rushEnd, setup.doorDistance)
assert(landed.distance >= scareShape.minimumStandoff - 1e-9)
assert(landed.distance < emerged.distance)
assert(Math.abs(landed.roll - scareShape.rushRoll) < 1e-9)
// Accelerating: half the beat covers less than half the travel.
const halfway = silhouetteAt(scareCue.emergeEnd + rush / 2, setup.doorDistance)
assert(halfway.distance > (emerged.distance + landed.distance) / 2)

// --- screen-space overlay stays on screen and inside the frame ------------
const quad = silhouetteQuad(setup, scareCue.rushEnd)
assert(quad)
assert(quad.opacity === 1)
// She is dead centre: both edges of her box straddle the middle.
assert(quad.left < 50 && quad.left + quad.width > 50)
assert(quad.height > 0)
// The figure aspect is preserved against a 16:9 frame.
assert(Math.abs(quad.width / quad.height - scareShape.figureAspect / setup.aspect) < 1e-9)
// She steps out at a readable size, then fills the frame by the time she lands.
const emergeQuad = silhouetteQuad(setup, scareCue.emergeEnd)
assert(emergeQuad)
assert(emergeQuad.height > 20 && emergeQuad.height < 60)
assert(emergeQuad.top > 0 && emergeQuad.top + emergeQuad.height < 101)
// Point blank: her head is still in frame and her body runs off the bottom.
assert(quad.height > 150)
assert(quad.top > 0 && quad.top < 40)
assert(quad.top + quad.height > 150)

// A shut leaf hides the doorway completely; swinging it reveals the black.
assert.equal(voidPolygon(setup, 0), null)
assert.equal(voidPolygon(setup, scareCue.doorStart), null)
const open = voidPolygon(setup, scareCue.doorEnd)
const peeking = voidPolygon(setup, scareCue.doorStart + door * 0.5)
assert(open && peeking)
const width = points => Math.abs(points[1].x - points[0].x)
assert(width(open) > width(peeking))
// Fully open, the whole opening reads as black.
assert(width(open) > 5)
// Both are inside the frame.
for (const point of [...peeking, ...open]) assert(point.x > 0 && point.x < 100 && point.y > 0 && point.y < 100)

// --- black keeps out of the way until the impact, then eats the frame -----
assert.equal(blackoutRadiusAt(0), 0)
assert.equal(blackoutRadiusAt(scareCue.rushEnd), 0)
assert.equal(blackoutRadiusAt(scareCue.swallowStart), 0)
const atImpact = blackoutRadiusAt(scareCue.impactEnd - 1e-6)
// `blackoutRadiusAt` is a CSS `circle(<r>%)` radius, whose 100% is
// `hypot(w, h) / sqrt(2)`. Turn it back into the share of the frame it covers.
const circleReference = Math.hypot(16, 9) / Math.SQRT2
const covered = (radiusPercent) => Math.PI * (radiusPercent / 100 * circleReference) ** 2 / (16 * 9)
assert(Math.abs(covered(atImpact) - scareShape.swallowedArea) < 1e-6)
assert.equal(blackoutRadiusAt(scareCue.fadeEnd), 100)
assert.equal(blackoutRadiusAt(scareCue.total), 100)

// --- the overlay frame is serialisable and phase-correct ------------------
for (const time of [0, scareCue.doorEnd, scareCue.emergeEnd, scareCue.rushEnd, scareCue.impactEnd, scareCue.fadeEnd, scareCue.total]) {
  const overlay = scareOverlay(setup, time)
  assert.equal(JSON.parse(JSON.stringify(overlay)).time, time)
  assert.equal(overlay.phase, scarePhaseAt(time))
  if (overlay.voidPath !== null) assert(overlay.voidPath.startsWith('polygon('))
}
assert.equal(scarePhaseAt(0), 'scare')
assert.equal(scarePhaseAt(scareCue.impactEnd), 'scare')
assert.equal(scarePhaseAt(scareCue.fadeEnd), 'blackout')
assert.equal(scarePhaseAt(scareCue.holdEnd), 'complete')
assert.equal(scarePhaseAt(scareCue.total + 100), 'complete')
assert.equal(scareOverlay(setup, 0).scream, false)
assert.equal(scareOverlay(setup, scareCue.screamStart).scream, true)
assert.equal(scareOverlay(setup, scareCue.doorEnd).figure, null)
assert(scareOverlay(setup, scareCue.rushEnd).figure)

// --- the take starts on its own, four metres out, and locks the camera ----
const doorX = frontDoor.center[0]
const doorZ = frontDoor.center[2]
const near = { ...startPlayer(), x: doorX - scareTriggerDistance - 0.001, z: doorZ, y: lowerFloor, grounded: true, housePhase: 'explore' }
assert.equal(step(near, { forward: 1 }).housePhase, 'explore')
const triggered = step({ ...near, x: doorX - scareTriggerDistance + 0.001 }, {})
assert.equal(triggered.housePhase, 'scare')
assert.equal(triggered.scareTime, 0)
assert(triggered.scareFrom)
assert.equal(triggered.scareFrom.yaw, near.yaw)
assert.equal(triggered.scareFrom.pitch, near.pitch)
// The take does not need the interact key.
assert.equal(step({ ...near, x: doorX - scareTriggerDistance + 0.001 }, { interact: true }).housePhase, 'scare')

// --- once grabbed, the player cannot move or look -------------------------
let locked = triggered
for (let i = 0; i < 240; i++) locked = updatePlayer(locked, { ...neutral, forward: 1, side: 1, lookX: 900, lookY: 900 }, 1 / 60)
assert.equal(locked.housePhase, 'blackout')
assert.equal(locked.x, triggered.x)
assert.equal(locked.z, triggered.z)
assert.equal(locked.yaw, triggered.yaw)
assert.equal(locked.pitch, triggered.pitch)
assert(locked.scareTime > 3.9 && locked.scareTime < 4.1)
let finished = locked
for (let i = 0; i < 240; i++) finished = updatePlayer(finished, neutral, 1 / 60)
assert.equal(finished.housePhase, 'complete')
// Complete is terminal until restart.
assert.equal(step(finished, { forward: 1, side: 1 }).housePhase, 'complete')
assert.equal(step(finished, { restart: true }).housePhase, 'explore')
assert.equal(step(finished, { restart: true }).scareTime, 0)

// --- the take only fires for a grounded player inside the trigger radius ---
// Falling past the doorway is not enough; she waits for the player to land.
assert.equal(step({ ...near, x: doorX - scareTriggerDistance + 0.001, y: lowerFloor + 1.2, grounded: false }, {}).housePhase, 'explore')
// Outside the radius nothing happens at all.
assert.equal(step({ ...near, x: doorX - scareTriggerDistance - 1, grounded: true }, {}).housePhase, 'explore')
assert.equal(step({ ...near, x: doorX - 1, z: doorZ + scareTriggerDistance + 1, grounded: true }, {}).housePhase, 'explore')

console.log('PASS: scare timeline, door swing, silhouette approach, doorway void, blackout ramp, trigger, and locked camera')
