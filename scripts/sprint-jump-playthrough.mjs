import assert from 'node:assert/strict'
import { openingObstacles } from '../src/house-blockout.ts'
import { titleCinematicSeconds, tutorialMantle } from '../src/opening.ts'

const mantle = openingObstacles.find(block => block.id === tutorialMantle)
const mantleFront = mantle.center[2] - mantle.size[2] / 2

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function sprintJumpPlaythrough(play) {
  const options = { read: 'voxel-horror.player', timeoutMs: 12_000 }
  const wait = predicate => play.waitFor(predicate, options)
  const hold = (key, predicate) => play.keyboard.hold(key, predicate, options)
  const keyboard = play.page.keyboard

  const reachHall = async () => {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 2.8)
    await play.keyboard.press('Enter')
    await wait(s => s.opening.phase === 'chores')
    await play.keyboard.press('KeyG')
    await play.advance(2.1)
    await wait(s => s.opening.phase === 'reminder')
    await play.keyboard.press('Enter')
    await wait(s => s.opening.phase === 'leave')

    // The player faces down the hall from the bedroom spawn.
    await hold('KeyW', s => s.z > 5.1)
    await hold('KeyD', s => s.x < -1.62)
    await hold('KeyW', s => s.z > 7.75)
    await wait(s => s.openingView.target === 'door')
    await play.keyboard.press('KeyE')
    await play.advance(3.1)
    await wait(s => s.opening.phase === 'tutorial')
    await hold('KeyW', s => s.z > 10.18)
    await hold('KeyD', s => s.x < -2.1)
  }

  const sprintJump = async (shift, capture) => {
    await keyboard.down(shift)
    await keyboard.down('KeyW')
    try {
      const running = await wait(s => s.z > mantleFront - 0.66 && s.bodyClip === 'Run' && s.grounded)
      await keyboard.down('Space')
      try {
        const jumped = await wait(s => s.y > running.y + 0.15 || s.traversal !== null)
        assert.equal(jumped.traversal, null)
        assert.equal(jumped.grounded, false)
        assert.equal(jumped.bodyClip, 'Jump')
        assert(Math.abs(jumped.airSpeedZ - 6.5) < 0.01)
        assert(jumped.cameraPos[1] > running.cameraPos[1] + 0.1)
        await play.screenshot(capture)
      } finally { await keyboard.up('Space') }
    } finally {
      await keyboard.up('KeyW')
      await keyboard.up(shift)
    }
    await wait(s => s.grounded)
  }

  await play.step('在高窗前按住 W 和左 Shift，再按空格起跳', async () => {
    await reachHall()
    await sprintJump('ShiftLeft', 'sprint-jump-at-mantle')
  })
  await play.step('重新加载后按住 W 和右 Shift，再按空格起跳', async () => {
    await play.reload()
    await reachHall()
    await sprintJump('ShiftRight', 'sprint-jump-after-reload')
  })
  await play.step('松开疾跑后空格仍可攀爬高窗', async () => {
    await play.keyboard.press('Space')
    await wait(s => s.traversal?.obstacleId === tutorialMantle && s.y > 0.2)
    await play.screenshot('mantle-without-sprint')
  })
  return { sprintJump: true, sprintJumpAfterReload: true, mantle: true }
}
