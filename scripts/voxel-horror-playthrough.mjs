import assert from 'node:assert/strict'
import { titleCinematicSeconds } from '../src/opening.ts'

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function playthrough(play) {
  const startGame = async () => {
    await play.page.getByRole('button', { name: '开始游戏', exact: true }).click()
    await play.advance(titleCinematicSeconds + 0.2)
  }
  const reloadGame = async () => {
    await play.reload()
    await startGame()
  }
  await startGame()
  const read = 'voxel-horror.player';
  const options = { read, timeoutMs: 15_000 };
  async function turn(drags, direction = 1) {
    const { width, height } = play.page.viewportSize();
    const center = { x: width / 2, y: height / 2 };
    for (let i = 0; i < drags; i++) {
      await play.mouse.drag(center, { x: center.x + 196 * direction, y: center.y }, { button: 'middle' });
    }
  }
  const start = await play.step('spawn', async () => {
    const state = await play.state(read);
    assert.equal(state.doorOpen, false);
    assert.equal(state.bodyY, 0);
    assert.equal(state.bodyHeightScale, 1);
    assert.equal(state.bodyClip, 'Idle');
    await play.screenshot('brother-idle');
    return state;
  });
  await play.step('look-down-at-body', async () => {
    const { width, height } = play.page.viewportSize();
    const center = { x: width / 2, y: height / 2 };
    for (let i = 0; i < 10; i++) {
      await play.mouse.drag(center, { x: center.x, y: center.y + 180 }, { button: 'middle' });
    }
    const down = await play.state(read);
    assert(down.pitch > 1.4 && down.z - down.cameraPos[2] > 0.12);
    await play.screenshot('brother-standing-look-down');
    await play.screenshot('brother-head-shadow');
    await reloadGame();
  });
  await play.step('practice-room-climb-from-the-side', async () => {
    await play.keyboard.hold('KeyW', state => state.z < 0.36, options);
    await turn(8);
    await play.keyboard.hold('KeyW', state => state.x > 0.4, options);
    await play.keyboard.hold(['KeyW', 'Space'], state =>
      state.traversal?.kind === 'climb' && state.x > 0.8, options);
    await play.screenshot('platform-climb-from-side');
    await play.advance(0.9);
    const top = await play.state(read);
    assert(top.grounded && top.y > 1.1 && Math.abs(top.x - 1.52) < 0.01);
    await reloadGame();
  });
  await play.step('practice-room-climb', async () => {
    await play.keyboard.hold('KeyD', state => state.x > 1.45, options);
    await play.keyboard.hold('KeyW', state => state.z < 1.45, options);
    await play.keyboard.hold(['KeyW', 'Space'], state =>
      state.bodyClip === 'Climb_Start' && state.bodyClipTime > 0.38, options);
    const grip = await play.state(read);
    assert.equal(grip.y, grip.traversal.base);
    assert.deepEqual(grip.bodyJointRotations[4], grip.bodyJointRotations[6]);
    assert.deepEqual(grip.bodyJointRotations[5], grip.bodyJointRotations[7]);
    await play.screenshot('brother-latch-ledge');
    await play.keyboard.hold('KeyW', state => state.bodyClip === 'Climb_End' && state.y > state.traversal.base + 0.2 && Math.hypot(state.x - state.traversal.gripX, state.z - state.traversal.gripZ) < 0.001, options);
    await play.screenshot('brother-press-up');
    await play.advance(0.9);
    const top = await play.state(read);
    assert(top.grounded && top.y > 1.1 && !top.doorOpen);
    await play.screenshot('practice-room-platform-top');
    await play.keyboard.hold('KeyA', state => !state.grounded && state.y < 0.9, options);
    const falling = await play.state(read);
    assert(falling.steppedOff && falling.airSpeedX < -1.5);
    await play.screenshot('platform-drop-keeps-moving');
    await play.keyboard.hold('KeyW', state => !state.grounded && state.z < falling.z - 0.04, options);
    await play.screenshot('platform-drop-steering');
    await play.keyboard.hold('KeyW', state => state.grounded && state.y === 0 && state.cameraBob < -0.012, options);
    const landed = await play.state(read);
    assert(landed.z < falling.z - 0.1);
    await play.screenshot('platform-drop-landing');
    await reloadGame();
  });
  await play.step('jump-and-land', async () => {
    await play.keyboard.hold('Space', (state) => state.y > 0.2, options);
    const air = await play.state(read);
    assert(Math.abs(air.y - air.bodyY) < 1e-5);
    assert.equal(air.bodyClip, 'Jump');
    assert.notDeepEqual(air.bodyJointRotations, start.bodyJointRotations);
    await play.screenshot('jump');
    await play.keyboard.hold('KeyW', (state) => state.y === 0 && state.cameraBob < -0.015, options);
    const land = await play.state(read);
    assert.equal(land.verticalSpeed, 0);
    assert.equal(land.bodyClip, 'Land');
    await play.screenshot('brother-land');
    await reloadGame();
  });
  await play.step('look', async () => {
    const { width, height } = play.page.viewportSize();
    await play.mouse.drag(
      { x: width / 2, y: height / 2 },
      { x: width / 2 + 64, y: height / 2 },
      { button: 'middle' },
    );
    assert(Math.abs((await play.state(read)).yaw - start.yaw) > 0.02);
    await play.screenshot('turn');
    await reloadGame();
    assert(Math.abs((await play.state(read)).yaw) < 0.01);
  });
  await play.step('walk-and-sprint', async () => {
    await play.keyboard.hold('KeyW', state => state.bodyClip === 'Walk' && state.bodyClipTime > 0.3, options);
    const walked = await play.state(read);
    assert(walked.z < start.z - 0.2);
    assert.notDeepEqual(walked.bodyJointRotations.slice(8), start.bodyJointRotations.slice(8));
    await play.screenshot('walk');
    await play.keyboard.hold(['KeyW', 'ShiftLeft'], state => state.bodyClip === 'Run' && state.bodyClipTime > 0.3, options);
    const ran = await play.state(read);
    assert(walked.z - ran.z > (start.z - walked.z) * 1.2);
    assert.notDeepEqual(ran.bodyJointRotations, walked.bodyJointRotations);
    await play.screenshot('sprint');
  });
  await play.step('walking-and-running-jump', async () => {
    await reloadGame();
    await play.keyboard.hold(['KeyW', 'Space'], (state) => state.y > 0.2, options);
    assert.equal((await play.state(read)).airSpeedZ, -4.5);
    await play.screenshot('walking-jump');
    await reloadGame();
    await play.page.keyboard.down('KeyW');
    await play.page.keyboard.down('ShiftLeft');
    try {
      await play.waitFor(state => state.bodyClip === 'Run', options);
      await play.keyboard.press('Space');
      await play.waitFor(state => state.bodyClip === 'Jump' && state.y > 0.2, options);
      const jumped = await play.state(read);
      assert.equal(jumped.airSpeedZ, -6.5);
      assert.equal(jumped.traversal, null);
      await play.screenshot('running-jump');
    } finally {
      await play.page.keyboard.up('ShiftLeft');
      await play.page.keyboard.up('KeyW');
    }
    await reloadGame();
  });
  await play.step('crouch-walk-animates-both-legs', async () => {
    await reloadGame();
    await play.keyboard.hold(['KeyW', 'ControlLeft'], state =>
      state.bodyClip === 'Crouch_Walk' && state.bodyClipTime > 0.1, options);
    const early = await play.state(read);
    await play.keyboard.hold(['KeyW', 'ControlLeft'], state =>
      state.bodyClip === 'Crouch_Walk' && state.bodyClipTime > 0.28, options);
    const stride = await play.state(read);
    assert(stride.z < early.z && stride.crouchProgress === 1);
    assert.notDeepEqual(stride.bodyJointRotations.slice(8, 10), early.bodyJointRotations.slice(8, 10));
    assert.notDeepEqual(stride.bodyJointRotations.slice(10, 12), early.bodyJointRotations.slice(10, 12));
    assert(stride.bodyPos[2] - stride.cameraPos[2] > 0.24);
    await play.screenshot('brother-crouch-walk');
  });
  await play.step('stand-blocked-by-low-ceiling', async () => {
    await play.keyboard.hold('KeyW', (state) => state.z < -6.6, options);
    await play.keyboard.hold('KeyW', 400);
    const edge = await play.state(read);
    assert(edge.z > -7 && edge.z < -6.6);
  });
  await play.step('crouch-with-clearance', async () => {
    await play.keyboard.hold(['KeyW', 'ControlLeft'], (state) =>
      state.bodyClip === 'Crouch' && state.crouchProgress > 0.3 && state.crouchProgress < 1, options);
    await play.screenshot('brother-crouch');
    await play.keyboard.hold(['KeyW', 'ControlLeft'], (state) => state.z < -8.1, options);
    const low = await play.state(read);
    assert(low.height < start.height - 0.5);
    assert.equal(low.bodyClip, 'Pipe_Crawl_Loop');
    assert.notDeepEqual(low.bodyJointRotations, start.bodyJointRotations);
    await play.screenshot('brother-pipe-crawl');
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
  await play.step('brother-vault-and-climb', async () => {
    await play.keyboard.hold('KeyA', state => state.x < -1.45, options);
    await play.keyboard.hold('KeyW', state => state.z < -13.78, options);
    await play.keyboard.hold(['KeyW', 'Space'], state =>
      state.bodyClip === 'Vault_Low' && state.bodyClipTime > 0.25, options);
    await play.screenshot('brother-vault');
    await play.advance(0.7);
    const vault = await play.state(read);
    assert(vault.grounded && vault.y === 0 && vault.z < -15);

    await turn(16);
    await play.keyboard.hold(['KeyW', 'Space'], state =>
      state.traversal?.kind === 'vault' && state.z > vault.z + 0.3, options);
    await play.screenshot('vault-from-reverse-side');
    await play.advance(0.7);
    const returned = await play.state(read);
    assert(returned.grounded && returned.y === 0 && returned.z > -14);
    await turn(16, -1);

    await play.keyboard.hold('KeyD', state => state.x > -0.05, options);
    await play.keyboard.hold('KeyS', state => state.z > -13.34, options);
    await play.keyboard.hold('KeyD', state => state.x > 1.45, options);
    await play.keyboard.hold('KeyW', state => state.z < -13.5, options);
    await play.keyboard.hold(['KeyW', 'Space'], state =>
      state.bodyClip === 'Climb_End' && state.y > state.traversal.base + 0.25, options);
    await play.screenshot('brother-climb');
    await play.advance(0.9);
    const climb = await play.state(read);
    assert(climb.grounded && climb.y > 1.3 && Math.abs(climb.y - climb.bodyY) < 1e-5);
    await play.screenshot('brother-platform');
  });
  await reloadGame();
  const reset = await play.state(read);
  assert.equal(reset.doorOpen, false);
  assert.equal(reset.bodyClip, 'Idle');
  assert(Math.abs(reset.z - start.z) < 0.01);
  await play.screenshot('reload');
  return { enteredExitRoom: true, reloadReset: true };
}

