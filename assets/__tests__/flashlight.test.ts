import { describe, expect, it } from 'vitest'
import { flashlightClearance, flashlightHome, flashlightPickupPose, flashlightPickupTarget, pickupContact, pickupDuration } from '../flashlight.ts'
import { startGamePlayer } from '../../src/graybox.ts'

describe('held flashlight', () => {
  const start = startGamePlayer()
  const player = { ...start, opening: { ...start.opening!, phase: 'explore' as const } }

  it('keeps the original reach in the open and retracts when pointing into a wall', () => {
    const east = { ...player, yaw: Math.PI / 2 }
    expect(flashlightClearance(east, [-1.5,1.51,12.38], [1,0,0])).toBe(1)
    expect(flashlightClearance(east, [.22,1.51,12.38], [1,0,0])).toBeLessThan(.5)
  })

  it('also accounts for the sleeve when walking sideways and for the floor when looking down', () => {
    expect(flashlightClearance({ ...player, yaw: 0 }, [.22,1.51,12.56], [0,0,-1])).toBeLessThan(1)
    expect(flashlightClearance({ ...player, yaw: 0 }, [-2.1,.30,13.6], [0,-.98,-.199])).toBeLessThan(.5)
  })

  it('offers the pickup from the corridor, with a clear view of the sill', () => {
    const eye = [-2.77, 1.60, 10.25] as const
    const towardSill = [-Math.cos(.50), -Math.sin(.50), 0] as const
    expect(flashlightPickupTarget(player, eye, towardSill)).not.toBeNull()
    expect(flashlightPickupTarget(player, [-1.65, 1.60, 10.25], towardSill)).toBeNull()
    expect(flashlightPickupTarget(player, eye, [1, 0, 0])).toBeNull()
    expect(flashlightPickupTarget(player, [-4.6, 1.60, 10.25], [Math.cos(.5), -Math.sin(.5), 0])).toBeNull()
  })

  it('moves from the reach pose through contact and settles in the normal grip', () => {
    const pose = (time: number) => flashlightPickupPose(time, [-3.7, 1.6, 11.4],
      [0, 0, -1], [1, 0, 0], [0, 1, 0], [0, 0, 0, 1])
    expect(pose(0).pos[1]).toBeLessThan(flashlightHome[1])
    expect(pose(pickupContact).pos[2]).toBeCloseTo(-.89)
    expect(pose(pickupDuration).pos[2]).toBeCloseTo(flashlightHome[2])
    expect(pose(pickupDuration).pos[1]).toBeCloseTo(flashlightHome[1])
  })
})
