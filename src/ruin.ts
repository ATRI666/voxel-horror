import type { Player } from './graybox.ts'
import { collapseDoor, collapseSouth, lowerHallSouth, stairs } from './house-blockout.ts'
import { bedroomHallFrame, bedroomPoint, doorReleased } from './opening.ts'

export const ruinChannel = 'voxel-horror/ruin'
export const flashlightChannel = 'voxel-horror/flashlight'
export const insideProtectedBedroom = (p: Pick<Player, 'x' | 'y' | 'z'>) => p.y > -0.5 && p.z < bedroomHallFrame[2] && p.x < bedroomPoint([0, 0, 5])[0] + 0.1

type RuinLocation = Pick<Player, 'x' | 'y' | 'z' | 'opening'>
export const ruinRevealed = (p: RuinLocation) =>
  !insideProtectedBedroom(p) || (p.opening !== undefined && doorReleased(p.opening))

export const bedroomExposure = 1.18
export const ruinAdaptationSeconds = 3
export function ruinExposure(seconds: number) {
  const t = Math.max(0, Math.min(1, seconds / ruinAdaptationSeconds))
  return bedroomExposure + .09 * t * t * (3 - 2 * t)
}

// The spot shadow atlas has four slots, including one for the player.
const hallApertures = ['house-ruin-west-window', 'house-ruin-roof-corridor', 'house-ruin-roof-stairs'] as const
const collapseApertures = ['house-ruin-storm', 'house-ruin-roof-corridor', 'house-ruin-roof-stairs'] as const
const roofCollapseApertures = ['house-ruin-storm', 'house-ruin-roof-collapse', 'house-ruin-roof-stairs'] as const
const livingApertures = ['house-ruin-dining-ray', 'house-ruin-kitchen-ray', 'house-ruin-roof-stairs'] as const
const exitApertures = ['house-ruin-kitchen-ray', 'house-ruin-roof-stairs', 'house-ruin-roof-exit'] as const
const bedroomApertures = [] as const

export function ruinApertures(p: RuinLocation): readonly string[] {
  if (!ruinRevealed(p)) return bedroomApertures
  if (insideCollapseGallery(p)) return roofCollapseApertures
  if (p.y > -.5) return p.z >= 13.2 ? collapseApertures : hallApertures
  return p.z >= 17.3 ? exitApertures : livingApertures
}

function insideCollapseGallery(p: Pick<Player, 'x' | 'y' | 'z'>) {
  return p.y > -.5 && p.x > .86 && p.x < stairs.left && p.z > collapseDoor.center[2] && p.z < collapseSouth+.1
}

export function ruinWeather(age: number | null) {
  if (age === null) return { flash: 0, thunder: -1 }
  return { flash: Math.max(0, 1 - age / .24) ** 1.35, thunder: age >= .12 && age < .85 ? 0 : -1 }
}
export const ruinZone = (p: RuinLocation) => !ruinRevealed(p) ? 'bedroom' : p.y > -.5
  ? insideCollapseGallery(p) ? 'collapse' : 'corridor'
  : p.x > 5.4 && p.z < 15.5 && p.z > 10.7 ? 'stairs'
    : p.z > lowerHallSouth-.07 ? p.x < .1 ? 'storage' : 'foyer' : 'living'
