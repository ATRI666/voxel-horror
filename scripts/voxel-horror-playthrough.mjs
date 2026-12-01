import assert from 'node:assert/strict'

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function playthrough(play) {
  const read = 'voxel-horror.player';
  const options = { read, timeoutMs: 15_000 };
  const start = await play.step('spawn', async () => {
    const state = await play.state(read);
    assert.equal(state.doorOpen, false);
    await play.screenshot('spawn');
    return state;
  });
  await play.step('jump-and-land', async () => {
    await play.keyboard.hold('Space', (state) => state.y > 0.2, options);
    await play.screenshot('jump');
    await play.keyboard.hold('KeyW', (state) => state.y === 0, options);
    assert.equal((await play.state(read)).verticalSpeed, 0);
    await play.reload();
  });
  await play.step('look', async () => {
    const { width, height } = play.page.viewportSize();
    await play.mouse.drag(
      { x: width / 2, y: height / 2 },
      { x: width / 2 + 64, y: height / 2 },
      { button: 'right' },
    );
    assert(Math.abs((await play.state(read)).yaw - start.yaw) > 0.02);
    await play.screenshot('turn');
    await play.reload();
    assert(Math.abs((await play.state(read)).yaw) < 0.01);
  });
  await play.step('walk-and-sprint', async () => {
    await play.keyboard.hold('KeyW', 350);
    const walked = await play.state(read);
    assert(walked.z < start.z - 0.2);
    await play.screenshot('walk');
    await play.keyboard.hold(['KeyW', 'ShiftLeft'], 350);
    const ran = await play.state(read);
    assert(walked.z - ran.z > (start.z - walked.z) * 1.2);
    await play.screenshot('sprint');
  });
  await play.step('stand-blocked-by-low-ceiling', async () => {
    await play.keyboard.hold('KeyW', (state) => state.z < -6.6, options);
    await play.keyboard.hold('KeyW', 400);
    const edge = await play.state(read);
    assert(edge.z > -7 && edge.z < -6.6);
  });
  await play.step('crouch-with-clearance', async () => {
    await play.keyboard.hold(['KeyW', 'ControlLeft'], (state) =>
      state.crouchProgress > 0 && state.crouchProgress < 1, options);
    await play.screenshot('crouch-transition');
    await play.keyboard.hold(['KeyW', 'ControlLeft'], (state) => state.z < -8.1, options);
    const low = await play.state(read);
    assert(low.height < start.height - 0.5);
    await play.screenshot('low-passage');
    await play.keyboard.hold('KeyW', (state) =>
      state.z < -9 && state.crouchProgress === 1, options);
    await play.keyboard.hold('KeyW', (state) =>
      state.z < -9.8 && state.crouchProgress > 0 && state.crouchProgress < 1, options);
    await play.screenshot('stand-transition');
    await play.keyboard.hold('KeyW', (state) => state.z < -10.4, options);
    const tall = await play.state(read);
    assert.equal(tall.height, start.height);
  });
  await play.step('door', async () => {
    await play.keyboard.hold('KeyW', (state) => state.z < -11.3, options);
    const shut = await play.state(read);
    assert.equal(shut.doorOpen, false);
    await play.screenshot('door-shut');
    await play.keyboard.press('KeyE');
    assert.equal((await play.state(read)).doorOpen, true);
    await play.keyboard.hold('KeyW', (state) => state.z < -13, options);
    await play.screenshot('exit-room');
  });
  await play.reload();
  const reset = await play.state(read);
  assert.equal(reset.doorOpen, false);
  assert(Math.abs(reset.z - start.z) < 0.01);
  await play.screenshot('reload');
  return { enteredExitRoom: true, reloadReset: true };
}

