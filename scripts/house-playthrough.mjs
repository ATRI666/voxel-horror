import assert from 'node:assert/strict'
import { scareCue } from '../src/scare.ts'

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function housePlaythrough(play) {
  const startGame = () => play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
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
  const north = 0, east = Math.PI / 2, south = Math.PI, west = -Math.PI / 2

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

  async function enterHouse() {
    await hold('KeyA', s => s.x < -1.61)
    await face(south)
    await play.screenshot('test-room-house-door')
    await play.keyboard.press('KeyE')
    assert.equal((await state()).houseLinkOpen, true)
    await hold('KeyW', s => s.z > 6.45)
    assert.equal((await state()).y, 0)
  }

  await play.step('暂停时停用输入并可继续', async () => {
    await play.page.keyboard.press('Escape')
    const resume = play.page.getByRole('button', { name: '继续游戏', exact: true })
    await resume.waitFor({ state: 'visible' })
    const position = (await state()).z
    await play.keyboard.hold('KeyW', 250)
    assert.equal((await state()).z, position)
    await play.screenshot('input-paused')
    await resume.click()
    await hold('KeyW', s => s.z < position - 0.15)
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
    const keyboard = play.page.keyboard
    await keyboard.down('Shift')
    try {
      await keyboard.down('w')
      await play.waitFor(s => s.z < 2, options)
      await play.keyboard.press('Space')
      const jumping = await state()
      assert(!jumping.grounded && jumping.y > 0 && jumping.airSpeedZ === -6.5)
      await play.screenshot('running-space-jump')
    } finally {
      await keyboard.up('w')
      await keyboard.up('Shift')
    }
    await reloadGame()
  })

  await play.step('入口和二楼主卧', async () => {
    const initial = await state()
    assert.equal(initial.houseLinkOpen, false)
    assert.equal(initial.doorOpen, false)
    await enterHouse()
    await play.screenshot('house-2f-start-bedroom')
    await face(east)
    await play.screenshot('house-2f-bedroom-desk')
    await face(south)
    await hold('KeyW', s => s.z > 8.05)
    await face(west)
    await hold('KeyW', s => s.x < -8.05 && s.grounded && s.y === 0)
    await face(north)
    await play.screenshot('house-2f-bedroom-bed')
    await face(west)
    await play.screenshot('house-2f-bedroom-wardrobe')
    await face(south)
    await hold('KeyW', s => s.z > 11.65)
    await face(west)
    await hold('KeyW', s => s.x < -11.9 && s.grounded && s.y === 0)
    await face(west)
    await play.screenshot('house-2f-bedroom-ensuite')
    await face(east)
    await hold('KeyW', s => s.x > -8)
    await face(north)
    await hold('KeyW', s => s.z < 8.2)
    await face(east)
    await hold('KeyW', s => s.x > -1.74)
    await face(south)
  })

  await play.step('卫生间门洞与强制下蹲', async () => {
    await hold('KeyW', s => s.z > 9.8)
    await face(south)
    await play.screenshot('house-2f-bathroom')
    await hold('KeyW', s => s.z > 10.65 && s.grounded && s.y === 0)
    await face(east)
    await play.screenshot('house-2f-widened-hall')
    await hold('KeyA', s => s.z < 9.95)
    await face(east)
    await hold('KeyW', s => s.x > 0.12)
    await play.keyboard.hold('KeyW', 350)
    const edge = await state()
    assert(edge.x < 0.22 && edge.height > 1.7)
    await play.screenshot('house-2f-crawl-standing-blocked')
    await hold(['KeyW', 'ControlLeft'], s => s.x > 0.82 && s.height < 1.1 && s.bodyClip === 'Crawl_Loop')
    await play.screenshot('house-2f-crouch-passage')
    await hold('KeyW', s => s.x > 1.94 && s.height > 1.7)
  })

  await play.step('妹妹房门锁定与书房', async () => {
    await face(north)
    await play.keyboard.press('KeyE')
    await play.keyboard.hold('KeyW', 380)
    const locked = await state()
    assert(locked.z > 9.34 && locked.z < 9.45)
    await play.screenshot('house-2f-locked-sister-door')
    await hold('KeyS', s => s.z > 9.9)
    await face(east)
    await hold('KeyW', s => s.x > 6.32)
    await face(north)
    await hold('KeyW', s => s.z < 7.65)
    await hold('KeyD', s => s.x > 8.65 && s.grounded && s.y === 0)
    await hold('KeyW', s => s.z < 4.65 && s.grounded && s.y === 0)
    await face(west)
    await play.screenshot('house-2f-expanded-study')
    await hold('KeyA', s => s.z > 7.55)
    await hold('KeyW', s => s.x < 6.42)
    await face(north)
    await hold('KeyS', s => s.z > 10.3)
  })

  await play.step('楼梯下楼和上楼', async () => {
    const onStairs = (until) => (s) => {
      assert(s.grounded, 'Player lost ground contact on the stairs')
      return until(s)
    }
    await face(south)
    await hold('KeyW', onStairs(s => s.y < -1.2))
    await play.screenshot('house-stairs-descending')
    await hold('KeyW', onStairs(s => s.z > 16.05))
    assert.equal((await state()).y, -3.16)
    await hold('KeyS', onStairs(s => s.y > -1.5))
    await face(north)
    await play.screenshot('house-stairs-ascending')
    await hold(['KeyW', 'KeyJ'], s => !s.grounded && s.verticalSpeed > 0)
    await play.screenshot('house-stairs-jump')
    await play.waitFor(s => s.grounded, options)
    await hold('KeyW', onStairs(s => s.z < 10.4))
    assert.equal((await state()).y, 0)
    await hold('KeyS', onStairs(s => s.z > 16.05))
    assert.equal((await state()).y, -3.16)
  })

  await play.step('客厅倒塌家具跨越', async () => {
    await face(west)
    await hold('KeyW', s => s.x < 4.93)
    await play.keyboard.hold('KeyW', 350)
    assert((await state()).x > 4.62)
    await hold(['KeyW', 'Space'], s => s.traversal?.kind === 'vault')
    await play.advance(0.27)
    await play.screenshot('house-1f-living-vault')
    await play.advance(0.55)
    const landed = await state()
    assert(landed.grounded && landed.y === -3.16 && landed.x < 3.55)
    await play.screenshot('house-1f-living-room')
  })

  await play.step('餐厅和厨房攀爬', async () => {
    await face(north)
    await hold('KeyW', s => s.z < 8.22)
    await face(west)
    await play.screenshot('house-1f-dining-room')
    await face(east)
    await hold('KeyW', s => s.x > 4.94)
    await play.screenshot('house-1f-kitchen-cabinet')
    await hold(['KeyW', 'Space'], s => s.traversal?.kind === 'climb')
    await play.advance(0.48)
    await play.screenshot('house-1f-kitchen-climb')
    await play.advance(0.5)
    const top = await state()
    assert(top.grounded && Math.abs(top.y - (-3.16 + 1.23)) < 0.00001)
    await hold('KeyW', s => s.x > 6.85 && s.grounded && s.y === -3.16)
  })

  await play.step('玄关与入户门前长廊', async () => {
    await hold('KeyD', s => s.z > 9.31)
    await play.keyboard.press('KeyE')
    assert.equal((await state()).housePhase, 'explore')
    await hold('KeyW', s => s.x > 10.25 && s.grounded && s.y === -3.16)
    await play.screenshot('house-1f-exit-corridor')
    // The take starts on its own, four metres short of the front door.
    await hold('KeyW', s => s.housePhase !== 'explore')
  })

  await play.step('长廊尽头开门、黑影、黑屏与返回', async () => {
    const grabbed = await state()
    assert.equal(grabbed.housePhase, 'scare')
    assert(grabbed.scareTime < 0.5)
    assert(grabbed.x < 12.4 && grabbed.x > 11.4)
    await play.screenshot('house-front-door-scare-start')
    // Forced pan onto the door, then the leaf swings open onto a black doorway.
    // Read the DOM before the screenshot: a capture costs enough frames that the
    // take would already be past the rush by the time the assertion ran.
    await play.waitFor(s => s.scareTime > 1.8, options)
    const doorway = await play.page.evaluate(() => {
      const voided = document.querySelector('[data-scare-door]')
      const swallow = document.querySelector('[data-scare-swallow]')
      return {
        voidClip: voided === null ? null : voided.style.clipPath,
        swallowOpacity: swallow === null ? null : swallow.style.opacity,
      }
    })
    await play.screenshot('house-front-door-open')
    assert(doorway.voidClip?.startsWith('polygon('), 'the doorway should be cut open by now')
    assert.equal(Number.parseFloat(doorway.swallowOpacity ?? '1'), 0, 'nothing is blacked out before she rushes')
    // `advance` rejects a zero span, and the take may already be past a mark.
    const seek = async target => {
      const remaining = target - (await state()).scareTime
      if (remaining > 0) await play.advance(remaining)
    }
    await seek(scareCue.rushEnd + 0.02)
    const landed = await play.page.evaluate(() => {
      const figure = document.querySelector('[data-scare-figure]')
      const swallow = document.querySelector('[data-scare-swallow]')
      return {
        width: figure === null ? null : Number.parseFloat(figure.style.width),
        swallowOpacity: swallow === null ? null : swallow.style.opacity,
      }
    })
    await play.screenshot('house-front-door-scare-rush')
    assert(landed.width !== null && landed.width > 100, `she should span the frame on contact, got ${landed.width}`)
    assert.equal(Number.parseFloat(landed.swallowOpacity ?? '0'), 1, 'the frame must be sealed the frame she lands')
    await play.waitFor(s => s.housePhase === 'blackout', options)
    await play.screenshot('house-scare-blackout')
    await play.waitFor(s => s.housePhase === 'complete', options)
    const complete = await state()
    assert(complete.scareTime > 5.8)
    await play.screenshot('house-complete')
    await play.keyboard.press('KeyE')
    assert.equal((await state()).scareTime, complete.scareTime)
    await play.keyboard.press('KeyR')
    assert.equal((await state()).houseLinkOpen, false)
    const reset = await state()
    assert.equal(reset.housePhase, 'explore')
    assert.equal(reset.scareTime, 0)
    assert.equal(await play.page.locator('[data-scare-layer]').isVisible(), false)
  })

  await play.step('刷新后重新进入住宅', async () => {
    await reloadGame()
    assert.equal((await state()).housePhase, 'explore')
    assert.equal((await state()).houseLinkOpen, false)
    await enterHouse()
    await play.screenshot('house-reload-and-reenter')
  })
  return { bedroomToFrontDoor: true, widenedHall: true, expandedStudy: true, exitCorridor: true, stairsBothWays: true, scareOnce: true, reloadAndReenter: true }
}
