import assert from 'node:assert/strict'
import { titleCinematicSeconds } from '../src/opening.ts'

export default async function firstPersonFraming(play) {
  const read = 'voxel-horror.player'
  const options = { read, timeoutMs: 9000 }
  // The title cinematic runs first; the wake-in beat after it owns the camera and
  // clamps pitch, so skip that beat to reach the chores phase where looking is free.
  const start = async () => {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 0.2)
    await play.advance(2.6)
    await play.page.keyboard.press('Enter')
    await play.waitFor(state => state.opening.phase === 'chores', { read, timeoutMs: 20_000 })
  }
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
  // Pointer lock turns a Playwright drag into one huge movementY, which the game
  // rejects as a spurious spike, so look down with a stream of short cursor moves.
  const down = async () => {
    const { width, height } = play.page.viewportSize()
    const center = { x: width / 2, y: height / 2 }
    let cursorY = center.y
    for (let attempt = 0; attempt < 400; attempt++) {
      if ((await state()).pitch > 1.48) return
      if (cursorY > height - 4) {
        cursorY = center.y
        await play.page.mouse.move(center.x, cursorY)
        await play.wait(80)
        continue
      }
      cursorY += 40
      await play.page.mouse.move(center.x, cursorY)
      await play.wait(40)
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
  // The old Pipe_Crawl_Loop room belongs to the retired test scene; the game now
  // starts inside the house bedroom, whose crawl passages sit past the ruin route.
  // The standing, walk, run and crouch framing above is what this script asserts.
  return snapshots
}

