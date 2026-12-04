import assert from 'node:assert/strict'
import '../src/graybox.ts'
import { bedroomDoor, titleCinematicSeconds, tutorialMantleHeight } from '../src/opening.ts'

export default async function flashlightPlaythrough(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 12000 }
  const state = () => play.state(read)
  const { width, height } = play.page.viewportSize()
  const centerX = width / 2, centerY = height / 2

  async function look(yaw, pitch = 0) {
    let x = centerX, y = centerY
    await play.page.mouse.move(x, y)
    await play.page.mouse.down({ button: 'middle' })
    try {
      for (let i = 0; i < 48; i++) {
        const pose = await state()
        const dx = Math.atan2(Math.sin(yaw - pose.yaw), Math.cos(yaw - pose.yaw))
        const dy = pitch - pose.pitch
        if (Math.abs(dx) < .045 && Math.abs(dy) < .025) return
        const sx = Math.max(-125, Math.min(125, Math.round(dx * 400)))
        const sy = Math.max(-85, Math.min(85, Math.round(dy * 400)))
        if (x + sx < 50 || x + sx > width - 50 || y + sy < 45 || y + sy > height - 45) {
          x = centerX
          y = centerY
        } else {
          x += sx
          y += sy
        }
        await play.page.mouse.move(x, y)
        await play.advance(.05)
      }
      assert.fail(`Could not aim at ${yaw}, ${pitch}`)
    } finally {
      await play.page.mouse.up({ button: 'middle' })
    }
  }

  const hold = (key, until) => play.keyboard.hold(key, until, options)
  async function pickUpFlashlight(check = false) {
    const prompt = play.page.locator('[data-flashlight-pickup]')
    const initial = (await state()).flashlight
    assert.equal(initial.onSill, true)
    assert.equal(initial.held, false)
    await play.keyboard.press('KeyF')
    assert.equal((await state()).flashlight.lit, false)
    await look(-Math.PI / 2, .50)
    await hold('KeyW', s => s.x < -2.76)
    await play.waitFor(s => s.flashlight.pickupReady, options)
    await prompt.waitFor({ state: 'visible' })
    if (check) await play.screenshot('flashlight-on-sill-with-pickup-key')
    await play.keyboard.press('KeyE')
    await play.waitFor(s => s.flashlight.pickupTime !== null && !s.flashlight.onSill && !s.flashlight.acquired, options)
    if (check) await play.screenshot('flashlight-lifting-from-sill')
    await play.waitFor(s => s.flashlight.acquired && s.flashlight.held && s.flashlight.lit, options)
    await prompt.waitFor({ state: 'hidden' })
    if (check) {
      const on = (await state()).flashlight
      await play.screenshot('held-flashlight-and-hand-on')
      await play.keyboard.press('KeyF')
      await play.waitFor(s => !s.flashlight.lit, options)
      const off = (await state()).flashlight
      assert.notEqual(on.lensMaterial, off.lensMaterial)
      assert.notEqual(on.handMaterial, off.handMaterial)
      await play.screenshot('held-flashlight-and-hand-off')
      await play.keyboard.press('KeyF')
      await play.waitFor(s => s.flashlight.lit, options)
    }
    await look(Math.PI / 2)
    await hold('KeyW', s => s.x > -2.17)
  }

  async function enterStorage(checkPickup = false) {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 2.8)
    await play.keyboard.press('Enter')
    await play.waitFor(s => s.opening.phase === 'chores', options)
    await play.keyboard.press('KeyG')
    await play.waitFor(s => s.opening.phase === 'reminder', options)
    await play.keyboard.press('Enter')
    await play.waitFor(s => s.opening.phase === 'leave', options)
    await look(-Math.PI / 2)
    await hold('KeyW', s => s.x <= bedroomDoor.center[0] + .055)
    await look(Math.PI)
    await hold('KeyW', s => s.openingView.target === 'door' && s.z >= 7.65)
    await play.keyboard.press('KeyE')
    await play.waitFor(s => s.opening.phase === 'tutorial', options)
    await hold('KeyW', s => s.z > 10.2)
    await pickUpFlashlight(checkPickup)
    await look(Math.PI)
    await hold('KeyW', s => s.z > 10.87)
    await play.keyboard.press('Space')
    await play.waitFor(s => s.traversal?.obstacleId === 'house-promise-mantle', options)
    await play.waitFor(s => !s.traversal && s.grounded && s.y === tutorialMantleHeight && s.opening.tip === 2, options)
  }

  async function captureLamp(name, lit) {
    const before = await state()
    assert.equal(before.flashlight.held, true)
    if (before.flashlight.lit !== lit) await play.keyboard.press('KeyF')
    await play.waitFor(s => s.flashlight.lit === lit && (s.flashlight.intensity > 0) === lit &&
      s.flashlight.castsShadow === lit, options)
    await play.screenshot(name)
  }

  async function approachLowOpening() {
    await look(Math.PI)
    await hold('KeyW', s => s.z > 16.02 && s.y === 0)
    await look(Math.PI / 2, .12)
    await hold('KeyW', s => s.x > .15)
    await look(1.17, .52)
  }

  await play.step('Compare the tutorial wall with the flashlight on and off', async () => {
    await enterStorage(true)
    await look(Math.PI / 2, .55)
    await captureLamp('tutorial-wall-flashlight-on', true)
    await captureLamp('tutorial-wall-flashlight-off', false)
    await approachLowOpening()
    await captureLamp('tutorial-low-opening-wall-standing', true)
    await captureLamp('tutorial-low-opening-wall-off', false)
    await play.keyboard.down('ControlLeft')
    try {
      await play.waitFor(s => s.crouchProgress > .95, options)
      await captureLamp('tutorial-low-opening-wall-crouched', true)
      await look(Math.PI / 2)
      await hold('KeyW', s => s.x > .65 && s.crouchProgress > .8)
      await captureLamp('tutorial-under-beam-flashlight-on', true)
    } finally {
      await play.keyboard.up('ControlLeft')
    }
  })

  await play.step('Reload and check the same tutorial wall again', async () => {
    await play.reload()
    await enterStorage()
    await approachLowOpening()
    await captureLamp('tutorial-low-opening-wall-after-reload', true)
  })
}
