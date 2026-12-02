import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

export default async function openingPlaythrough(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 12000 }
  const state = () => play.state(read)
  const hold = (keys, until) => play.keyboard.hold(keys, until, options)
  const press = key => play.keyboard.press(key)
  const evidence = '.forgeax/diag/opening-frames'
  await mkdir(evidence, { recursive: true })
  // Save the owner's frames for review even when the SDK's final canvas witness times out.
  const screenshot = name => play.page.screenshot({ path: `${evidence}/${name}.png`, timeout: 12_000 })
  const start = () => play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
  const { width, height } = play.page.viewportSize()
  async function face(yaw) {
    let x = width / 2
    for (let i = 0; i < 360; i++) {
      const error = yaw - (await state()).yaw
      const angle = Math.atan2(Math.sin(error), Math.cos(error))
      if (Math.abs(angle) < 0.02) return
      x = Math.abs(x - width / 2) > 390 ? width / 2 : x + Math.max(-60, Math.min(60, angle * 1000))
      await play.page.mouse.move(x, height / 2)
      await play.wait(42)
    }
    assert.fail(`Could not face ${yaw}`)
  }
  const north = 0, east = Math.PI / 2, south = Math.PI, west = -Math.PI / 2
  const move = async (yaw, until, keys = 'KeyW') => { await face(yaw); await hold(keys, until) }
  const chore = async (index, name) => {
    await play.waitFor(s => s.openingView.target === index, options)
    await press('KeyE')
    await play.waitFor(s => s.opening.active === index, options)
    await screenshot(name)
    await play.waitFor(s => (s.opening.completed & (1 << index)) !== 0, options)
  }
  await start()
  await play.step('妹妹从卧室正门进来并叫醒哥哥', async () => {
    await hold('KeyW', 500)
    assert.equal((await state()).x, -8.07)
    await play.advance(6.1)
    await play.waitFor(s => s.openingView.line.length > 0, options)
    await screenshot('promise-sister-wake')
    await play.advance(24.5)
    await play.waitFor(s => s.opening.phase === 'chores', options)
    await screenshot('promise-rise')
  })
  await play.step('完成卧室四项日常任务', async () => {
    await move(south, s => s.z > 7.98)
    await move(west, s => s.x < -12.16)
    await chore(0, 'promise-wardrobe')
    await move(east, s => s.x > -9.2)
    await move(south, s => s.z > 11.48)
    await move(west, s => s.x < -10.95)
    await face(north)
    await chore(1, 'promise-wash')
    await move(east, s => s.x > -6.83)
    await move(north, s => s.z < 7.22)
    await face(west)
    await chore(2, 'promise-bed')
    await move(south, s => s.z > 7.99)
    await move(west, s => s.x < -10.01)
    await move(north, s => s.z < 6.49)
    await chore(3, 'promise-curtains')
  })
  await play.step('妹妹二次催促，卧室正门打开后露出废墟', async () => {
    await play.waitFor(s => s.opening.phase === 'reminder', options)
    await play.advance(6.5)
    await screenshot('promise-sister-reminder')
    await play.advance(21)
    await play.waitFor(s => s.opening.phase === 'leave', options)
    await move(south, s => s.z > 8.16)
    await move(east, s => s.x > -5.25)
    await play.waitFor(s => s.openingView.target === 'door', options)
    await press('KeyE')
    await play.advance(2.7)
    assert.equal((await state()).housePhase, 'explore')
    await screenshot('promise-door-ruins')
    await play.waitFor(s => s.opening.phase === 'tutorial', options)
  })
  await play.step('用真实按键完成五项教程', async () => {
    await move(east, s => s.opening.tip === 1)
    await screenshot('promise-movement')
    // Stop inside the hall doorway (x -2.25..-1.05); its frame blocks a wider body.
    await hold(['ShiftLeft', 'KeyW'], s => s.x > -1.9)
    await screenshot('promise-sprint')
    await move(south, s => s.z > 10.2)
    await move(east, s => s.x > 1.72, ['ControlLeft', 'KeyW'])
    await screenshot('promise-crouch')
    await hold('KeyW', s => s.x > 1.98)
    await play.waitFor(s => s.crouchProgress === 0, options)
    await play.page.keyboard.down('w')
    try {
      await press('Space')
      await play.waitFor(s => s.opening.tip === 4, options)
      await screenshot('promise-jump')
    } finally { await play.page.keyboard.up('w') }
    await hold('KeyW', s => s.x > 3.9 && s.grounded)
    await press('KeyE')
    await play.waitFor(s => s.traversal?.kind === 'climb', options)
    await screenshot('promise-mantle')
    await play.waitFor(s => s.opening.phase === 'explore', options)
  })
  await play.step('刷新可重新开始序章', async () => {
    await play.reload()
    await start()
    assert.equal((await state()).opening.phase, 'wake')
    await play.advance(7.7)
    await screenshot('promise-reload')
  })
}
