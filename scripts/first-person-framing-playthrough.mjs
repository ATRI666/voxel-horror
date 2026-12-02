import assert from 'node:assert/strict'

export default async function firstPersonFraming(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 9000 }
  const start = () => play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
  const state = () => play.state(read)
  const snapshots = {}
  const save = async (name, frame) => {
    snapshots[name] = {
      action: frame.bodyClip, player: [frame.x, frame.y, frame.z], yaw: frame.yaw,
      pitch: frame.pitch, collisionHeight: frame.height, cameraWorld: frame.cameraPos,
      cameraLocal: frame.cameraPlayerLocal, cameraQuat: frame.cameraQuat,
      bodyWorld: frame.bodyPos, bodyQuat: frame.bodyQuat, bodyHeightScale: frame.bodyHeightScale,
      neckAndChest: frame.neckAndChest, bob: frame.cameraBob,
    }
    await play.screenshot(name)
  }
  const down = async () => {
    const { width, height } = play.page.viewportSize()
    const center = { x: width / 2, y: height / 2 }
    for (let n = 0; n < 10; n++) {
      await play.mouse.drag(center, { x: center.x, y: center.y + 180 }, { button: 'middle' })
    }
    assert((await state()).pitch > 1.48)
  }
  const capture = async (keys, until, name) => {
    for (const key of keys) await play.page.keyboard.down(key)
    try {
      await play.waitFor(until, options)
      const frame = await state()
      await save(name, frame)
      return frame
    } finally {
      for (const key of keys.toReversed()) await play.page.keyboard.up(key)
    }
  }
  await start()
  await down()
  const standing = await state()
  assert.equal(standing.bodyClip, 'Idle')
  await save('stand-looking-down', standing)
  const walking = await capture(['KeyW'], s => s.bodyClip === 'Walk', 'walk-looking-down')
  assert(walking.cameraPlayerLocal[2] <= 0.141)
  const running = await capture(['KeyS', 'ShiftLeft'], s => s.bodyClip === 'Run' && s.runFraming === 1, 'run-looking-down')
  assert(running.cameraPlayerLocal[2] > 0.21 && running.cameraBob <= 0.019)
  const lowering = await capture(['ControlLeft'], s => s.crouchProgress > 0 && s.crouchProgress < 1, 'run-to-crouch')
  assert(lowering.height < standing.height)
  const crouched = await capture(['ControlLeft'], s => s.bodyClip === 'Crouch' && s.crouchProgress === 1 && s.runFraming === 0, 'ordinary-crouch')
  assert(Math.abs(crouched.cameraPlayerLocal[1] - 0.9) < 0.002)
  assert(crouched.cameraPlayerLocal[2] <= 0.141)
  await play.reload()
  await start()
  await play.keyboard.hold('KeyW', s => s.z < -6.6, options)
  await capture(['ControlLeft', 'KeyW'], s => s.bodyClip === 'Pipe_Crawl_Loop' && s.crawlFraming < 1, 'crouch-to-passage')
  for (const key of ['ControlLeft', 'KeyW']) await play.page.keyboard.down(key)
  try {
    await play.waitFor(s => s.bodyClip === 'Pipe_Crawl_Loop' && s.crawlFraming === 1, options)
    await save('passage-level-view', await state())
    await play.page.keyboard.up('KeyW')
    await down()
    await play.page.keyboard.down('KeyW')
    await play.waitFor(s => s.bodyClip === 'Pipe_Crawl_Loop' && s.crawlFraming === 1, options)
    const low = await state()
    assert(low.cameraPlayerLocal[2] > 0.21 && Math.abs(low.cameraPlayerLocal[1] - 0.9) < 0.002)
    await save('passage-looking-down', low)
  } finally {
    await play.page.keyboard.up('KeyW')
    await play.page.keyboard.up('ControlLeft')
  }
  await capture(['KeyW'], s => s.bodyClip === 'Crouch' && s.crouchProgress < 1 && s.crouchProgress > 0, 'passage-to-standing')
  return snapshots
}

