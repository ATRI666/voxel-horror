import assert from 'node:assert/strict'
import { titleCinematicSeconds } from '../src/opening.ts'

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function keyBindingsPlaythrough(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 8_000 }
  const settings = play.page.getByRole('button', { name: '更改键位' })
  const reset = play.page.getByRole('button', { name: '恢复默认' })
  const start = play.page.getByRole('button', { name: '开始游戏', exact: true })
  // The settings card is opened by the centered 设置 key on the title card and in the Esc menu.
  const openSettings = () => play.page.getByRole('button', { name: '设置', exact: true }).click()
  // The title cinematic runs first; after it the wake-in beat still owns the
  // camera, so skip that beat to reach the chores phase where input is live.
  const startGame = async () => {
    await start.click()
    await play.advance(titleCinematicSeconds + 0.2)
    await play.advance(2.6)
    await play.page.keyboard.press('Enter')
    await play.waitFor(state => state.opening.phase === 'chores', { ...options, timeoutMs: 20_000 })
  }
  const moved = (from, to) => Math.hypot(to.x - from.x, to.z - from.z) > 0.5

  await play.step('edit-and-reject-conflict', async () => {
    await openSettings()
    await settings.click()
    assert.deepEqual((await play.state(read)).keyBindings, {
      forward: ['KeyW'], backward: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
      sprint: ['ShiftLeft', 'ShiftRight'], crouch: ['ControlLeft', 'ControlRight'],
      jump: ['Space', 'KeyJ'], interact: ['KeyE'], restart: ['KeyR'],
      skip: ['Enter'], chores: ['KeyG'], flashlight: ['KeyF'],
    })
    await play.page.getByRole('button', { name: '前进：W' }).click()
    await play.page.keyboard.press('KeyS')
    await play.page.getByRole('status').filter({ hasText: '已用于后退' }).waitFor()
    assert.deepEqual((await play.state(read)).keyBindings.forward, ['KeyW'])
    await play.screenshot('key-binding-conflict')
    await play.page.keyboard.press('KeyI')
    await play.waitFor(state => state.keyBindings.forward[0] === 'KeyI', options)
    await play.page.getByRole('status').filter({ hasText: '已保存键位' }).waitFor()
    await play.screenshot('key-binding-saved')
  })

  await play.step('reload-and-use-new-key', async () => {
    await play.reload()
    await play.waitFor(state => state.keyBindings.forward[0] === 'KeyI', options)
    await startGame()
    const base = await play.state(read)
    await play.keyboard.hold('KeyW', 180)
    assert.equal(moved(base, await play.state(read)), false)
    await play.keyboard.hold('KeyI', state => moved(base, state), options)
    await play.screenshot('remapped-forward-after-reload')
  })

  await play.step('restore-defaults', async () => {
    await play.page.keyboard.press('Escape')
    await openSettings()
    await settings.click()
    await reset.click()
    await play.waitFor(state => state.keyBindings.forward[0] === 'KeyW', options)
    await play.page.getByRole('status').filter({ hasText: '已恢复默认键位' }).waitFor()
    await play.screenshot('key-binding-restored')
    await play.reload()
    await play.waitFor(state => state.keyBindings.forward[0] === 'KeyW', options)
    await startGame()
    const restored = await play.state(read)
    await play.keyboard.hold('KeyW', state => moved(restored, state), options)
    await play.screenshot('restored-forward-after-reload')
  })

  return { changed: true, conflictRejected: true, persisted: true, restored: true }
}
