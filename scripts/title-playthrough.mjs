import assert from 'node:assert/strict'
import { titleCinematicSeconds } from '../src/opening.ts'

// Verifies the title screen: in-place camera turn, fade-to-black hand-off,
// the Esc menu and that the opening story still starts after choosing 开始游戏.
export default async function titlePlaythrough(play) {
  const options = { read: 'voxel-horror.player', timeoutMs: 14000 }
  const state = () => play.state(options.read)
  const start = play.page.getByRole('button', { name: '开始游戏', exact: true })

  await play.step('Title screen shows the three centred buttons', async () => {
    await start.waitFor({ state: 'visible' })
    await play.page.getByRole('button', { name: '全屏', exact: true }).waitFor({ state: 'visible' })
    await play.page.getByRole('button', { name: '设置', exact: true }).waitFor({ state: 'visible' })
    await play.screenshot('title-three-buttons')
  })

  await play.step('设置 on the title card opens the settings panel', async () => {
    // Count buffer sources so the bedroom ambience behind the title card can be checked.
    await play.page.evaluate(() => {
      const proto = window.AudioContext.prototype
      const original = proto.createBufferSource
      window.__titleAudio = { sources: 0, states: [] }
      proto.createBufferSource = function patched(...args) {
        window.__titleAudio.sources += 1
        window.__titleAudio.states.push(this.state)
        return original.apply(this, args)
      }
    })
    const settings = play.page.getByRole('button', { name: '设置', exact: true })
    await settings.click()
    const sensitivity = play.page.getByText('鼠标灵敏度')
    await sensitivity.waitFor({ state: 'visible' })
    await play.advance(2)
    await play.screenshot('title-settings-open')
    const audio = await play.page.evaluate(() => window.__titleAudio)
    assert(audio.sources > 0, `title ambience should already play, saw ${JSON.stringify(audio)}`)
    assert(audio.states.at(-1) === 'running', `audio context should be running, saw ${JSON.stringify(audio.states)}`)
    await settings.click()
    await sensitivity.waitFor({ state: 'hidden' })
    await play.screenshot('title-settings-closed')
  })

  // The title camera is written straight into the camera transform, so read its basis.
  const forward = (frame) => {
    const [x, y, z, w] = frame.cameraQuat
    return [
      -(2 * (x * z + w * y)),
      -(2 * (y * z - w * x)),
      -(1 - 2 * (x * x + y * y)),
    ]
  }
  const turn = (a, b) => {
    const [ax, , az] = forward(a)
    const [bx, , bz] = forward(b)
    return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz))
  }

  await play.step('Camera turns in place while the player stands still', async () => {
    const first = await state()
    await play.advance(3.75)
    const quarter = await state()
    const moved = Math.hypot(quarter.cameraPos[0] - first.cameraPos[0], quarter.cameraPos[2] - first.cameraPos[2])
    assert(moved < 0.01, `camera should stay put, drifted ${moved}`)
    const playerMoved = Math.hypot(quarter.x - first.x, quarter.z - first.z)
    assert(playerMoved < 0.01, `player should stand still, drifted ${playerMoved}`)
    const turned = turn(first, quarter)
    assert(turned > 1.2, `quarter turn expected, got ${turned}`)
    await play.screenshot('title-quarter-turn')
    await play.advance(3.75)
    const half = await state()
    const halfTurn = turn(first, half)
    assert(halfTurn > 2.6, `half turn expected, got ${halfTurn}`)
    await play.screenshot('title-half-turn')
  })

  await play.step('Choosing 开始游戏 fades out while the camera keeps turning', async () => {
    await start.click()
    await play.advance(0.45)
    await play.screenshot('title-fade-early')
    await play.advance(0.45)
    await play.screenshot('title-fade-middle')
    await play.advance(0.3)
    await play.screenshot('title-fading-out')
    await play.advance(titleCinematicSeconds - 1.2 + 0.1)
    await play.screenshot('title-handoff-to-wake')
  })

  await play.step('The opening story starts after the black gap', async () => {
    const wake = await play.advance(6.25)
    assert.equal(wake.opening.phase, 'wake')
    assert(wake.openingView.line.length > 0)
    await play.screenshot('after-title-wake')
  })

  await play.step('Esc opens the in-game menu and 继续游戏 resumes', async () => {
    await play.page.keyboard.press('Escape')
    await play.page.getByRole('button', { name: '继续游戏', exact: true }).waitFor({ state: 'visible' })
    await play.page.getByRole('button', { name: '退出游戏', exact: true }).waitFor({ state: 'visible' })
    await play.screenshot('escape-menu')
    const before = await state()
    await play.advance(1)
    const paused = await state()
    assert(Math.hypot(paused.x - before.x, paused.z - before.z) < 0.01)
    await play.page.getByRole('button', { name: '继续游戏', exact: true }).click()
    await play.page.getByRole('button', { name: '继续游戏', exact: true }).waitFor({ state: 'hidden' })
    const resumed = await play.advance(1)
    assert.equal(resumed.opening.phase, 'wake')
    await play.screenshot('resumed-from-menu')
  })
}
