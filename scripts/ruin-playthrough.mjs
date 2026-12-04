import '../src/graybox.ts'
import assert from 'node:assert/strict'
import { bedroomDoorLocal, bedroomHallFrame, bedroomYaw, titleCinematicSeconds, tutorialMantleHeight } from '../src/opening.ts'
import { storageAisles } from '../src/lower-storage.ts'
import { frontDoor } from '../src/house-blockout.ts'
import { scareCue, scareTriggerDistance } from '../src/scare.ts'

export default async function ruinPlaythrough(play) {
  const options = { read: 'voxel-horror.player', timeoutMs: 14000 }
  const worldState = () => play.state(options.read)
  // Reuse the same view angles and approach points in the bedroom's new position.
  const state = async () => {
    const pose = await worldState()
    return { ...pose, x: bedroomDoorLocal.center[0] + pose.z - bedroomHallFrame[2],
      z: bedroomDoorLocal.center[2] + bedroomHallFrame[0] - pose.x, yaw: pose.yaw - bedroomYaw }
  }
  const start = async () => {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 0.2)
  }
  const move = async (key, remaining) => {
    await play.page.keyboard.down(key)
    try {
      for (let i = 0; i < 8; i++) {
        const distance = remaining(await state())
        if (distance <= 0.03) return
        await play.advance(Math.max(0.06, Math.min(1.2, distance / 2.3)))
      }
      assert.fail(`Could not reach the requested position with ${key}`)
    } finally { await play.page.keyboard.up(key) }
  }
  const angle = value => Math.atan2(Math.sin(value), Math.cos(value))
  const { width, height } = play.page.viewportSize()
  const center = { x: width / 2, y: height / 2 }

  const look = async (yaw, pitch = 0) => {
    await play.page.mouse.move(center.x, center.y)
    await play.page.mouse.down({ button: 'middle' })
    try {
      let x = center.x, y = center.y
      for (let i = 0; i < 40; i++) {
        const pose = await state()
        const dx = angle(yaw - pose.yaw), dy = pitch - pose.pitch
        if (Math.abs(dx) < 0.045 && Math.abs(dy) < 0.022) return
        const sx = Math.max(-140, Math.min(140, Math.round(dx * 400)))
        const sy = Math.max(-100, Math.min(100, Math.round(dy * 400)))
        if (x + sx < 50 || x + sx > width - 50 || y + sy < 45 || y + sy > height - 45) {
          x = center.x
          y = center.y
        } else {
          x += sx
          y += sy
        }
        await play.page.mouse.move(x, y)
        await play.advance(0.05)
      }
      assert.fail(`Could not look at ${yaw}, ${pitch}: ${JSON.stringify(await state())}`)
    } finally { await play.page.mouse.up({ button: 'middle' }) }
  }

  await start()
  await play.step('Wake in the moved bed and get up beside it', async () => {
    const wake = await play.advance(6.25)
    assert.equal(wake.opening.phase, 'wake')
    assert.equal(wake.openingView.windowOpen, 0)
    assert((await state()).x < -11.8)
    assert(wake.openingView.line.length > 0)
    await play.screenshot('bedroom-wake-at-moved-bed')
    await play.keyboard.press('Enter')
    await play.advance(1.25)
    await play.waitFor(s => s.opening.phase === 'chores', options)
    assert((await state()).x > -11.1)
  })

  await play.step('Bedroom overview from the foot of the room', async () => {
    await look(0)
    await move('s', s => 9.65 - s.z)
    await move('d', s => -10.10 - s.x)
    await look(0, 0.055)
    await play.screenshot('bedroom-reference-layout')
    await look(0.61, 0.12)
    await play.screenshot('bedroom-desk-and-media-shelf')
  })

  await play.step('Walk to the window with the sash closed', async () => {
    await look(0)
    await move('w', s => s.z - 6.44)
    await play.waitFor(s => s.openingView.target === 3, options)
    assert.equal((await state()).openingView.windowOpen, 0)
    await play.screenshot('bedroom-closed-window-soft-daylight')
    await look(0.91, 0.65)
    await play.screenshot('bedroom-sunlight-closed')
    await look(0)
    await play.waitFor(s => s.openingView.target === 3, options)
  })

  await play.step('Open the sash and look out on the street', async () => {
    await play.keyboard.press('KeyE')
    const moving = await play.advance(0.55)
    assert(moving.openingView.windowOpen > 0 && moving.openingView.windowOpen < 1)
    const opened = await play.advance(1.35)
    assert.equal(opened.openingView.windowOpen, 1)
    await play.screenshot('bedroom-open-window-and-street')
    await look(0.91, 0.65)
    await play.screenshot('bedroom-sunlight-open')
  })

  await play.step('Close to the opening, look up at the sky off axis', async () => {
    await look(0)
    await move('w', s => s.z - 5.62)
    await look(0.21, -0.44)
    await play.screenshot('bedroom-window-upward-daylight')
    await look(0)
    await move('w', s => s.z - 5.43)
    await look(0.94, 0.05)
    await play.screenshot('bedroom-window-right-street')
  })

  await play.step('Reach the tiled washroom and use the existing sink', async () => {
    await look(0)
    await move('s', s => 9.35 - s.z)
    await move('d', s => -8.83 - s.x)
    await look(Math.PI, 0.08)
    await play.screenshot('bedroom-direct-ensuite-doorway')
    await move('w', s => 10.64 - s.z)
    await move('a', s => -8.38 - s.x)
    await move('w', s => 12.34 - s.z)
    await look(Math.PI, 0.15)
    await play.waitFor(s => s.openingView.target === 1, options)
    await play.screenshot('bedroom-ensuite-tile-and-vanity')
    await play.keyboard.press('KeyE')
    await play.advance(3.55)
    assert((await state()).opening.completed & 2)
  })

  await play.step('Finish the bedroom chores and watch Sister enter from the corridor', async () => {
    await look(0)
    await move('w', s => s.z - 10.64)
    await move('a', s => s.x + 8.86)
    await move('w', s => s.z - 8.91)
    await move('a', s => s.x + 12.13)
    await look(-Math.PI / 2)
    await play.waitFor(s => s.openingView.target === 0, options)
    await play.keyboard.press('KeyE')
    await play.advance(2.4)
    assert((await state()).opening.completed & 1)
    await look(0)
    await move('d', s => -10.40 - s.x)
    await move('w', s => s.z - 6.92)
    await look(-Math.PI / 2)
    await play.waitFor(s => s.openingView.target === 2, options)
    await play.keyboard.press('KeyE')
    await play.advance(4.55)
    await play.waitFor(s => s.opening.phase === 'reminder', options)
    const entering = await play.advance(2.55)
    assert(entering.sister.z > bedroomHallFrame[2] && entering.sister.forwardZ < -.98)
    await play.screenshot('sister-faces-into-the-bedroom-at-doorway')
    await play.advance(.85)
    await play.screenshot('bedroom-sister-from-corridor')
    const leaving = await play.advance(25.85 - (await worldState()).opening.time)
    assert(leaving.sister.z > bedroomHallFrame[2] && leaving.sister.forwardZ > .98)
    await play.screenshot('sister-faces-into-the-hall-at-doorway')
    await play.advance(1.4)
    await play.waitFor(s => s.opening.phase === 'leave', options)
  })

  await play.step('Open the bedroom door at the existing corridor frame and walk through', async () => {
    await look(0)
    await move('s', s => 8.10 - s.z)
    await look(Math.PI / 2)
    await move('w', s => -7.28 - s.x)
    await play.waitFor(s => s.openingView.target === 'door', options)
    await play.screenshot('bedroom-door-at-corridor-frame')
    await play.keyboard.press('KeyE')
    await play.advance(2.22)
    assert.equal((await worldState()).opening.phase, 'reveal')
    assert.equal((await worldState()).ruin.protected, true)
    const doorway = await worldState()
    assert.equal(doorway.ruin.revealed, true)
    assert(!doorway.chapterCues.includes('surprise'))
    assert(!doorway.chapterCues.includes('confusion'))
    assert(doorway.ruin.time > 0)
    assert(doorway.ruin.exteriorLights['house-ruin-west-window'] > 0)
    await play.screenshot('ruin-visible-before-crossing-bedroom-threshold')
    await play.waitFor(s => s.chapterCues.includes('surprise'), options)
    const firstLine = await worldState()
    assert(firstLine.ruin.protected)
    assert(!firstLine.chapterCues.includes('confusion'))
    await play.screenshot('bedroom-first-line-after-open-door-pause')
    await play.waitFor(s => s.opening.phase === 'tutorial' && s.z > bedroomHallFrame[2] + 1, options)
    for (const id of ['confusion','hinge','slam','board-1','board-2','board-3','slamReaction']) {
      assert((await worldState()).chapterCues.includes(id))
    }
    await look(-Math.PI / 2)
    await play.screenshot('bedroom-door-barricaded-after-auto-exit')
    assert.equal((await worldState()).flashlight.held, false)
    assert.equal((await worldState()).flashlight.intensity, 0)
    await play.screenshot('bedroom-door-direct-to-corridor')
    await look(Math.PI / 2)
    await move('w', s => -4.72 - s.x)
    const standingInHall = await worldState()
    assert(standingInHall.z > bedroomHallFrame[2] + 1)
    assert.equal(standingInHall.houseLinkOpen, false)
    assert.equal(standingInHall.opening.tip, 1)
    assert(standingInHall.ruin.exposure >= doorway.ruin.exposure && standingInHall.ruin.exposure <= 1.27)
    await look(0)
    await play.screenshot('bedroom-corridor-after-one-door')
  })

  const drive = async (yaw, until, crouch = false) => {
    await look(yaw - bedroomYaw)
    await play.keyboard.hold(crouch ? ['ControlLeft', 'KeyW'] : 'KeyW', until, options)
  }
  const interact = () => play.keyboard.press('KeyE')

  await play.step('Pick up the flashlight from the corridor window', async () => {
    assert.equal((await worldState()).flashlight.held, false)
    await drive(-Math.PI / 2, s => s.x < -2.77)
    await look(-Math.PI / 2 - bedroomYaw, .50)
    await play.waitFor(s => s.flashlight.pickupReady, options)
    await play.screenshot('p1-corridor-window-flashlight-pickup')
    await interact()
    await play.waitFor(s => s.flashlight.acquired && s.flashlight.lit, options)
  })

  await play.step('Inspect the permanent P1 timber blockage with the flashlight on and off', async () => {
    await drive(Math.PI / 2, s => s.x > -.98)
    await look(0, .12)
    const before = await worldState()
    assert.equal(before.flashlight.held, true)
    if (before.flashlight.intensity === 0) await play.keyboard.press('KeyF')
    await play.waitFor(s => s.flashlight.intensity > 0, options)
    await play.screenshot('p1-left-hall-rubble-flashlight-on')
    await play.keyboard.press('KeyF')
    await play.waitFor(s => s.flashlight.intensity === 0, options)
    await play.screenshot('p1-left-hall-rubble-flashlight-off')
    if (before.flashlight.intensity > 0) await play.keyboard.press('KeyF')
    await play.keyboard.hold(['ShiftLeft', 'KeyW', 'Space'], 850)
    await play.advance(.45)
    const stopped = await worldState()
    assert(stopped.x < .75)
    assert.equal(stopped.traversal, null)
    await play.screenshot('p1-left-hall-rubble-blocks-running-jump')
  })

  await play.step('Climb the high storage opening and crouch through the collapsed ceiling', async () => {
    await drive(-Math.PI / 2, s => s.x < -2.13)
    await drive(Math.PI, s => s.z > 10.87)
    await play.screenshot('v5-01-high-storage-opening')
    await play.keyboard.press('Space')
    await play.waitFor(s => s.traversal?.obstacleId === 'house-promise-mantle', options)
    await play.waitFor(s => !s.traversal && s.grounded && s.y === tutorialMantleHeight, options)
    const staged = await worldState()
    assert(staged.sisterPhantom.staged && staged.sisterPhantom.age === null)
    assert(Math.abs(staged.sister.x - 1.50) < .01 && staged.sister.y >= 0)
    await play.screenshot('p3-sister-staged-before-storage-floor')
    await drive(Math.PI, s => s.z > 12.04 && s.grounded && s.y === 0)
    const storage = await worldState()
    assert(storage.sisterPhantom.running && storage.sisterPhantom.age < .25)
    assert(storage.sister.upY > .99)
    await look(Math.PI - bedroomYaw - .57, .09)
    await play.screenshot('p3-sister-run-starts-on-storage-touchdown')
    assert.equal(storage.flashlight.held, true)
    if (!storage.flashlight.lit) await play.keyboard.press('KeyF')
    await play.waitFor(s => s.flashlight.lit, options)
    await play.screenshot('p2-storage-racks-cloth-and-stacked-crates')
    await play.keyboard.press('KeyF')
    await play.waitFor(s => !s.flashlight.lit, options)
    await play.screenshot('p2-storage-ambient-and-crawl-opening')
    await play.keyboard.press('KeyF')
    await play.waitFor(s => s.flashlight.lit, options)
    await drive(Math.PI, s => s.z > 16.20)
    await drive(Math.PI / 2, s => s.x > -.79)
    await look(Math.PI / 2 - bedroomYaw, .13)
    await play.screenshot('p2-storage-fractured-corner-opening')
    if (!storage.flashlight.lit) await play.keyboard.press('KeyF')
    await drive(Math.PI / 2, s => s.x > .16)
    await play.keyboard.hold('KeyW', 300)
    assert((await worldState()).x < .26)
    await play.screenshot('v5-02-low-roof-blocks-standing')
    await play.waitFor(s => s.sisterPhantom.doorSound, options)
    assert.equal((await worldState()).sisterPhantom.running, false)
    await play.screenshot('p3-far-door-closed-before-crawling')
    await drive(Math.PI / 2, s => s.x > 1.17 && s.crouchProgress > .8, true)
    await play.keyboard.hold('KeyW', 320)
    assert((await worldState()).x < 1.73)
    await drive(Math.PI, s => s.z > 17.16)
    await drive(Math.PI / 2, s => s.x > 1.80)
    const flash = await worldState()
    assert(flash.collapseLightningAge !== null)
    await play.screenshot('v5-03-crossed-window-boards-and-lightning')
    await play.advance(1)
    assert.equal((await worldState()).ruin.flash, 0)
    assert((await worldState()).chapterCues.includes('thunderReaction'))
    await drive(Math.PI / 2, s => s.x > 2.99)
    await look(-bedroomYaw + .16, -.28)
    await play.screenshot('p3-02-gallery-looks-left-into-open-roof')
  })

  await play.step('Open the north door, return to the hall and descend the stairs', async () => {
    // Stop short of the parked door leaf: standing beside it suppresses the prompt.
    await drive(Math.PI / 2, s => s.x > 4.45)
    await look(-bedroomYaw, -.06)
    await play.screenshot('p3-03-corner-looks-toward-wooden-door')
    await drive(0, s => s.z < 12.34)
    await interact()
    await play.waitFor(s => s.collapseDoorOpen, options)
    await play.screenshot('v5-05-room-door-opens-to-upper-hall')
    await drive(0, s => s.z < 10.24)
    await drive(Math.PI / 2, s => s.x > 6.75)
    await drive(Math.PI, s => s.z > 16.24 && s.y < -3 && s.grounded)
    await play.screenshot('v5-06-lower-hall-from-stairs')
  })

  const throughFoyer = async (until = s => s.x < 1.35) => {
    await drive(Math.PI, s => s.z > 19.24)
    await play.screenshot('v5-07-foyer-north-and-east-openings')
    await drive(Math.PI / 2, s => s.x > 10.28)
    await drive(Math.PI, s => s.z > 22.22)
    await look(-Math.PI / 2 - bedroomYaw)
    await play.screenshot('exit-wide-long-corridor')
    await drive(-Math.PI / 2, until)
  }
  await play.step('Check the locked door and read the note', async () => {
    await drive(-Math.PI / 2, s => s.x < 2.91)
    await throughFoyer()
    await interact()
    const locked = await worldState()
    assert.equal(locked.housePhase, 'explore')
    assert(locked.exitLockAttempts > 0)
    await play.screenshot('v5-08-locked-final-door')
    await interact()
    await play.waitFor(s => s.exitNoteOpen, options)
    await play.screenshot('v5-09-readable-note')
    await interact()
    await play.waitFor(s => s.exitNoteRead && !s.exitNoteOpen, options)
  })

  await play.step('Return through the foyer, pick up the key and unlock the final door', async () => {
    await drive(Math.PI / 2, s => s.x > 10.28)
    await drive(0, s => s.z < 19.25)
    await drive(-Math.PI / 2, s => s.x < 2.92)
    await drive(0, s => s.z < 16.33)
    await drive(-Math.PI / 2, s => s.x < -2.15)
    await drive(Math.PI, s => s.z > 17.18)
    await play.screenshot('storage-signed-door-closed')
    await interact()
    await play.waitFor(s => s.storageDoorProgress === 1, options)
    await drive(Math.PI, s => s.z > 18.55)
    await look(Math.PI - bedroomYaw + .20, .02)
    await play.screenshot('storage-01-entrance')
    await drive(-Math.PI/2, s => s.x <= storageAisles[1])
    await drive(Math.PI, s => s.z > 19.60)
    await play.screenshot('storage-02-middle-aisle')
    await drive(Math.PI, s => s.z > 22.02)
    await drive(Math.PI/2, s => s.x >= storageAisles[2])
    await drive(0, s => s.z < 19.60)
    await play.screenshot('storage-03-right-aisle')
    await drive(0, s => s.z < 18.55)
    await drive(-Math.PI/2, s => s.x <= storageAisles[0])
    await drive(Math.PI, s => s.z > 19.23)
    await play.screenshot('storage-04-left-aisle')
    await drive(Math.PI, s => s.z > 22.02)
    await drive(Math.PI/2, s => s.x >= storageAisles[1])
    await drive(Math.PI/2, s => s.x >= -3.18)
    await look(Math.PI - bedroomYaw, .75)
    await play.screenshot('storage-05-key-table')
    await interact()
    await play.waitFor(s => s.exitKeyTaken, options)
    await drive(-Math.PI/2, s => s.x <= storageAisles[1])
    await drive(0, s => s.z < 18.55)
    await drive(Math.PI/2, s => s.x > -2.16)
    await drive(0, s => s.z < 16.33)
    await drive(Math.PI / 2, s => s.x > 2.88)
    const triggerX = frontDoor.center[0] + scareTriggerDistance
    await throughFoyer(s => s.x < triggerX + .28)
    assert.equal((await worldState()).housePhase, 'explore')
    await drive(-Math.PI / 2, s => s.housePhase === 'scare')
    await play.waitFor(s => s.housePhase === 'scare', options)
    assert(Math.abs((await worldState()).x - triggerX) < .11)
    await play.advance(1.9)
    await play.screenshot('v5-11-exit-scare')
    await play.waitFor(s => s.scareTime >= scareCue.rushStart + .02, options)
    assert((await worldState()).scareTime < scareCue.sealStart)
    await play.screenshot('v5-11-silhouette-visible-mid-rush')
    await play.waitFor(s => s.housePhase === 'complete', options)
    assert((await worldState()).chapterCues.includes('anyone'))
    assert((await worldState()).chapterCues.includes('scream'))
    await play.screenshot('v5-12-blackout-handoff')
  })


  await play.step('Reload to the original morning state', async () => {
    await play.reload()
    await start()
    assert.equal((await state()).openingView.windowOpen, 0)
    assert.deepEqual((await worldState()).chapterCues, [])
    assert.equal((await worldState()).sisterPhantom.age, null)
    assert.equal((await worldState()).sisterPhantom.staged, false)
    const { ruin } = await worldState()
    assert.equal(ruin.protected, true)
    assert(Math.abs(ruin.skyFill - .34) < .00001)
    assert(Math.abs(ruin.directionalFill - .3) < .00001)
    assert(Math.abs(ruin.exposure - 1.18) < .00001)
    assert(ruin.ambientIrradiance.every(value => value === 0))
    assert(Object.values(ruin.exteriorLights).every(intensity => intensity === 0))
    assert.equal((await worldState()).flashlight.intensity, 0)
    await play.advance(2.5)
    await play.screenshot('bedroom-reloaded-morning')
  })
}
