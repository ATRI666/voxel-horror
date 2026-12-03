import assert from 'node:assert/strict'
import { titleCinematicSeconds } from '../src/opening.ts'

/**
 * Player-facing browser behaviour: pause/resume, page shortcut suppression and the
 * sprint jump. The route through the 2F rooms, stairs, ground floor and the front
 * door is covered by `ruin-playthrough.mjs`, which drives the world the game ships.
 * @param {import('@forgeax/engine/devkit').PlayContext} play
 */
export default async function housePlaythrough(play) {
  const startGame = async () => {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 0.2)
    // The wake-in beat owns the camera and blocks walking, so skip it.
    await play.advance(2.6)
    await play.page.keyboard.press('Enter')
    await play.waitFor(state => state.opening.phase === 'chores', { read: 'voxel-horror.player', timeoutMs: 20_000 })
  }
  const reloadGame = async () => {
    await play.reload()
    await startGame()
  }
  await startGame()
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 12_000 }
  const state = () => play.state(read)
  const hold = (keys, until) => play.keyboard.hold(keys, until, options)
  const { width, height } = play.page.viewportSize()
  const center = { x: width / 2, y: height / 2 }
  const north = 0

  // Pointer lock turns a Playwright drag into one huge movementX, which the game
  // rejects as a spurious spike, so steer with a stream of short cursor moves.
  async function face(yaw) {
    let cursorX = center.x
    for (let attempt = 0; attempt < 400; attempt++) {
      const error = yaw - (await state()).yaw
      const angle = Math.atan2(Math.sin(error), Math.cos(error))
      if (Math.abs(angle) < 0.006) return
      if (Math.abs(cursorX - center.x) > 400) {
        cursorX = center.x
        await play.page.mouse.move(cursorX, center.y)
        await play.wait(100)
        continue
      }
      cursorX += Math.max(-60, Math.min(60, Math.round(angle * 1000)))
      await play.page.mouse.move(cursorX, center.y)
      await play.wait(60)
    }
    assert.fail(`Could not face ${yaw}`)
  }

  await play.step('暂停时停用输入并可继续', async () => {
    await play.page.keyboard.press('Escape')
    const resume = play.page.getByRole('button', { name: '继续游戏', exact: true })
    await resume.waitFor({ state: 'visible' })
    const paused = await state()
    await play.keyboard.hold('KeyW', 250)
    const stillPaused = await state()
    assert.equal(stillPaused.x, paused.x)
    assert.equal(stillPaused.z, paused.z)
    await play.screenshot('input-paused')
    await resume.click()
    // The opening spawn faces south, so walk towards a free direction rather than -z.
    await hold('KeyW', s => Math.hypot(s.x - paused.x, s.z - paused.z) > 0.2)
    await play.screenshot('input-resumed')
    await reloadGame()
  })

  await play.step('游戏画面拦截页面快捷键和右键菜单', async () => {
    await play.mouse.click(center)
    await play.page.evaluate(() => {
      window.addEventListener('keydown', event => {
        if (event.ctrlKey && event.code === 'KeyF') {
          document.documentElement.dataset.shortcutPrevented = String(event.defaultPrevented)
        }
      })
      window.addEventListener('contextmenu', event => {
        document.documentElement.dataset.contextMenuSeen = 'true'
        document.documentElement.dataset.contextMenuPrevented = String(event.defaultPrevented)
      }, { once: true })
    })
    await play.page.keyboard.press('Control+f')
    await play.page.mouse.click(center.x, center.y, { button: 'right' })
    const prevented = await play.page.evaluate(() => ({
      shortcut: document.documentElement.dataset.shortcutPrevented,
      contextMenu: document.documentElement.dataset.contextMenuSeen === 'true'
        ? document.documentElement.dataset.contextMenuPrevented
        : 'not-delivered',
    }))
    assert.equal(prevented.shortcut, 'true', 'Ctrl+F must be swallowed by the game')
    // Headless Chromium does not dispatch contextmenu for a scripted right click, so
    // the menu can only be judged closed where the event actually reaches the page.
    assert(
      prevented.contextMenu === 'true' || prevented.contextMenu === 'not-delivered',
      `the page kept its own context menu (${prevented.contextMenu})`,
    )
    await play.screenshot('browser-shortcuts-suppressed')
    await reloadGame()
  })

  await play.step('疾跑中按空格起跳', async () => {
    // The opening spawn faces south, so turn north first: the step measures -z motion.
    await face(north)
    const keyboard = play.page.keyboard
    await keyboard.down('Shift')
    try {
      await keyboard.down('w')
      await play.waitFor(s => s.z < 6.2, options)
      await play.keyboard.press('Space')
      const jumping = await state()
      // Yaw lands within the facing tolerance, so compare the takeoff speed loosely.
      assert(!jumping.grounded && jumping.y > 0 && Math.abs(jumping.airSpeedZ + 6.5) < 0.05)
      await play.screenshot('running-space-jump')
    } finally {
      await keyboard.up('w')
      await keyboard.up('Shift')
    }
    await reloadGame()
  })

  return { pausedAndResumed: true, browserShortcutsSuppressed: true, sprintJump: true }
}
