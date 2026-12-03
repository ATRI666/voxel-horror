import { describe, expect, it } from 'vitest'
import { bedroomExposure, insideProtectedBedroom, ruinAdaptationSeconds, ruinApertures, ruinExposure, ruinWeather } from '../../src/ruin.ts'
import { bedroomPoint, openingSpawn } from '../../src/opening.ts'
import { exitRoofOpening, houseBlocks, lowerFloor, ruinRoofHeight, ruinRoofOpenings, stairs } from '../../src/house-blockout.ts'

describe('protected bedroom and ruin boundaries', () => {
  it('protects the waking room and ensuite, without classifying the dining floor as bedroom', () => {
    expect(insideProtectedBedroom({...openingSpawn,y:0})).toBe(true)
    const [x,y,z]=bedroomPoint([-8.25,0,13.32])
    expect(insideProtectedBedroom({x,y,z})).toBe(true)
    expect(insideProtectedBedroom({x:.6,y:lowerFloor,z:8.6})).toBe(false)
    expect(insideProtectedBedroom({x:-1.65,y:0,z:9.3})).toBe(false)
  })
  it('keeps the stair landing and both foyer openings clear of furniture', () => {
    for(const [x,z] of [[2.9,17.47],[6.8,15.9],[5.6,18.95]]) {
      const furniture=houseBlocks.filter(b=>b.surface==='furniture'||b.surface==='fixture')
      expect(furniture.filter(b=>Math.abs(x!-b.center[0])<b.size[0]/2+.27&&Math.abs(z!-b.center[2])<b.size[2]/2+.27&&Math.abs(lowerFloor+.8-b.center[1])<b.size[1]/2+.75)).toEqual([])
    }
    expect(stairs.left).toBe(5.5)
  })
  it('fades the single window flash and cues delayed thunder', () => {
    expect(ruinWeather(null)).toEqual({flash:0,thunder:-1})
    expect(ruinWeather(.02).flash).toBeGreaterThan(.5)
    expect(ruinWeather(.02).thunder).toBe(-1)
    expect(ruinWeather(.26).flash).toBe(0)
    expect(ruinWeather(.26).thunder).toBe(0)
    expect(ruinWeather(20)).toEqual({flash:0,thunder:-1})
  })
  it('leaves real gaps above the corridor and stairs inside an otherwise covered roof', () => {
    const roof = houseBlocks.filter(b => b.id.startsWith('house-ruin-ceiling-'))
    const covered = (x: number, z: number) => roof.some(b =>
      Math.abs(x - b.center[0]) < b.size[0] / 2 && Math.abs(z - b.center[2]) < b.size[2] / 2)
    for (const { x, z } of ruinRoofOpenings) {
      expect(covered((x[0] + x[1]) / 2, (z[0] + z[1]) / 2)).toBe(false)
    }
    expect(covered(0, 10.5)).toBe(true)
    expect(covered(6.75, 15)).toBe(true)
    expect(roof.every(b => b.center[1] + b.size[1] / 2 === ruinRoofHeight)).toBe(true)
  })
  it('keeps the narrow exit roof opening clear of rendered slabs', () => {
    const { x, z } = exitRoofOpening
    const centerX = (x[0] + x[1]) / 2
    const centerZ = (z[0] + z[1]) / 2
    const slabs = houseBlocks.filter(b => b.id.startsWith('house-ruin-exit-ceiling-'))
    expect(slabs).toHaveLength(4)
    expect(slabs.some(b => Math.abs(centerX - b.center[0]) < b.size[0] / 2 && Math.abs(centerZ - b.center[2]) < b.size[2] / 2)).toBe(false)
  })

  it('fades into a bounded exposure over three seconds', () => {
    expect(ruinExposure(0)).toBe(bedroomExposure)
    expect(ruinExposure(1)).toBeGreaterThan(bedroomExposure)
    expect(ruinExposure(2)).toBeGreaterThan(ruinExposure(1))
    expect(ruinExposure(ruinAdaptationSeconds)).toBeCloseTo(1.27, 8)
    expect(ruinExposure(60)).toBe(ruinExposure(ruinAdaptationSeconds))
  })

  it('reserves one of the four spot shadows for the flashlight in every ruin sector', () => {
    expect(ruinApertures({ ...openingSpawn, y: 0 })).toHaveLength(0)
    const hall = ruinApertures({ x: -1.65, y: 0, z: 10 })
    const living = ruinApertures({ x: 2, y: lowerFloor, z: 14 })
    const collapse = ruinApertures({ x: 2.7, y: 0, z: 16 })
    const exit = ruinApertures({ x: 2, y: lowerFloor, z: 21.15 })
    for (const group of [hall, collapse, living, exit]) {
      expect(new Set(group).size).toBe(3)
      expect(group).toContain('house-ruin-roof-stairs')
    }
    expect(hall).toContain('house-ruin-west-window')
    expect(collapse).toContain('house-ruin-storm')
    expect(collapse).toContain('house-ruin-roof-collapse')
    expect(ruinApertures({ x: -.4, y: 0, z: 16 })).not.toContain('house-ruin-roof-collapse')
    expect(living).toContain('house-ruin-dining-ray')
    expect(exit).toContain('house-ruin-roof-exit')
  })
})
