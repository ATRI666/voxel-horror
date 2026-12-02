import assert from 'node:assert/strict'

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function keyBindingsPlaythrough(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 8_000 }
  const settings = play.page.getByRole('button', { name: '更改键位' })
  const reset = play.page.getByRole('button', { name: '恢复默认' })
  const start = play.page.getByRole('button', { name: '开始游戏', exact: true })

  await play.step('edit-and-reject-conflict', async () => {
    await settings.click()
    assert.deepEqual((await play.state(read)).keyBindings, {
      forward: ['KeyW'], backward: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
      sprint: ['ShiftLeft', 'ShiftRight'], crouch: ['ControlLeft', 'ControlRight'],
      jump: ['Space', 'KeyJ'], interact: ['KeyE'], restart: ['KeyR'],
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
    const remapped = await play.waitFor(state => state.keyBindings.forward[0] === 'KeyI', options)
    await start.click()
    await play.keyboard.hold('KeyW', 180)
    assert.equal((await play.state(read)).z, remapped.z)
    await play.keyboard.hold('KeyI', state => state.z < remapped.z - 0.5, options)
    await play.screenshot('remapped-forward-after-reload')
  })

  await play.step('restore-defaults', async () => {
    await play.page.keyboard.press('Escape')
    await settings.click()
    await reset.click()
    await play.waitFor(state => state.keyBindings.forward[0] === 'KeyW', options)
    await play.page.getByRole('status').filter({ hasText: '已恢复默认键位' }).waitFor()
    await play.screenshot('key-binding-restored')
    await play.reload()
    const restored = await play.waitFor(state => state.keyBindings.forward[0] === 'KeyW', options)
    await start.click()
    await play.keyboard.hold('KeyW', state => state.z < restored.z - 0.5, options)
    await play.screenshot('restored-forward-after-reload')
  })

  return { changed: true, conflictRejected: true, persisted: true, restored: true }
}
