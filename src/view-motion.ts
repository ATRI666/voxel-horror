const turn = 2 * Math.PI
const radians = (degrees: number) => degrees * Math.PI / 180

export const baseViewFov = Math.PI / 2.7
export const stillView = { phase: 0, strength: 0, sprint: 0 }

export function advanceViewMotion(previous: typeof stillView, dt: number, distance: number,
  gait: 'idle' | 'walk' | 'run' | 'crouch' | 'crawl') {
  const moving = gait !== 'idle'
  const blend = (value: number, target: number, rate: number) => {
    const mixed = target + (value - target) * Math.exp(-rate * dt)
    return Math.abs(mixed - target) < .001 ? target : mixed
  }
  const strength = blend(previous.strength, Number(moving), moving ? 12 : 20)
  const sprint = blend(previous.sprint, Number(gait === 'run'), 9)
  const stride = gait === 'crawl' ? .94 : gait === 'crouch' ? .92 : 1.88 + sprint * 1.12
  const phase = moving ? (previous.phase + turn * distance / stride) % turn
    : strength === 0 ? 0 : previous.phase
  return { phase, strength, sprint }
}

export function sampleViewMotion(state: typeof stillView, crouch: number, crawling: boolean) {
  const weight = state.strength
  const swing = Math.sin(state.phase)
  // Two footfalls per cycle. The downward impulse is narrower than the rise.
  const contact = (0.5 + 0.5 * Math.cos(state.phase * 2)) ** 3
  const step = (.014 + state.sprint * .012) * (1 - crouch * .73)
  return {
    vertical: weight * step * (.37 - contact) * (crawling ? .68 : 1),
    side: swing * weight * (crawling ? .014 : (.007 + .007 * state.sprint) * (1 - .45*crouch)),
    pitch: radians((contact-.32) * weight * (.48 + .75*state.sprint) * (1 - .50*crouch)),
    roll: radians(swing * weight * (crawling ? .55 : (.47 + .91*state.sprint) * (1 - .64*crouch))),
    fov: baseViewFov + radians(2.6) * state.sprint,
  }
}

export function traversalView(kind: 'vault' | 'climb', progress: number) {
  // Zero at both endpoints, so the scripted reach hands back to mouse look smoothly.
  const pulse = (begin: number, end: number) => {
    const t = Math.max(0, Math.min(1, (progress-begin)/(end-begin)))
    return Math.sin(Math.PI*t) ** 2
  }
  return {
    pitch: radians(kind === 'climb' ? -6*pulse(0,.43) + 5*pulse(.34,1) : 4*pulse(.16,.92)),
    roll: radians((kind === 'climb' ? -.9 : 1.15)*pulse(.08,.88)),
  }
}
