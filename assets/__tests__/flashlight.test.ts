import { describe, expect, it } from 'vitest'
import { flashlightClearance } from '../flashlight.ts'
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
})
