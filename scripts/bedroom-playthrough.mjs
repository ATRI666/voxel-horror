import assert from 'node:assert/strict'
import { bedroomDoorLocal, bedroomHallFrame, bedroomYaw, titleCinematicSeconds, tutorialMantleHeight } from '../src/opening.ts'

export default async function bedroomPlaythrough(play) {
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
    await play.advance(3.4)
    await play.screenshot('bedroom-sister-from-corridor')
    await play.advance(23.8)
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
    await play.advance(4.9)
    assert.equal((await worldState()).opening.phase, 'tutorial')
    await play.screenshot('bedroom-door-direct-to-corridor')
    await look(Math.PI / 2)
    await move('w', s => -4.72 - s.x)
    const standingInHall = await worldState()
    assert(standingInHall.z > bedroomHallFrame[2] + 1)
    assert.equal(standingInHall.houseLinkOpen, false)
    assert.equal(standingInHall.opening.tip, 1)
    await look(0)
    await play.screenshot('bedroom-corridor-after-one-door')
  })

  // The V5 ruin replaces the old flat corridor run with the real route: sprint,
  // climb the storage opening, drop in, then crawl out through the low passage.
  await play.step('Complete the movement tutorial on the ruin route', async () => {
    const hold = (keys, until) => play.keyboard.hold(keys, until, options)
    const drive = async (yaw, until, crouch = false) => {
      await look(yaw - bedroomYaw)
      await hold(crouch ? ['ControlLeft', 'KeyW'] : 'KeyW', until)
    }
    await look(0)
    await hold(['ShiftLeft', 'KeyW'], s => s.x > -0.42)
    assert.equal((await worldState()).opening.tip, 2)
    await drive(-Math.PI / 2, s => s.x < -2.13)
    await drive(Math.PI, s => s.z > 10.87)
    await play.keyboard.press('Space')
    await play.waitFor(s => s.traversal?.obstacleId === 'house-promise-mantle', options)
    await play.waitFor(s => !s.traversal && s.grounded && s.y === tutorialMantleHeight, options)
    await drive(Math.PI, s => s.z > 16.05)
    await drive(Math.PI / 2, s => s.x > .16)
    await drive(Math.PI / 2, s => s.x > 1.45 && s.crouchProgress > .8, true)
    await play.waitFor(s => s.opening.phase === 'explore', options)
    await play.screenshot('bedroom-corridor-tutorial-complete')
  })

  await play.step('Reload to the original morning state', async () => {
    await play.reload()
    await start()
    assert.equal((await state()).openingView.windowOpen, 0)
    await play.advance(2.5)
    await play.screenshot('bedroom-reloaded-morning')
  })
}
